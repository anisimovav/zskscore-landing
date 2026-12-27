import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderReports, reportExamples, defaultReportExampleIndex } from "./src/render-reports.js";
import { renderReportChooser, renderReportOutline } from "./src/render-report-controls.js";
import { renderPricing, renderKnowledge } from "./src/render-content.js";
import {
  renderOffer,
  renderOfferContents,
  renderOfferMetadata,
} from "./src/render-offer.js";
import { escapeHtml } from "./src/render-content.js";
import { MAIN_SEO, OFFER_SEO, renderSeoHead } from "./src/seo-head.js";
import { KNOWLEDGE_PAGES, renderKnowledgePage } from "./src/knowledge-pages.js";
import { renderSitemap } from "./src/seo-routes.js";

const knowledgeEntry = fileURLToPath(
  new URL("./src/knowledge-page.js", import.meta.url),
);
const readSource = (name) =>
  readFileSync(new URL(name, import.meta.url), "utf8");

function renderPage(route, assets = {}) {
  return renderKnowledgePage({
    data: JSON.parse(readSource("./src/data/knowledge.json")),
    theme: readSource("./src/theme.js"),
    toggle: readSource("./src/theme-toggle.html"),
    route,
    ...assets,
  });
}

function knowledgePagesPlugin() {
  return {
    name: "zsk-knowledge-pages",
    enforce: "post",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!["GET", "HEAD"].includes(request.method)) return next();
        const url = new URL(request.url, "http://localhost");
        if (url.pathname === "/sitemap.xml") {
          response.setHeader("Content-Type", "application/xml; charset=utf-8");
          response.end(request.method === "HEAD" ? undefined : renderSitemap());
          return;
        }
        const route = KNOWLEDGE_PAGES.find((entry) =>
          [entry.path, entry.path.slice(0, -1), `${entry.path}index.html`].includes(url.pathname),
        );
        if (!route) return next();
        if (url.pathname !== route.path) {
          response.writeHead(301, { Location: route.path + url.search });
          response.end();
          return;
        }
        try {
          const html = await server.transformIndexHtml(
            url.pathname,
            renderPage(route, {
              stylesheets: ["/src/style.css", "/src/knowledge-page.css"],
            }),
          );
          response.setHeader("Content-Type", "text/html; charset=utf-8");
          response.end(request.method === "HEAD" ? undefined : html);
        } catch (error) {
          next(error);
        }
      });
    },
    generateBundle(_options, bundle) {
      const entry = Object.values(bundle).find(
        (output) => output.type === "chunk" && output.isEntry && output.facadeModuleId === knowledgeEntry,
      );
      if (!entry) throw new Error("Knowledge page client entry is missing");
      const styles = new Set();
      const scripts = new Set();
      function collectAssets(chunk) {
        for (const dependency of chunk.imports) {
          if (scripts.has(dependency)) continue;
          const imported = bundle[dependency];
          if (imported?.type !== "chunk") continue;
          scripts.add(dependency);
          collectAssets(imported);
        }
        for (const css of chunk.viteMetadata?.importedCss || []) styles.add(css);
      }
      collectAssets(entry);
      if (!styles.size) throw new Error("Knowledge page styles are missing");
      // Vite may list the entry CSS before shared styles after extraction.
      // Shared layout comes first; page-specific rules are the final layer.
      const stylesheets = [...styles].sort((a, b) =>
        Number(/\/knowledge-[^/]+\.css$/.test(a)) - Number(/\/knowledge-[^/]+\.css$/.test(b)),
      ).map((name) => `/${name}`);
      for (const route of KNOWLEDGE_PAGES) {
        this.emitFile({
          type: "asset",
          fileName: `${route.path.slice(1)}index.html`,
          source: renderPage(route, {
            scriptSrc: `/${entry.fileName}`,
            stylesheets,
            modulePreloads: [...scripts].map((name) => `/${name}`),
          }),
        });
      }
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: renderSitemap() });
    },
  };
}

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        offer: fileURLToPath(new URL("./offer/index.html", import.meta.url)),
        knowledge: knowledgeEntry,
      },
    },
  },
  plugins: [
    knowledgePagesPlugin(),
    {
      name: "zsk-static-content",
      transformIndexHtml(html) {
        const theme = readFileSync(
          new URL("./src/theme.js", import.meta.url),
          "utf8",
        );
        const toggle = readFileSync(
          new URL("./src/theme-toggle.html", import.meta.url),
          "utf8",
        );
        html = html
          .replace(
            "<!--THEME_BOOT-->",
            () => `<script>
${theme}</script>`,
          )
          .replace("<!--THEME_TOGGLE-->", toggle);
        if (html.includes("<!--OFFER_TEXT-->")) {
          const offer = JSON.parse(
            readFileSync(
              new URL("./src/data/offer.json", import.meta.url),
              "utf8",
            ),
          );
          return html
            .replace("<!--SEO_HEAD-->", renderSeoHead({
              ...OFFER_SEO,
              breadcrumbs: [{ name: "Главная", path: "/" }, { name: "Публичная оферта", path: "/offer/" }],
            }))
            .replace("<!--OFFER_TEXT-->", renderOffer(offer))
            .replaceAll("<!--OFFER_CONTENTS-->", renderOfferContents(offer))
            .replace("<!--OFFER_METADATA-->", renderOfferMetadata(offer))
            .replace("{{offerSubtitle}}", escapeHtml(offer.subtitle));
        }
        const knowledge = JSON.parse(
          readFileSync(
            new URL("./src/data/knowledge.json", import.meta.url),
            "utf8",
          ),
        );
        const pricing = JSON.parse(
          readFileSync(
            new URL("./src/data/pricing.json", import.meta.url),
            "utf8",
          ),
        );
        return html
          .replace("<!--SEO_HEAD-->", renderSeoHead(MAIN_SEO))
          .replace("<!--REPORT_CHOOSER-->", renderReportChooser(reportExamples, defaultReportExampleIndex))
          .replace("<!--REPORT_OUTLINE-->", renderReportOutline(defaultReportExampleIndex))
          .replace("<!--REPORTS-->", renderReports(knowledge))
          .replace("<!--PRICING-->", renderPricing(pricing))
          .replace("<!--KNOWLEDGE-->", renderKnowledge(knowledge))
          .replaceAll(
            "{{riskCount}}",
            String(
              knowledge.riskGroups.reduce(
                (total, group) => total + group.codes.length,
                0,
              ),
            ),
          )
          .replaceAll(
            "{{lookupPrice}}",
            new Intl.NumberFormat("ru-RU").format(pricing.lookupPrice),
          )
          .replaceAll(
            "{{membershipPrice}}",
            new Intl.NumberFormat("ru-RU").format(pricing.membershipPrice),
          )
          .replaceAll("{{membershipChecks}}", String(pricing.membershipChecks))
          .replaceAll(
            "{{checksAfterOne}}",
            String(pricing.membershipChecks - 1),
          );
      },
      handleHotUpdate({ file, server }) {
        if (
          file.includes("/src/data/") ||
          file.endsWith("/src/theme.js") ||
          file.endsWith("/src/theme-toggle.html") ||
          file.endsWith("/src/render-reports.js") ||
          file.endsWith("/src/render-report-controls.js") ||
          file.endsWith("/src/render-content.js") ||
          file.endsWith("/src/knowledge-pages.js") ||
          file.endsWith("/src/knowledge-context.js") ||
          file.endsWith("/src/seo-routes.js") ||
          file.endsWith("/src/seo-head.js") ||
          file.endsWith("/src/render-offer.js")
        )
          server.ws.send({ type: "full-reload" });
      },
    },
  ],
});
