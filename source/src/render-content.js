import { knowledgeContext } from "./knowledge-context.js";

export function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
}
const money = (value) => new Intl.NumberFormat("ru-RU").format(value);
const commandMarkup = (text) =>
  escapeHtml(text)
    .replace(/\/(?:[a-z][a-z_]+)/g, (command) =>
      command === "/offer"
        ? '<a href="/offer/">читать на сайте</a>'
        : `<code>${command}</code>`,
    )
    .replace(/\n/g, "<br>");
export const codeId = (code) => String(code).replaceAll(".", "-");

function renderKnowledgeContext(id) {
  const context = knowledgeContext[id];
  if (!context) return "";
  return context.paragraphs.map((paragraph, index) => {
    const source = index === 0
      ? ` <a href="${escapeHtml(context.source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(context.source.label)}</a>.`
      : "";
    return `<p class="knowledge-context">${escapeHtml(paragraph)}${source}</p>`;
  }).join("");
}

export function renderPricing(p) {
  const items = [
    [
      "Разовая проверка",
      p.lookupPrice,
      "за один ИНН",
      "С абонементом или без него",
    ],
    [
      "Абонемент",
      p.membershipPrice,
      `на ${p.membershipDays} дней`,
      `${p.membershipChecks} проверок · до ${p.dailyManualLimit} ручных в день`,
    ],
    [
      "Мониторинг компании",
      p.subscriptionPrice,
      "за один ИНН",
      `До ${p.subscriptionDays} дней, в пределах абонемента`,
    ],
    [
      "Уведомление",
      p.notificationPrice,
      "дополнительной оплаты",
      `Расходует ${p.notificationChecks} проверку из общего пакета`,
    ],
  ];
  return `<div class="price-row">${items.map(([name, price, unit, detail], i) => `<div class="price-item${i === 1 ? " price-membership" : ""}"><h3>${name}</h3><div class="price-number">${money(price)}<span>₽</span></div><p class="price-unit">${unit}</p><p class="price-detail">${detail}</p></div>`).join("")}</div>`;
}

export function renderCatalog(data, topic, headingLevel = 4) {
  if (topic === "typologies")
    return `<div class="risk-catalog">${data.riskGroups.map((group) => `<details class="risk-group" id="risk-group-${escapeHtml(group.id)}"><summary><span>${escapeHtml(group.title)}</span><small>${group.codes.length}</small><svg aria-hidden="true"><use href="#plus"/></svg></summary><dl>${group.codes.map((item) => `<div class="catalog-row" id="risk-${codeId(item.code)}" tabindex="-1"><dt>${escapeHtml(item.code)}</dt><dd>${escapeHtml(item.description)}</dd></div>`).join("")}</dl></details>`).join("")}</div>`;
  if (topic === "rejections")
    return `<div class="rejection-catalog"><h${headingLevel}>Коды причин отказов</h${headingLevel}><dl>${data.rejectionCodes.map((item) => `<div class="catalog-row" id="rejection-${codeId(item.code)}" tabindex="-1"><dt>${escapeHtml(item.code)}</dt><dd>${escapeHtml(item.description)}</dd></div>`).join("")}</dl><h${headingLevel}>Служебные типы записей</h${headingLevel}><p class="catalog-intro">Тип сообщения и причина отказа — разные поля.</p><dl>${data.rejectionStatuses.map((item) => `<div class="catalog-row" id="rejection-status-${codeId(item.code)}" tabindex="-1"><dt>${escapeHtml(item.code)}</dt><dd>${escapeHtml(item.description)}</dd></div>`).join("")}</dl></div>`;
  return "";
}

// The homepage reader and permanent article URLs share this exact content.
export function renderKnowledgeArticle(
  data,
  topic,
  { headingLevel = 3, hidden = false, standalone = false } = {},
) {
  if (![1, 2, 3].includes(headingLevel))
    throw new Error("Knowledge article heading must be h1, h2 or h3");
  return `<article class="knowledge-article" id="knowledge-${topic.id}" data-topic="${topic.id}"${hidden ? " hidden" : ""}><div class="article-heading"><span>${escapeHtml(topic.kicker)}</span><button type="button" class="copy-article js-only" data-copy-article="knowledge-${topic.id}" aria-label="Скопировать ссылку на раздел «${escapeHtml(topic.title)}»"><svg aria-hidden="true"><use href="#copy"/></svg><span>Скопировать ссылку</span></button></div><h${headingLevel} tabindex="-1">${escapeHtml(topic.title)}</h${headingLevel}><p class="article-summary">${escapeHtml(topic.summary)}</p>${topic.command ? `<div class="command-row js-only"><span>Быстрые действия</span>${[topic.command, ...(topic.relatedCommands || [])].map((c) => (c === "/offer" ? '<a class="command-button" href="/offer/">Читать оферту<svg aria-hidden="true"><use href="#arrow"/></svg></a>' : `<button type="button" class="command-button" data-command="${escapeHtml(c)}" aria-label="Скопировать команду ${escapeHtml(c)}"><code>${escapeHtml(c)}</code><svg aria-hidden="true"><use href="#copy"/></svg></button>`)).join("")}</div>` : ""}<div class="article-prose">${renderKnowledgeContext(topic.id)}${topic.paragraphs.map((p) => `<p>${commandMarkup(p)}</p>`).join("")}</div>${renderCatalog(data, topic.id, headingLevel + 1)}<div class="article-footnote"><span>Из инструкции ZSK Risk</span>${standalone ? "" : `<a href="${knowledgePath(topic.id)}">Открыть статью отдельно</a>`}<a href="${escapeHtml(data.supportUrl || "https://t.me/zskscore_feedback_bot")}" target="_blank" rel="noopener noreferrer">Уточнить у поддержки</a></div></article>`;
}

export function renderKnowledge(data) {
  return `<aside class="knowledge-nav js-only"><span class="contents-label">Содержание</span><nav aria-label="Разделы базы знаний">${data.topics.map((topic, i) => `<a href="#knowledge-${topic.id}"${i === 0 ? ' aria-current="page"' : ""}>${escapeHtml(topic.title)}<svg aria-hidden="true"><use href="#arrow"/></svg></a>`).join("")}</nav><a class="instruction-link" href="/offer/">Оферта и условия →</a></aside>
  <div class="reader-content"><div class="mobile-topic-select js-only"><label for="topic-select">Раздел базы знаний</label><select id="topic-select">${data.topics.map((t) => `<option value="${t.id}">${escapeHtml(t.title)}</option>`).join("")}</select></div><div class="search-results" id="knowledge-results" hidden><p id="search-count" role="status" aria-live="polite"></p><div id="search-results-list"></div></div><div id="knowledge-articles">${data.topics.map((topic, i) => renderKnowledgeArticle(data, topic, { hidden: i !== 0 })).join("")}</div><div class="copy-status" role="status" aria-live="polite"></div></div>`;
}
import { knowledgePath } from "./seo-routes.js";

