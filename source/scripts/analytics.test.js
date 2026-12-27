import assert from "node:assert/strict";
import test from "node:test";
import { CONSENT_KEY, CONSENT_TTL_MS, createAnalyticsController, readConsent, isBotLink, telegramPlacement } from "../src/analytics-core.js";

const START = Date.UTC(2026, 11, 25, 12);
const savedChoice = (choice, time = START) => JSON.stringify({ version: 1, choice, savedAt: time, expiresAt: time + CONSENT_TTL_MS });

function harness({ saved, host = "zskscore.ru", protocol = "https:", blocked = false, writeBlocked = false, removeBlocked = false, counterId = 123456 } = {}) {
  let time = START;
  let persisted = saved ?? null;
  let reloads = 0;
  let timerId = 0;
  const timers = new Map();
  const scripts = [];
  const updates = [];
  const storage = {
    getItem: () => { if (blocked) throw Error("storage disabled"); return persisted; },
    setItem: (key, value) => { assert.equal(key, CONSENT_KEY); if (blocked || writeBlocked) throw Error("storage write disabled"); persisted = value; },
    removeItem: () => { if (blocked || removeBlocked) throw Error("storage removal disabled"); persisted = null; },
  };
  const win = {
    location: { hostname: host, protocol, href: `${protocol}//${host}/?utm_source=test#report`, reload: () => reloads++ },
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  const doc = { createElement: (tag) => { assert.equal(tag, "script"); return { dataset: {} }; }, head: { append: (script) => scripts.push(script) } };
  const controller = createAnalyticsController({ counterId, win, doc, storage, now: () => time, onChange: (choice) => updates.push(choice) });
  return { controller, win, scripts, storage, updates, timers,
    saved: () => persisted, calls: () => win.ym?.a ?? [], reloads: () => reloads,
    setSaved: (value) => { persisted = value; }, setTime: (value) => { time = value; } };
}

test("No consent, refusal, malformed or expired consent never load a counter", () => {
  for (const saved of [null, "invalid JSON", savedChoice("denied"), savedChoice("granted", START - CONSENT_TTL_MS), savedChoice("granted", START + 1)]) {
    const h = harness({ saved });
    assert.equal(h.scripts.length, 0);
    assert.equal(h.calls().length, 0);
    assert.equal(h.win.disableYaCounter123456, true);
  }
});

test("Consent requires the expected version and exact finite 180-day lifetime", () => {
  for (const saved of [
    JSON.stringify({ version: 2, choice: "granted", savedAt: START, expiresAt: START + CONSENT_TTL_MS }),
    JSON.stringify({ version: 1, choice: "granted", savedAt: START, expiresAt: START + CONSENT_TTL_MS * 10 }),
    JSON.stringify({ version: 1, choice: "granted", savedAt: "yesterday", expiresAt: "forever" }),
  ]) assert.equal(readConsent({ getItem: () => saved }, START), null);
});

test("Explicit permission installs one asynchronous tag with limited collection", () => {
  const h = harness();
  h.controller.choose("granted");
  h.controller.choose("granted");
  assert.equal(h.scripts.length, 1);
  assert.equal(h.scripts[0].src, "https://mc.yandex.ru/metrika/tag.js");
  assert.equal(h.scripts[0].async, true);
  assert.equal(h.win.disableYaCounter123456, false);
  assert.deepEqual(h.calls(), [[123456, "init", {
    webvisor: false, clickmap: false, trackLinks: false, accurateTrackBounce: true,
    trackHash: false, ecommerce: false, disableYtm: true,
  }]]);
  assert.equal(readConsent(h.storage, START).expiresAt, START + CONSENT_TTL_MS);
  assert.ok([...h.timers.values()].every(({ delay }) => delay <= 2147483647));
});

test("An existing consent loads on production HTTPS, never localhost or another host", () => {
  assert.equal(harness({ saved: savedChoice("granted") }).scripts.length, 1);
  for (const options of [{ host: "127.0.0.1" }, { host: "localhost" }, { host: "preview.zskscore.ru" }, { host: "zskscore.ru.evil.test" }, { protocol: "http:" }, { counterId: null }]) {
    const h = harness({ ...options, saved: savedChoice("granted") });
    h.controller.choose("granted");
    assert.equal(h.scripts.length, 0);
    assert.equal(h.calls().length, 0);
  }
});

test("Revoking consent disables the tag before reloading the same URL", () => {
  const h = harness({ saved: savedChoice("granted") });
  const originalUrl = h.win.location.href;
  h.controller.choose("denied");
  assert.equal(h.controller.getChoice(), "denied");
  assert.equal(h.win.disableYaCounter123456, true);
  assert.deepEqual(h.calls().at(-1), [123456, "destruct"]);
  assert.equal(h.reloads(), 1);
  assert.equal(h.win.location.href, originalUrl);
  assert.equal(readConsent(h.storage, START).choice, "denied");
  assert.equal(h.controller.trackTelegramClick({ href: "https://t.me/zskscorebot", pagePath: "/", placement: "hero" }), false);
  assert.equal(h.calls().filter((call) => call[1] === "reachGoal").length, 0);
});

test("Refusal in another tab and expiry stop an initialized counter", () => {
  const otherTab = harness({ saved: savedChoice("granted") });
  otherTab.setSaved(savedChoice("denied"));
  otherTab.controller.syncStoredConsent();
  assert.equal(otherTab.win.disableYaCounter123456, true);
  assert.equal(otherTab.reloads(), 1);
  const expired = harness({ saved: savedChoice("granted") });
  expired.setTime(START + CONSENT_TTL_MS);
  [...expired.timers.values()][0].callback();
  assert.equal(expired.controller.getChoice(), null);
  assert.equal(expired.saved(), null);
  assert.equal(expired.win.disableYaCounter123456, true);
  assert.equal(expired.reloads(), 1);
});

test("Blocked local storage requires permission again and does not break the page", () => {
  const h = harness({ blocked: true });
  assert.equal(h.scripts.length, 0);
  assert.doesNotThrow(() => h.controller.choose("granted"));
  assert.equal(h.scripts.length, 1);
  assert.doesNotThrow(() => h.controller.choose("denied"));
  assert.equal(h.controller.getChoice(), "denied");
  assert.equal(h.reloads(), 0);
  assert.deepEqual(h.calls().at(-1), [123456, "destruct"]);
});

test("Revocation clears a readable stale permission when only writes are blocked", () => {
  const h = harness({ saved: savedChoice("granted"), writeBlocked: true });
  assert.equal(h.scripts.length, 1);
  assert.equal(h.controller.choose("denied"), false, "The refusal itself could not be saved");
  assert.equal(h.saved(), null, "The older permission was removed");
  assert.equal(h.win.disableYaCounter123456, true);
  assert.deepEqual(h.calls().at(-1), [123456, "destruct"]);
  assert.equal(h.reloads(), 1);
  const reloaded = harness({ saved: h.saved(), writeBlocked: true });
  assert.equal(reloaded.scripts.length, 0, "Reload must not reactivate the counter");
});

test("If writing and removal fail, revocation stops the counter without reloading into stale permission", () => {
  const h = harness({ saved: savedChoice("granted"), writeBlocked: true, removeBlocked: true });
  assert.equal(h.controller.choose("denied"), false);
  assert.equal(h.controller.getChoice(), "denied");
  assert.equal(readConsent(h.storage, START).choice, "granted", "Storage remains readable but cannot be changed");
  assert.equal(h.reloads(), 0);
  assert.equal(h.win.disableYaCounter123456, true);
  assert.deepEqual(h.calls().at(-1), [123456, "destruct"]);
  assert.equal(h.controller.trackTelegramClick({ href: "https://t.me/zskscorebot", pagePath: "/", placement: "hero" }), false);
  h.controller.choose("denied");
  assert.equal(h.calls().filter((call) => call[1] === "destruct").length, 1);
  h.controller.syncStoredConsent();
  assert.equal(h.controller.getChoice(), "denied", "Restoring the same page must retain its unsaved refusal");
  assert.equal(h.win.disableYaCounter123456, true);

  h.controller.choose("granted");
  assert.equal(h.win.disableYaCounter123456, false);
  assert.equal(h.calls().at(-1)[1], "init", "A new explicit grant may restart a stopped counter");
  assert.equal(h.scripts.length, 1, "Restart reuses the loaded tag script");
});

test("Only the exact bot URL records a manual goal, with path and placement only", () => {
  const h = harness();
  const click = { href: "https://t.me/zskscorebot", pagePath: "/knowledge/check/?utm_source=test#section", placement: "knowledge_cta" };
  assert.equal(h.controller.trackTelegramClick(click), false);
  h.controller.choose("granted");
  assert.equal(h.controller.trackTelegramClick(click), true);
  assert.equal(click.href, "https://t.me/zskscorebot");
  assert.deepEqual(h.calls().at(-1), [123456, "reachGoal", "telegram_click", { page_path: "/knowledge/check/", placement: "knowledge_cta" }]);
  for (const href of ["https://t.me/zskscore_feedback_bot", "https://t.me/zskscorebot?start=ad", "https://t.me/zskscorebot#x", "https://t.me/zskscorebot_other", "https://t.me.evil.test/zskscorebot", "https://u:p@t.me/zskscorebot", "javascript:void(0)"]) {
    assert.equal(isBotLink(href), false);
    assert.equal(h.controller.trackTelegramClick({ ...click, href }), false);
  }
  assert.equal(h.calls().filter((call) => call[1] === "reachGoal").length, 1);
});

test("Click placement distinguishes the header, footer, and content sections", () => {
  for (const [selector, expected] of [["header", "header"], ["footer", "footer"], [".hero", "hero"], [".knowledge-cta", "knowledge_cta"]]) {
    assert.equal(telegramPlacement({ closest: (candidate) => candidate === selector ? {} : null }), expected);
  }
  assert.equal(telegramPlacement({ closest: (selector) => selector === "section[id], article[id]" ? { id: "report" } : null }), "report");
});
