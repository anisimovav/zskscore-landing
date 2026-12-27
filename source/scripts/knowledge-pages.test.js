import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderKnowledge, renderKnowledgeArticle, escapeHtml } from "../src/render-content.js";
import { KNOWLEDGE_PAGES, renderKnowledgePage } from "../src/knowledge-pages.js";
import { KNOWLEDGE_HUB, KNOWLEDGE_ROUTES, SEO_ROUTES, SITE_ORIGIN, knowledgePath, renderSitemap } from "../src/seo-routes.js";

const data = JSON.parse(readFileSync(new URL("../src/data/knowledge.json", import.meta.url), "utf8"));
const theme = readFileSync(new URL("../src/theme.js", import.meta.url), "utf8");
const toggle = readFileSync(new URL("../src/theme-toggle.html", import.meta.url), "utf8");
const render = (route) => renderKnowledgePage({ data, route, theme, toggle });
const count = (text, expression) => [...text.matchAll(expression)].length;

test("Each public knowledge topic has one unique permanent URL and complete metadata", () => {
  assert.deepEqual(KNOWLEDGE_ROUTES.map((route) => route.id).sort(), data.topics.map((topic) => topic.id).sort());
  assert.equal(SEO_ROUTES.length, 11);
  for (const key of ["path", "title", "description"])
    assert.equal(new Set(SEO_ROUTES.map((route) => route[key])).size, SEO_ROUTES.length, key);
  for (const route of KNOWLEDGE_ROUTES) {
    assert.equal(knowledgePath(route.id), route.path);
    assert.match(route.path, /^\/knowledge\/[a-z]+\/$/);
    assert.ok(route.relatedIds.length > 0);
    assert.ok(!route.relatedIds.includes(route.id));
    for (const id of route.relatedIds) assert.ok(knowledgePath(id));
  }
  assert.throws(() => knowledgePath("missing"), /Unknown knowledge topic/);
});

test("All nine documents have one H1, a self canonical and matching breadcrumbs schema", () => {
  for (const route of KNOWLEDGE_PAGES) {
    const html = render(route);
    assert.equal(count(html, /<h1(?:\s|>)/g), 1, route.path);
    assert.equal(count(html, /<title>/g), 1, route.path);
    assert.ok(html.includes(`<title>${escapeHtml(route.title)}</title>`));
    assert.ok(html.includes(`<link rel="canonical" href="${SITE_ORIGIN}${route.path}"`));
    assert.ok(html.includes('class="theme-toggle"'));
    assert.ok(html.includes('href="/offer/"'));
    assert.ok(html.includes('href="https://t.me/zskscorebot"'));
    assert.ok(html.includes('href="/#pricing"'));
    assert.ok(!html.includes('/src/main.js'));
    assert.equal(count(html, /<article[^>]*\bhidden/g), 0);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    const page = schema["@graph"].find((item) => item["@type"] === "WebPage");
    const breadcrumbs = schema["@graph"].find((item) => item["@type"] === "BreadcrumbList");
    assert.equal(page.url, SITE_ORIGIN + route.path);
    assert.equal(breadcrumbs.itemListElement.at(-1).item, page.url);
    assert.equal(breadcrumbs.itemListElement.length, route.id === KNOWLEDGE_HUB.id ? 2 : 3);
    for (const item of breadcrumbs.itemListElement)
      assert.ok(html.includes(escapeHtml(item.name)), `Visible breadcrumb: ${item.name}`);
    assert.ok(!page.author && !page.datePublished && !page.dateModified);
  }
});

test("Standalone articles use the same source paragraphs and catalogues as the homepage", () => {
  const homepage = renderKnowledge(data);
  for (const topic of data.topics) {
    const route = KNOWLEDGE_ROUTES.find((entry) => entry.id === topic.id);
    const page = render(route);
    const article = renderKnowledgeArticle(data, topic, { headingLevel: 1, standalone: true });
    assert.ok(page.includes(article), route.id);
    assert.ok(homepage.includes(`id="knowledge-${topic.id}"`));
    assert.ok(homepage.includes(`href="${route.path}">Открыть статью отдельно</a>`));
    const prose = article.match(/<div class="article-prose">(.*?)<\/div>/s)[1];
    assert.ok(homepage.includes(prose), `Same prose for ${topic.id}`);
    assert.ok(page.includes(escapeHtml(topic.summary)));
  }
  assert.equal(count(homepage, /<article[^>]*\bhidden/g), data.topics.length - 1);
  assert.equal(count(homepage, /<h3 tabindex="-1">/g), data.topics.length);
  for (const group of data.riskGroups) {
    for (const code of group.codes) {
      const description = escapeHtml(code.description);
      assert.ok(homepage.includes(description));
      assert.ok(render(KNOWLEDGE_ROUTES.find((route) => route.id === "typologies")).includes(description));
    }
  }
  const rejections = render(KNOWLEDGE_ROUTES.find((route) => route.id === "rejections"));
  for (const item of [...data.rejectionCodes, ...data.rejectionStatuses])
    assert.ok(rejections.includes(escapeHtml(item.description)));
  assert.ok(rejections.includes("<h2>Коды причин отказов</h2>"));
});

test("Hub links all topics and the sitemap contains every canonical route exactly once", () => {
  const hub = render(KNOWLEDGE_HUB);
  assert.equal(count(hub, /class="knowledge-topic-card"/g), data.topics.length);
  const sitemap = renderSitemap();
  assert.equal(count(sitemap, /<url>/g), SEO_ROUTES.length);
  assert.ok(!sitemap.includes("lastmod"));
  for (const route of SEO_ROUTES)
    assert.equal(sitemap.split(`<loc>${SITE_ORIGIN}${route.path}</loc>`).length - 1, 1);
  for (const topic of data.topics)
    assert.ok(hub.includes(`href="${knowledgePath(topic.id)}"`));
});

test("Article text is escaped and unknown page data fails the build", () => {
  const topic = { ...data.topics[0], title: '<script>alert("test")</script>', paragraphs: ['A < B & "C" /check'] };
  const article = renderKnowledgeArticle(data, topic, { headingLevel: 1, standalone: true });
  assert.ok(!article.includes("<script>"));
  assert.ok(article.includes("A &lt; B &amp; &quot;C&quot; <code>/check</code>"));
  assert.throws(() => renderKnowledgePage({ data, route: { id: "missing" }, theme, toggle }), /Unknown knowledge page/);
});
