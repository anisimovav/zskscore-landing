export const SITE_ORIGIN = "https://zskscore.ru";

export const KNOWLEDGE_HUB = {
  id: "knowledge",
  path: "/knowledge/",
  title: "База знаний: проверка ИНН и статусы ЗСК — ZSK Risk",
  description:
    "Инструкции ZSK Risk: проверка ИНН, цвета и статусы ЗСК, даты и история, коды типологий, отказы, мониторинг компаний, оплата и источники данных.",
};

// These routes map to topic IDs in data/knowledge.json. Article facts stay there.
export const KNOWLEDGE_ROUTES = [
  {
    id: "check",
    path: "/knowledge/check/",
    title: "Как проверить организацию или ИП по ИНН — ZSK Risk",
    description:
      "Как отправить ИНН организации или ИП в @zskscorebot и прочитать карточку: сведения о компании, статус ЗСК, история рисков и отказы по доступным данным.",
    relatedIds: ["colors", "payments", "sources"],
  },
  {
    id: "colors",
    path: "/knowledge/colors/",
    title: "Цвета и статусы ЗСК: как читать результат — ZSK Risk",
    description:
      "Что такое ЗСК — «Знай своего клиента». Уровни риска платформы Банка России, цвета в отчёте ZSK Risk, свежесть типологий и правила чтения статусов.",
    relatedIds: ["dates", "typologies", "rejections"],
  },
  {
    id: "dates",
    path: "/knowledge/dates/",
    title: "Даты реестра ЗСК и история риска организации — ZSK Risk",
    description:
      "Как читать дату реестра, начало текущего статуса ЗСК, историю риска по месяцам и возвраты в зелёный статус. Объяснения полей отчёта ZSK Risk.",
    relatedIds: ["colors", "typologies", "monitor"],
  },
  {
    id: "typologies",
    path: "/knowledge/typologies/",
    title: "Типологии ЗСК: коды риска и расшифровки — ZSK Risk",
    description:
      "Справочник типологий ЗСК: коды риска, группы и расшифровки из инструкции @zskscorebot. Как соотносятся типологии, цвет статуса и история организации.",
    relatedIds: ["colors", "dates", "rejections"],
  },
  {
    id: "rejections",
    path: "/knowledge/rejections/",
    title: "Отказы: коды причин и устранение оснований — ZSK Risk",
    description:
      "Причины отказов и служебные типы записей в отчёте ZSK Risk. Коды оснований, подтверждённое устранение и ограничения доступных сведений.",
    relatedIds: ["colors", "dates", "sources"],
  },
  {
    id: "monitor",
    path: "/knowledge/monitor/",
    title: "Мониторинг компаний по ИНН в Telegram — ZSK Risk",
    description:
      "Как подписаться на мониторинг ИНН в @zskscorebot, какие уведомления приходят, когда расходуется пакет проверок и как управлять подписками.",
    relatedIds: ["check", "dates", "payments"],
  },
  {
    id: "payments",
    path: "/knowledge/payments/",
    title: "Оплата и лимиты проверок по ИНН — ZSK Risk",
    description:
      "Как работают баланс, абонемент, разовая проверка ИНН и дневной лимит ZSK Risk. Порядок списания проверок, история операций и условия использования.",
    relatedIds: ["check", "monitor", "sources"],
  },
  {
    id: "sources",
    path: "/knowledge/sources/",
    title: "Источники данных ЗСК и поддержка сервиса — ZSK Risk",
    description:
      "Откуда берутся сведения в ZSK Risk, как проверить актуальность реестров и учитывать ограничения данных. Инструкция и связь с поддержкой @zskscorebot.",
    relatedIds: ["check", "dates", "rejections"],
  },
];

export const SEO_ROUTES = /* @__PURE__ */ (() => [
  { id: "home", ...MAIN_SEO },
  { id: "offer", ...OFFER_SEO },
  KNOWLEDGE_HUB,
  ...KNOWLEDGE_ROUTES,
])();

export function knowledgePath(id) {
  const route = KNOWLEDGE_ROUTES.find((entry) => entry.id === id);
  if (!route) throw new Error(`Unknown knowledge topic: ${id}`);
  return route.path;
}

export function renderSitemap() {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${SEO_ROUTES.map((route) => `  <url><loc>${SITE_ORIGIN}${route.path}</loc></url>`).join("\n")}\n</urlset>\n`;
}
import { MAIN_SEO, OFFER_SEO } from "./seo-head.js";

