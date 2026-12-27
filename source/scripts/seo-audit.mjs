#!/usr/bin/env node
/**
 * Crawl the built static site, without a browser or external requests.
 * Usage: node scripts/seo-audit.mjs [dist-directory] [--json]
 * HTML and XML parsing use Python 3's standard library; no npm parser is added.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_ORIGIN, SEO_ROUTES } from "../src/seo-routes.js";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const dist = path.resolve(root, args.find((arg) => !arg.startsWith("--")) || "dist");
const origin = SITE_ORIGIN;
const errors = [];
const warnings = [];
const checks = { pages: 0, links: 0, localResources: 0, externalDestinations: 0 };
const fail = (page, message) => errors.push(`${page}: ${message}`);
const warn = (page, message) => warnings.push(`${page}: ${message}`);

async function walk(directory) {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await walk(filename));
    else if (entry.isFile()) found.push(filename);
  }
  return found;
}

const parser = String.raw`
import json, sys, xml.etree.ElementTree as ET
from html.parser import HTMLParser

class AuditParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags, self.titles, self.headings, self.jsonld = [], [], [], []
        self.capture = None
        self.buffer = []
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        self.tags.append({"tag": tag, "attrs": values, "line": self.getpos()[0]})
        if tag in ("title", "h1") or (tag == "script" and values.get("type", "").lower() == "application/ld+json"):
            self.capture = tag
            self.buffer = []
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)
    def handle_data(self, data):
        if self.capture:
            self.buffer.append(data)
    def handle_endtag(self, tag):
        if self.capture == tag:
            value = "".join(self.buffer).strip()
            target = self.titles if tag == "title" else self.headings if tag == "h1" else self.jsonld
            target.append(value)
            self.capture = None
            self.buffer = []

payload = json.load(sys.stdin)
pages = []
for source in payload["pages"]:
    p = AuditParser()
    p.feed(source["html"])
    pages.append({"file": source["file"], "tags": p.tags, "titles": p.titles, "headings": p.headings, "jsonld": p.jsonld})
sitemap = []
if payload.get("sitemap"):
    tree = ET.fromstring(payload["sitemap"])
    for node in tree:
        fields = {child.tag.split("}")[-1]: child.text for child in node}
        sitemap.append(fields)
print(json.dumps({"pages": pages, "sitemap": sitemap}, ensure_ascii=False))
`;

async function main() {
  const files = await walk(dist);
  const fileSet = new Set(files.map((file) => path.relative(dist, file).split(path.sep).join("/")));
  const sources = await Promise.all(files.filter((file) => file.endsWith(".html")).map(async (file) => ({
    file: path.relative(dist, file).split(path.sep).join("/"),
    html: await readFile(file, "utf8"),
  })));
  const sitemapSource = fileSet.has("sitemap.xml") ? await readFile(path.join(dist, "sitemap.xml"), "utf8") : "";
  const parsed = spawnSync("python3", ["-c", parser], {
    input: JSON.stringify({ pages: sources, sitemap: sitemapSource }),
    encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
  });
  if (parsed.error) throw new Error(`Python 3 HTML parser could not start: ${parsed.error.message}`);
  if (parsed.status !== 0) throw new Error(`HTML/XML parsing failed: ${parsed.stderr.trim()}`);
  const { pages, sitemap } = JSON.parse(parsed.stdout);
  const sourceByFile = new Map(sources.map((source) => [source.file, source.html]));
  const pageByFile = new Map(pages.map((page) => [page.file, page]));
  const canonicalSet = new Set();
  const uniqueFields = { title: new Map(), description: new Map(), h1: new Map() };
  const externalDestinations = new Set();
  const routes = new Map();

  const pageUrl = (file) => origin + "/" + file.replace(/(^|\/)index\.html$/, "$1");
  const values = (page, tag, attr, value) => page.tags.filter((entry) => entry.tag === tag && (!attr || entry.attrs[attr]?.toLowerCase() === value)).map((entry) => entry.attrs);
  const meta = (page, name) => values(page, "meta", "name", name).map((attrs) => attrs.content || "");
  const property = (page, name) => values(page, "meta", "property", name).map((attrs) => attrs.content || "");
  const one = (page, values, label) => {
    if (values.length !== 1 || !values[0].trim()) fail(page.file, `expected exactly one nonempty ${label}; found ${values.length}`);
    return values[0]?.trim() || "";
  };
  const unique = (page, field, value) => {
    const normalized = value.replace(/\s+/g, " ").trim().toLocaleLowerCase("ru");
    if (uniqueFields[field].has(normalized)) fail(page.file, `duplicate ${field} also used by ${uniqueFields[field].get(normalized)}`);
    else uniqueFields[field].set(normalized, page.file);
  };
  const localFile = (pathname) => {
    let relative;
    try { relative = decodeURIComponent(pathname).replace(/^\/+/, ""); }
    catch { return undefined; }
    if (fileSet.has(relative)) return relative;
    if (fileSet.has(relative.replace(/\/?$/, "/") + "index.html")) return relative.replace(/\/?$/, "/") + "index.html";
    if (!relative && fileSet.has("index.html")) return "index.html";
    return undefined;
  };

  for (const page of pages) {
    page.ids = new Set();
    for (const entry of page.tags) {
      const id = entry.attrs.id;
      if (id) {
        if (page.ids.has(id)) fail(page.file, `duplicate id="${id}" at line ${entry.line}`);
        page.ids.add(id);
      }
    }
    page.noindex = meta(page, "robots").some((value) => /(?:^|[,\s])noindex(?:$|[,\s])/i.test(value));
    if (page.noindex && /(^|\/)404(?:\/index)?\.html$/.test(page.file)) continue;
    if (page.noindex) fail(page.file, "public content page has noindex");
    checks.pages++;
    const canonical = one(page, values(page, "link", "rel", "canonical").map((attrs) => attrs.href || ""), "canonical");
    page.canonical = canonical;
    const expectedUrl = pageUrl(page.file);
    if (canonical !== expectedUrl) fail(page.file, `canonical must be ${expectedUrl}; found ${canonical || "none"}`);
    if (canonicalSet.has(canonical)) fail(page.file, `duplicate canonical ${canonical}`);
    canonicalSet.add(canonical);
    routes.set(expectedUrl, page);
    const title = one(page, page.titles, "title");
    const h1 = one(page, page.headings, "H1");
    const description = one(page, meta(page, "description"), "description");
    unique(page, "title", title); unique(page, "h1", h1); unique(page, "description", description);
    if (title.length > 75) warn(page.file, `title is ${title.length} characters; review truncation manually`);
    if (description.length > 220) warn(page.file, `description is ${description.length} characters; review snippet manually`);
    if (one(page, values(page, "html").map((attrs) => attrs.lang || ""), "document language") !== "ru") fail(page.file, "document language must be ru");
    const viewport = one(page, meta(page, "viewport"), "viewport");
    if (!/width\s*=\s*device-width/.test(viewport) || /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(?:[,\s]|$)/i.test(viewport)) fail(page.file, "viewport must adapt to device width without disabling zoom");
    if (one(page, property(page, "og:url"), "og:url") !== canonical) fail(page.file, "og:url differs from canonical");
    for (const name of ["og:title", "og:description", "og:image", "og:image:alt"]) one(page, property(page, name), name);
    one(page, meta(page, "twitter:card"), "twitter:card");
    if (sourceByFile.get(page.file).match(/\{\{[^}]+\}\}|<!--(?:[A-Z][A-Z_]{3,})-->/)) fail(page.file, "unreplaced build placeholder");
    if (!page.jsonld.length) fail(page.file, "no JSON-LD document");
    page.structuredData = [];
    for (const source of page.jsonld) {
      try { page.structuredData.push(JSON.parse(source)); }
      catch (error) { fail(page.file, `invalid JSON-LD: ${error.message}`); }
    }
    page.schemaTypes = new Set();
    for (const entry of values(page, "img")) {
      if (!("alt" in entry)) fail(page.file, `image lacks alt attribute: ${entry.src}`);
      if (!(Number(entry.width) > 0) || !(Number(entry.height) > 0)) fail(page.file, `image lacks positive width/height: ${entry.src}`);
    }
  }

  function inspectUrl(raw, page, label, checkFragment = true) {
    if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return;
    let url;
    try { url = new URL(raw, page.canonical || pageUrl(page.file)); }
    catch { fail(page.file, `${label} is not a valid URL: ${raw}`); return; }
    if (["mailto:", "tel:"].includes(url.protocol)) return;
    if (!["https:", "http:"].includes(url.protocol)) { fail(page.file, `${label} uses unexpected scheme: ${raw}`); return; }
    if (url.username || url.password) fail(page.file, `${label} includes credentials`);
    if (url.origin !== origin) { externalDestinations.add(url.href); return; }
    const file = localFile(url.pathname);
    if (!file) { fail(page.file, `${label} points to missing local file: ${raw}`); return; }
    if (checkFragment && url.hash) {
      let id;
      try { id = decodeURIComponent(url.hash.slice(1)); }
      catch { fail(page.file, `${label} has malformed fragment: ${raw}`); return; }
      const target = pageByFile.get(file);
      if (target && id && !target.ids.has(id)) fail(page.file, `${label} points to missing fragment #${id} in ${file}`);
    }
    if (label === "link" && /\/index\.html$/.test(url.pathname)) fail(page.file, `internal link uses index.html duplicate: ${raw}`);
  }

  function inspectStructuredData(value, page) {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) { value.forEach((item) => inspectStructuredData(item, page)); return; }
    const types = [value["@type"]].flat();
    types.filter(Boolean).forEach((type) => page.schemaTypes.add(type));
    if (types.some((type) => ["Review", "AggregateRating"].includes(type)) || value.aggregateRating || value.review) fail(page.file, "rating/review markup requires real published evidence and must not be fabricated");
    if (types.includes("FAQPage")) warn(page.file, "FAQ markup does not promise a Google FAQ rich result; verify its purpose");
    if (types.includes("Person") && value.name) warn(page.file, "verify the named person and authorship against visible published facts");
    if (types.some((type) => ["WebPage", "CollectionPage", "Article", "TechArticle"].includes(type)) && value.url && value.url !== page.canonical) fail(page.file, "structured page URL differs from canonical");
    if (types.includes("BreadcrumbList")) {
      if (!Array.isArray(value.itemListElement) || value.itemListElement.length < 2) fail(page.file, "breadcrumbs need at least home and current section");
      else value.itemListElement.forEach((item, index) => {
        if (item.position !== index + 1 || !item.name) fail(page.file, "breadcrumb names/positions are invalid");
        if (typeof item.item === "string") inspectUrl(item.item, page, "breadcrumb");
        else if (item.item?.["@id"]) inspectUrl(item.item["@id"], page, "breadcrumb");
        const itemUrl = typeof item.item === "string" ? item.item : item.item?.["@id"];
        if (index === value.itemListElement.length - 1 && itemUrl && itemUrl !== page.canonical) fail(page.file, "last breadcrumb URL differs from canonical");
      });
    }
    for (const key of ["datePublished", "dateModified"]) if (value[key] && (!Number.isFinite(Date.parse(value[key])) || Date.parse(value[key]) > Date.now() + 86400000)) fail(page.file, `invalid or future ${key}`);
    Object.values(value).forEach((item) => inspectStructuredData(item, page));
  }

  for (const page of pages) {
    for (const entry of page.tags) {
      const attrs = entry.attrs;
      if (entry.tag === "a" || entry.tag === "use") {
        const href = attrs.href || attrs["xlink:href"];
        if (href) { checks.links++; inspectUrl(href, page, "link"); }
      }
      for (const attr of ["src", "poster"]) if (attrs[attr]) { checks.localResources++; inspectUrl(attrs[attr], page, `${entry.tag}[${attr}]`, false); }
      if (entry.tag === "link" && attrs.href && !["canonical", "alternate", "preconnect", "dns-prefetch"].includes(attrs.rel)) {
        checks.localResources++; inspectUrl(attrs.href, page, `link[rel=${attrs.rel}]`, false);
      }
      if (entry.tag === "meta" && (attrs.property === "og:image" || attrs.name === "twitter:image") && attrs.content) {
        checks.localResources++; inspectUrl(attrs.content, page, "social preview image", false);
      }
      if (attrs.srcset) for (const candidate of attrs.srcset.split(",")) inspectUrl(candidate.trim().split(/\s+/)[0], page, "srcset", false);
      for (const attr of ["aria-labelledby", "aria-describedby", "aria-controls", "for"]) if (attrs[attr]) {
        for (const id of attrs[attr].split(/\s+/)) if (!page.ids.has(id)) fail(page.file, `${attr} references missing id ${id}`);
      }
    }
    page.structuredData?.forEach((value) => inspectStructuredData(value, page));
    if (!page.noindex && !["WebPage", "CollectionPage", "Article", "TechArticle"].some((type) => page.schemaTypes.has(type))) fail(page.file, "JSON-LD does not describe the current content page");
  }

  for (const file of files.filter((filename) => filename.endsWith(".css"))) {
    const relative = path.relative(dist, file).split(path.sep).join("/");
    const css = await readFile(file, "utf8");
    const stylesheet = { file: relative, canonical: `${origin}/${relative}` };
    for (const match of css.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) {
      if (match[1].startsWith("#")) continue;
      checks.localResources++;
      inspectUrl(match[1], stylesheet, "CSS url()", false);
    }
  }

  const sitemapUrls = sitemap.map((entry) => entry.loc);
  const expectedCanonicals = SEO_ROUTES.map((route) => new URL(route.path, origin).href);
  if (!expectedCanonicals.length || new Set(expectedCanonicals).size !== expectedCanonicals.length) fail("seo-routes.js", "route registry is empty or contains duplicate paths");
  for (const url of expectedCanonicals) if (!canonicalSet.has(url)) fail("dist", `registered route was not built with its canonical: ${url}`);
  for (const url of canonicalSet) if (!expectedCanonicals.includes(url)) fail("dist", `indexable page is absent from route registry: ${url}`);
  if (!sitemapSource) fail("sitemap.xml", "missing sitemap");
  if (new Set(sitemapUrls).size !== sitemapUrls.length) fail("sitemap.xml", "duplicate URL entries");
  for (const url of canonicalSet) if (!sitemapUrls.includes(url)) fail("sitemap.xml", `missing canonical ${url}`);
  for (const entry of sitemap) {
    if (!canonicalSet.has(entry.loc)) fail("sitemap.xml", `entry is not a built canonical HTML page: ${entry.loc}`);
    if (entry.lastmod && (!Number.isFinite(Date.parse(entry.lastmod)) || Date.parse(entry.lastmod) > Date.now() + 86400000)) fail("sitemap.xml", `invalid or future lastmod for ${entry.loc}`);
  }
  if (!fileSet.has("robots.txt")) fail("robots.txt", "missing file");
  else {
    const robots = await readFile(path.join(dist, "robots.txt"), "utf8");
    const sitemapLines = [...robots.matchAll(/^Sitemap:[ \t]*(\S+)/gim)].map((match) => match[1]);
    if (!sitemapLines.includes(`${origin}/sitemap.xml`)) fail("robots.txt", "does not advertise canonical sitemap");
    const disallows = [...robots.matchAll(/^Disallow:[ \t]*(\S*)/gim)].map((match) => match[1]).filter(Boolean);
    for (const value of disallows) {
      const pattern = new RegExp("^" + value.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replaceAll("*", ".*"));
      for (const url of canonicalSet) if (pattern.test(new URL(url).pathname)) fail("robots.txt", `Disallow ${value} blocks public canonical ${url}`);
    }
    if (/^Disallow:.*(?:theme|\.css|\.js|assets)/im.test(robots)) fail("robots.txt", "blocks theme variants or rendering resources; use canonical/Clean-param instead");
  }

  for (const [url, page] of routes) {
    if (page.file.startsWith("knowledge/") && !page.structuredData.some((data) => JSON.stringify(data).includes('"BreadcrumbList"'))) fail(page.file, "knowledge page needs breadcrumb structured data");
    if (url.includes("?")) fail(page.file, "canonical must not include query parameters");
  }
  checks.externalDestinations = externalDestinations.size;
  const htmlBytes = (await Promise.all(sources.map(async ({ file }) => (await stat(path.join(dist, file))).size))).reduce((sum, size) => sum + size, 0);
  const report = { ok: !errors.length, dist, checks, htmlBytes, canonicalUrls: [...canonicalSet].sort(), errors, warnings, limitations: [
    "Static build audit only; does not execute JavaScript, emulate devices, check live HTTP status/headers or fetch external destinations.",
    "Content accuracy, real authorship, update dates and legal/pricing facts still require source review; syntax checks do not prove truth.",
  ] };
  if (args.includes("--json")) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`${report.ok ? "PASS" : "FAIL"}: ${checks.pages} indexable HTML pages, ${checks.links} links, ${checks.localResources} resource references, ${checks.externalDestinations} external destinations (syntax only).`);
    for (const error of errors) console.error(`ERROR ${error}`);
    for (const warning of warnings) console.warn(`WARN ${warning}`);
    console.log(`Canonical sitemap: ${sitemapUrls.length} entries. HTML total: ${htmlBytes.toLocaleString("en-US")} bytes.`);
  }
  process.exitCode = errors.length ? 1 : 0;
}

main().catch((error) => { console.error(`SEO audit failed: ${error.message}`); process.exitCode = 1; });
