const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

const origin = "https://zskscore.ru";
export const MAIN_SEO = {
  path: "/",
  title: "Проверка контрагентов по ИНН в Telegram — ZSK Risk",
  description: "Проверяйте организации и ИП по ИНН в Telegram: статусы ЗСК, историю рисков, типологии и сведения об отказах. Примеры отчётов, мониторинг, тарифы и инструкции ZSK Risk.",
};
export const OFFER_SEO = {
  path: "/offer/",
  title: "Публичная оферта — ZSK Risk",
  description: "Полный текст публичной оферты @zskscorebot: услуги, тарифы, порядок оплаты, возвраты и контактная информация. Редакция от 28.05.2026. Доступна версия PDF.",
};

export function renderSeoHead({ title, description, path, breadcrumbs = [] }) {
  const url = new URL(path, origin).href;
  const image = origin + "/social-preview.png";
  const graph = [
    { "@type": "WebSite", "@id": origin + "/#website", url: origin + "/", name: "ZSK Risk", alternateName: "ZSK Score Bot", inLanguage: "ru" },
    { "@type": "WebPage", "@id": url + "#webpage", url, name: title, description, inLanguage: "ru", isPartOf: { "@id": origin + "/#website" }, ...(breadcrumbs.length ? { breadcrumb: { "@id": url + "#breadcrumbs" } } : {}) },
  ];
  if (breadcrumbs.length) graph.push({
    "@type": "BreadcrumbList", "@id": url + "#breadcrumbs",
    itemListElement: breadcrumbs.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: new URL(item.path, origin).href })),
  });
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c");
  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    ${path === "/" ? '<meta name="yandex-verification" content="634dd81df8a97536" />\n    <meta name="google-site-verification" content="nM0hUmVjxqCR_FbjO0wBLSrMo_F5_-Kt_jmYq3cG0pU" />' : ""}
    <link rel="canonical" href="${escapeHtml(url)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ru_RU" />
    <meta property="og:site_name" content="ZSK Risk" />
    <meta property="og:url" content="${escapeHtml(url)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="ZSK Risk: проверка контрагентов по ИНН в Telegram" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="ZSK Risk: проверка контрагентов по ИНН в Telegram" />
    <link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
    <script type="application/ld+json">${json}</script>`;
}
