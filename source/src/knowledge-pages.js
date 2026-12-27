import { escapeHtml, renderKnowledgeArticle } from "./render-content.js";
import { renderSeoHead } from "./seo-head.js";
import { KNOWLEDGE_HUB, KNOWLEDGE_ROUTES, knowledgePath } from "./seo-routes.js";

const botUrl = "https://t.me/zskscorebot";
const arrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>';
const icons = `<svg class="icon-library" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><symbol id="arrow" viewBox="0 0 24 24"><path d="M5 12h14M12 5l7 7-7 7"/></symbol><symbol id="copy" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></symbol><symbol id="plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol></defs></svg>`;

function renderBreadcrumbs(items) {
  return `<nav class="knowledge-breadcrumbs" aria-label="Хлебные крошки"><ol>${items.map((item, index) => `<li>${index === items.length - 1 ? `<span aria-current="page">${escapeHtml(item.name)}</span>` : `<a href="${item.path}">${escapeHtml(item.name)}</a>`}</li>`).join("")}</ol></nav>`;
}

function renderTopicLinks(data, currentId) {
  return data.topics.map((topic) => `<a href="${knowledgePath(topic.id)}"${topic.id === currentId ? ' aria-current="page"' : ""}>${escapeHtml(topic.title)}${arrow}</a>`).join("");
}

function renderTopicCard(topic, index) {
  return `<a class="knowledge-topic-card" href="${knowledgePath(topic.id)}"><span class="knowledge-topic-number" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><div><span class="knowledge-topic-kicker">${escapeHtml(topic.kicker)}</span><h2>${escapeHtml(topic.title)}</h2><p>${escapeHtml(topic.summary)}</p></div>${arrow}</a>`;
}

function renderCta() {
  return `<section class="knowledge-cta" aria-labelledby="knowledge-cta-title"><div><h2 id="knowledge-cta-title">Прочитать отчёт по своему ИНН</h2><p>Откройте ZSK Risk в Telegram и отправьте ИНН организации или ИП</p></div><a class="button primary" href="${botUrl}" target="_blank" rel="noopener noreferrer">Открыть бота ${arrow}</a><a class="knowledge-price-link" href="/#pricing">Тарифы и лимиты</a></section>`;
}

function renderHub(data) {
  return `<section class="knowledge-hub-intro"><p class="knowledge-eyebrow">Инструкция ZSK Risk</p><h1>База знаний</h1><p>Как проверить контрагента по ИНН, прочитать отчёт и разобраться в истории рисков</p></section><div class="knowledge-topic-grid">${data.topics.map(renderTopicCard).join("")}</div>${renderCta()}`;
}

function renderArticle(data, route) {
  const topic = data.topics.find((item) => item.id === route.id);
  if (!topic) throw new Error(`Missing knowledge data for ${route.id}`);
  const links = renderTopicLinks(data, route.id);
  const related = route.relatedIds.map((id) => {
    const item = data.topics.find((entry) => entry.id === id);
    if (!item) throw new Error(`Missing related knowledge topic ${id}`);
    return `<a href="${knowledgePath(id)}"><span>${escapeHtml(item.title)}</span>${arrow}</a>`;
  }).join("");
  return `<details class="knowledge-mobile-nav"><summary>Все разделы базы знаний ${arrow}</summary><nav aria-label="Разделы базы знаний">${links}</nav></details><div class="knowledge-page-layout"><aside class="knowledge-page-sidebar"><nav aria-label="Разделы базы знаний"><a class="knowledge-all-link" href="/knowledge/">База знаний</a>${links}<a class="knowledge-offer-link" href="/offer/">Оферта и условия ${arrow}</a></nav></aside><div class="knowledge-page-reader">${renderKnowledgeArticle(data, topic, { headingLevel: 1, standalone: true })}<section class="knowledge-related" aria-labelledby="knowledge-related-title"><h2 id="knowledge-related-title">Связанные статьи</h2><div>${related}</div></section>${renderCta()}</div></div><div class="copy-status" role="status" aria-live="polite"></div>`;
}

/** Render an indexable document. Only UI enhancements depend on the client entry. */
export function renderKnowledgePage({
  data,
  route = KNOWLEDGE_HUB,
  theme,
  toggle,
  scriptSrc = "/src/knowledge-page.js",
  stylesheets = [],
  modulePreloads = [],
}) {
  const topic = data.topics.find((item) => item.id === route.id);
  if (route.id !== KNOWLEDGE_HUB.id && !topic)
    throw new Error(`Unknown knowledge page ${route.id}`);
  const breadcrumbs = [
    { name: "Главная", path: "/" },
    { name: "База знаний", path: KNOWLEDGE_HUB.path },
    ...(topic ? [{ name: topic.title, path: route.path }] : []),
  ];
  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#040a16" />
    <script>${theme}</script>
    ${renderSeoHead({ ...route, breadcrumbs })}
    ${stylesheets.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}" />`).join("\n    ")}
    ${modulePreloads.map((href) => `<link rel="modulepreload" href="${escapeHtml(href)}" />`).join("\n    ")}
    <script type="module" src="${escapeHtml(scriptSrc)}"></script>
    <noscript><style>.js-only{display:none!important}</style></noscript>
  </head>
  <body class="knowledge-page${topic ? " knowledge-topic-page" : " knowledge-hub-page"}">
    ${icons}
    <a class="skip-link" href="#main">Перейти к содержанию</a>
    <header class="site-header knowledge-page-header"><div class="wrap knowledge-header-inner">
      <a class="brand" href="/" aria-label="ZSK Risk — на главную"><img src="/brand-logo-96.webp" srcset="/brand-logo-96.webp 96w, /brand-logo-144.webp 144w" sizes="(max-width: 580px) 36px, (max-width: 800px) 38px, 46px" width="46" height="46" alt="" decoding="async" /><span>ZSK <span class="brand-risk">Risk</span></span></a>
      <a class="knowledge-header-home" href="/">На главную</a>
      <a class="knowledge-header-bot" href="${botUrl}" target="_blank" rel="noopener noreferrer">Открыть бота ${arrow}</a>
      ${toggle}
    </div></header>
    <main class="wrap knowledge-page-main" id="main">
      ${renderBreadcrumbs(breadcrumbs)}
      ${topic ? renderArticle(data, route) : renderHub(data)}
    </main>
    <footer class="wrap knowledge-page-footer"><nav aria-label="Ссылки внизу страницы"><a href="/">ZSK Risk</a><a href="/knowledge/">База знаний</a><a href="/offer/">Публичная оферта</a><a href="${escapeHtml(data.supportUrl || "https://t.me/zskscore_feedback_bot")}" target="_blank" rel="noopener noreferrer">Поддержка ${arrow}</a></nav><p>Сведения помогают разобраться в отчёте. Цвет статуса не заменяет оценку контрагента.</p></footer>
  </body>
</html>`;
}

export const KNOWLEDGE_PAGES = [KNOWLEDGE_HUB, ...KNOWLEDGE_ROUTES];
