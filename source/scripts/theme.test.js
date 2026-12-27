import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";

const script = readFileSync(
  new URL("../src/theme.js", import.meta.url),
  "utf8",
);

function page({ light = true, saved, query = "", blocked = false, linkHref = "/offer/" } = {}) {
  const handlers = {};
  const listen = (event, handler) => {
    handlers[event] = handler;
  };
  const root = { dataset: {} };
  const media = { matches: light, addEventListener: listen };
  const meta = {};
  const toggle = {
    addEventListener: listen,
    setAttribute(name, value) {
      this[name] = value;
    },
  };
  const link = {
    href: linkHref,
    getAttribute(name) {
      return this[name];
    },
    setAttribute(name, value) {
      this[name] = value;
    },
  };
  const document = {
    addEventListener: listen,
    documentElement: root,
    querySelector: (selector) => (selector === ".theme-toggle" ? toggle : meta),
    querySelectorAll: () => [link],
  };
  const location = new URL("https://zskscore.ru/" + query);
  const localStorage = {
    getItem() {
      if (blocked) throw Error();
      return saved;
    },
    setItem(key, value) {
      if (blocked) throw Error();
      saved = value;
    },
  };
  runInNewContext(script, {
    window: { addEventListener: listen, matchMedia: () => media },
    document,
    location,
    localStorage,
    URL,
    URLSearchParams,
    history: {
      replaceState: (state, title, url) => {
        location.href = url.href;
      },
    },
  });
  const firstFrame = root.dataset.theme;
  handlers.DOMContentLoaded();
  return {
    handlers,
    media,
    root,
    location,
    firstFrame,
    link,
    toggle,
    meta,
    saved: () => saved,
  };
}

test("Тема устройства действует до явного выбора посетителя", () => {
  const p = page();
  assert.equal(p.firstFrame, "light");
  p.media.matches = false;
  p.handlers.change();
  assert.equal(p.root.dataset.theme, "dark");
  assert.equal(p.meta.content, "#040a16");
  p.handlers.click();
  p.handlers.change();
  assert.equal(p.saved(), "light");
  assert.equal(p.root.dataset.theme, "light");
  assert.equal(p.meta.content, "#f7f9fd");
  assert.equal(p.toggle["aria-label"], "Включить тёмную тему");
});

test("Прямая ссылка открывает предпросмотр без перезаписи предпочтения", () => {
  const p = page({ saved: "dark", query: "?theme=light&src=test#report" });
  assert.equal(p.firstFrame, "light");
  assert.equal(p.link.href, "/offer/?theme=light");
  assert.equal(p.saved(), "dark");
  p.handlers.click();
  assert.equal(p.location.search, "?src=test");
  assert.equal(p.location.hash, "#report");
  assert.equal(p.link.href, "/offer/");
  assert.equal(p.root.dataset.theme, "dark");
  assert.equal(
    page({ saved: "light", query: "?theme=dark" }).firstFrame,
    "dark",
  );
});

test("Недоступное хранилище и неизвестная тема не мешают переключению", () => {
  const p = page({ blocked: true, light: false, query: "?theme=unknown" });
  assert.equal(p.firstFrame, "dark");
  p.handlers.click();
  assert.equal(p.root.dataset.theme, "light");
  assert.equal(p.toggle.title, "Включить тёмную тему");
});

test("Тема в ссылке статьи сохраняет якорь и другие параметры", () => {
  const p = page({ query: "?theme=light", linkHref: "/knowledge/typologies/?from=guide#risk-8-01" });
  assert.equal(p.link.href, "/knowledge/typologies/?from=guide&theme=light#risk-8-01");
  p.handlers.click();
  assert.equal(p.link.href, "/knowledge/typologies/?from=guide#risk-8-01");
  assert.equal(page({ query: "?theme=light", linkHref: "/#pricing" }).link.href, "/?theme=light#pricing");
});
