export const CONSENT_KEY = "zsk-analytics-consent";
export const CONSENT_TTL_MS = 180 * 24 * 60 * 60 * 1000;
const VERSION = 1;

export function readConsent(storage, now = Date.now()) {
  try {
    const value = JSON.parse(storage.getItem(CONSENT_KEY));
    if (value?.version !== VERSION || !["granted", "denied"].includes(value.choice)) return null;
    if (!Number.isFinite(value.savedAt) || !Number.isFinite(value.expiresAt)) return null;
    if (value.savedAt > now || value.expiresAt !== value.savedAt + CONSENT_TTL_MS || value.expiresAt <= now) return null;
    return value;
  } catch {
    return null;
  }
}

export function isBotLink(href) {
  try {
    const url = new URL(href);
    return url.protocol === "https:" && url.host === "t.me" && url.pathname === "/zskscorebot"
      && !url.search && !url.hash && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function telegramPlacement(link) {
  if (link.closest("header")) return "header";
  if (link.closest("footer")) return "footer";
  if (link.closest(".hero")) return "hero";
  if (link.closest(".knowledge-cta")) return "knowledge_cta";
  const section = link.closest("section[id], article[id]");
  return section?.id || "content";
}

/** No network, cookies, or tag installation until an explicit, current consent. */
export function createAnalyticsController({ counterId, win, doc, storage, now = Date.now, onChange = () => {} }) {
  const configured = Number.isSafeInteger(counterId) && counterId > 0;
  const production = configured && win.location.protocol === "https:" && win.location.hostname === "zskscore.ru";
  const disableKey = `disableYaCounter${counterId}`;
  let consent = readConsent(storage, now());
  let started = false;
  let expiryTimer;
  let localRefusal = false;

  function getChoice() {
    return consent && consent.expiresAt > now() ? consent.choice : null;
  }

  function disable() {
    const wasEnabled = started && win[disableKey] !== true;
    if (configured) win[disableKey] = true;
    if (wasEnabled) {
      try { win.ym(counterId, "destruct"); } catch { /* Revocation must still disable future calls. */ }
    }
  }

  function scheduleExpiry() {
    win.clearTimeout(expiryTimer);
    if (!consent) return;
    expiryTimer = win.setTimeout(() => {
      if (getChoice()) return scheduleExpiry();
      consent = null;
      try { storage.removeItem(CONSENT_KEY); } catch { /* Storage may be blocked. */ }
      disable();
      onChange(null);
      if (started) win.location.reload();
    }, Math.min(consent.expiresAt - now(), 2147483647));
  }

  function start() {
    if (!production || getChoice() !== "granted" || (started && win[disableKey] !== true)) return;
    win[disableKey] = false;
    if (typeof win.ym !== "function") {
      win.ym = function (...args) { (win.ym.a = win.ym.a || []).push(args); };
      win.ym.l = now();
    }
    if (!started) {
      const script = doc.createElement("script");
      script.async = true;
      script.src = "https://mc.yandex.ru/metrika/tag.js";
      script.dataset.zskAnalytics = "metrika";
      doc.head.append(script);
      started = true;
    }
    win.ym(counterId, "init", {
      webvisor: false,
      clickmap: false,
      trackLinks: false,
      accurateTrackBounce: true,
      trackHash: false,
      ecommerce: false,
      disableYtm: true,
    });
  }

  function choose(choice) {
    if (!["granted", "denied"].includes(choice)) return;
    const savedAt = now();
    consent = { version: VERSION, choice, savedAt, expiresAt: savedAt + CONSENT_TTL_MS };
    let persisted = false;
    let safeToReload = false;
    try {
      storage.setItem(CONSENT_KEY, JSON.stringify(consent));
      persisted = true;
      safeToReload = true;
    } catch {
      // Quota-limited storage can still contain an older permission. Clear it
      // before reloading; if that also fails, stop the tag on this document.
      if (choice === "denied") {
        try { storage.removeItem(CONSENT_KEY); safeToReload = true; } catch { /* Keep refusal in memory. */ }
      }
    }
    localRefusal = choice === "denied" && !safeToReload;
    scheduleExpiry();
    onChange(choice);
    if (choice === "granted") start();
    else {
      disable();
      // Never reload into an older stored permission after a failed write.
      if (started && safeToReload) win.location.reload();
    }
    return persisted;
  }

  function syncStoredConsent() {
    // A BFCache restore must not replace an unsaved refusal with stale storage.
    if (localRefusal) {
      onChange(getChoice());
      return;
    }
    consent = readConsent(storage, now());
    scheduleExpiry();
    onChange(getChoice());
    if (getChoice() === "granted") start();
    else {
      disable();
      if (started) win.location.reload();
    }
  }

  function trackTelegramClick({ href, placement, pagePath }) {
    if (!production || !started || getChoice() !== "granted" || win[disableKey] === true || !isBotLink(href)) return false;
    try {
      win.ym(counterId, "reachGoal", "telegram_click", {
        page_path: pagePath.split(/[?#]/, 1)[0],
        placement,
      });
      return true;
    } catch {
      return false; // An analytics failure must never interfere with a link.
    }
  }

  disable();
  scheduleExpiry();
  start();
  return { configured, getChoice, choose, syncStoredConsent, trackTelegramClick };
}
