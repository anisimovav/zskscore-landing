import "./analytics.js";
import "./report-switcher.js";
import "./report.css";
import knowledge from "./data/knowledge.json";
import { escapeHtml, codeId } from "./render-content.js";
import { knowledgeContextText } from "./knowledge-context.js";

const menuButton = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
function closeMenu(focus = false) {
  mobileMenu.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Открыть меню");
  if (focus) menuButton.focus();
}
menuButton.addEventListener("click", () => {
  const open = mobileMenu.hidden;
  mobileMenu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
});
mobileMenu.addEventListener("click", (e) => {
  if (e.target.closest("a")) closeMenu();
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".site-header")) closeMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mobileMenu.hidden) closeMenu(true);
});
matchMedia("(min-width: 801px)").addEventListener("change", (e) => {
  if (e.matches) closeMenu();
});

const queryInput = document.querySelector("#knowledge-query");
const clearButton = document.querySelector("#clear-search");
const articles = [...document.querySelectorAll(".knowledge-article")];
const topicLinks = [...document.querySelectorAll(".knowledge-nav nav a")];
const topicSelect = document.querySelector("#topic-select");
const results = document.querySelector("#knowledge-results");
const resultsList = document.querySelector("#search-results-list");
const searchCount = document.querySelector("#search-count");
let activeTopic = "check";
let searchTimer;

function showTopic(id) {
  if (!knowledge.topics.some((t) => t.id === id)) return;
  activeTopic = id;
  queryInput.value = "";
  clearButton.hidden = true;
  results.hidden = true;
  articles.forEach(
    (article) => (article.hidden = article.dataset.topic !== id),
  );
  topicLinks.forEach((link) => {
    if (link.hash === "#knowledge-" + id)
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  topicSelect.value = id;
}
function handleKnowledgeHash(scroll = true) {
  const hash = location.hash.slice(1);
  let id;
  if (hash.startsWith("knowledge-")) id = hash.slice(10);
  if (hash.startsWith("risk-")) id = "typologies";
  if (hash.startsWith("rejection-")) id = "rejections";
  if (!id || !knowledge.topics.some((t) => t.id === id)) return;
  showTopic(id);
  const target = document.getElementById(hash);
  if (target?.closest("details")) target.closest("details").open = true;
  if (scroll)
    requestAnimationFrame(() => {
      const focusTarget = target?.classList.contains("knowledge-article")
        ? target.querySelector("h3")
        : target;
      focusTarget?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start", behavior: "instant" });
    });
}
window.addEventListener("hashchange", () => handleKnowledgeHash());
handleKnowledgeHash(!!location.hash);
topicSelect.addEventListener("change", () => {
  if (location.hash === "#knowledge-" + topicSelect.value)
    showTopic(topicSelect.value);
  else location.hash = "knowledge-" + topicSelect.value;
});
topicLinks.forEach((link) =>
  link.addEventListener("click", () => {
    clearTimeout(searchTimer);
    if (location.hash === link.hash) showTopic(link.hash.slice(11));
  }),
);

const searchIndex = [
  ...knowledge.topics.map((t) => ({
    title: t.title,
    text: [knowledgeContextText(t.id), ...t.paragraphs].filter(Boolean).join(" "),
    type: "Статья",
    hash: "knowledge-" + t.id,
    keywords: [t.summary, t.command || "", ...(t.relatedCommands || [])].join(" "),
  })),
  ...knowledge.riskGroups.flatMap((g) =>
    g.codes.map((c) => ({
      title: c.code + " — " + c.description,
      text: c.description,
      type: "Типология ЗСК",
      hash: "risk-" + codeId(c.code),
      keywords: g.title,
      code: c.code,
    })),
  ),
  ...knowledge.rejectionCodes.map((c) => ({
    title: c.code + " — " + c.description,
    text: c.description,
    type: "Причина отказа",
    hash: "rejection-" + codeId(c.code),
    keywords: "отказ причина код",
    code: c.code,
  })),
  ...knowledge.rejectionStatuses.map((c) => ({
    title: "Тип " + c.code + " — " + c.description,
    text: c.description,
    type: "Тип записи об отказе",
    hash: "rejection-status-" + codeId(c.code),
    keywords: "служебный тип запись отказ",
    code: c.code,
  })),
];
const normalize = (text) =>
  text.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();
function runSearch() {
  const query = normalize(queryInput.value);
  clearButton.hidden = !query;
  if (!query) {
    showTopic(activeTopic);
    return;
  }
  results.hidden = false;
  articles.forEach((a) => (a.hidden = true));
  topicLinks.forEach((a) => a.removeAttribute("aria-current"));
  if (query.length < 2 && !/^\d$/.test(query)) {
    searchCount.textContent = "Введите хотя бы два символа или код записи";
    resultsList.innerHTML =
      '<p class="search-empty">Можно искать по слову, команде или коду: например, «абонемент» или «8.01».</p>';
    return;
  }
  const normalizedCode = /^\d{1,2}\.\d{1,2}$/.test(query)
    ? query.split(".")[0] + "." + query.split(".")[1].padStart(2, "0")
    : query;
  const tokens = normalizedCode.split(/\s+/);
  const matches = searchIndex
    .filter((item) =>
      tokens.every((token) =>
        normalize(item.title + " " + item.text + " " + item.keywords).includes(
          token,
        ),
      ),
    )
    .sort(
      (a, b) =>
        Number(b.code === normalizedCode) - Number(a.code === normalizedCode),
    );
  searchCount.textContent = matches.length
    ? `Найдено: ${matches.length}${matches.length > 20 ? ". Показаны первые 20 — уточните запрос." : ""}`
    : "Ничего не найдено";
  resultsList.innerHTML = matches.length
    ? matches
        .slice(0, 20)
        .map((item) => {
          const matchAt = normalize(item.text).indexOf(tokens[0]);
          const start = Math.max(0, matchAt - 35);
          const excerpt =
            (start ? "…" : "") +
            item.text.slice(start, start + 210) +
            (item.text.length > start + 210 ? "…" : "");
          return `<a class="search-result" href="#${item.hash}"><span>${escapeHtml(item.type)}</span><strong>${escapeHtml(item.title)}</strong>${item.type === "Статья" ? `<p>${escapeHtml(excerpt)}</p>` : ""}</a>`;
        })
        .join("")
    : '<div class="search-empty"><h3>Попробуйте другое слово</h3><p>Например, «мониторинг», «отказы» или код «8.01». Также можно выбрать раздел в содержании.</p></div>';
}
queryInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(runSearch, 100);
});
clearButton.addEventListener("click", () => {
  clearTimeout(searchTimer);
  showTopic(activeTopic);
  queryInput.focus();
});
resultsList.addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (link && link.hash === location.hash) {
    clearTimeout(searchTimer);
    handleKnowledgeHash();
  }
});

const copyStatus = document.querySelector(".copy-status");
let copyTimer;
async function copyText(value, message) {
  try {
    await navigator.clipboard.writeText(value);
    copyStatus.textContent = message;
  } catch {
    copyStatus.textContent =
      "Не удалось скопировать автоматически. Выделите текст команды или скопируйте адрес страницы.";
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => (copyStatus.textContent = ""), 4500);
}
document
  .querySelectorAll("[data-command]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      copyText(
        button.dataset.command,
        "Команда " + button.dataset.command + " скопирована",
      ),
    ),
  );
document
  .querySelectorAll("[data-copy-article]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      copyText(
        location.origin + location.pathname + "#" + button.dataset.copyArticle,
        "Ссылка на раздел скопирована",
      ),
    ),
  );
document.getElementById("year").textContent = String(new Date().getFullYear());
