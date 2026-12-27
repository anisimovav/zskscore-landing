import { escapeHtml } from "./render-content.js";

export const reportSections = [
  ["company", "О компании", "Реквизиты и факторы для проверки"],
  ["status", "Статус ЗСК", "Цвет, типологии и ключевые даты"],
  ["history", "История риска", "Изменения и периоды по месяцам"],
  ["rejections", "Отказы", "Причины и устранение оснований"],
  ["reading", "Как читать результат", "На что обратить внимание"],
];

export function renderReportChooser(examples, defaultIndex) {
  const colors = { red: "Красный", yellow: "Жёлтый", green: "Зелёный", orange: "Оранжевый" };
  return `<div class="report-choices js-only" role="group" aria-label="Выбрать пример отчёта" data-nosnippet>${[defaultIndex, ...examples.map((_, i) => i).filter((i) => i !== defaultIndex).reverse()].map((i) => {
    const example = examples[i];
    return `<button type="button" data-report-example="${i}" aria-pressed="${i === defaultIndex}"><span class="report-choice-status"><i class="small-dot ${example.color}" aria-hidden="true"></i>${colors[example.color]} статус</span><strong>${escapeHtml(example.name)}</strong><svg aria-hidden="true"><use href="#check"/></svg></button>`;
  }).join("")}</div>`;
}

export function renderReportOutline(defaultIndex) {
  return `<nav aria-label="Содержание примера отчёта">${reportSections.map(([id, title, caption], i) => `<a href="#example-${defaultIndex}-${id}" data-report-section="${id}"${i === 0 ? ' aria-current="location"' : ""}><span class="report-outline-number" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><span><strong>${title}</strong><small>${caption}</small></span></a>`).join("")}</nav>`;
}
