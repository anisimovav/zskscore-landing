// Inlined in both document heads so the first frame uses the right palette.
(() => {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const key = "zsk-theme";
  const valid = (value) => value === "light" || value === "dark";
  const preview = () => new URLSearchParams(location.search).get("theme");
  let preference;
  let button;
  let links = [];

  function readPreference() {
    try {
      preference = localStorage.getItem(key);
    } catch {
      // Storage can be disabled. The button still works for this page.
    }
  }

  function apply() {
    const requested = preview();
    const explicit = valid(requested) ? requested : preference;
    const light = valid(explicit) ? explicit === "light" : media.matches;
    root.dataset.theme = light ? "light" : "dark";
    meta.content = light ? "#f7f9fd" : "#040a16";
    if (!button) return;
    button.title = light ? "Включить тёмную тему" : "Включить светлую тему";
    button.setAttribute("aria-label", button.title);
    for (const [link, href] of links) {
      const url = new URL(href, location.origin);
      if (valid(requested)) url.searchParams.set("theme", requested);
      link.setAttribute(
        "href",
        valid(requested) ? url.pathname + url.search + url.hash : href,
      );
    }
  }

  readPreference();
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    button = document.querySelector(".theme-toggle");
    links = Array.from(
      document.querySelectorAll('a[href="/"], a[href^="/#"], a[href^="/offer/"], a[href^="/knowledge/"]'),
      (link) => [link, link.getAttribute("href")],
    );
    apply();
    button.addEventListener("click", () => {
      preference = root.dataset.theme === "light" ? "dark" : "light";
      try {
        localStorage.setItem(key, preference);
      } catch {
        // Keep the choice in memory.
      }
      if (valid(preview())) {
        const url = new URL(location.href);
        url.searchParams.delete("theme");
        history.replaceState(history.state, "", url);
      }
      apply();
    });
  });
  media.addEventListener("change", apply);
  window.addEventListener("popstate", apply);
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      readPreference();
      apply();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      readPreference();
      apply();
    }
  });
})();
