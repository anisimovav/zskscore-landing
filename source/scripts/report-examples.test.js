import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  defaultReportExampleIndex,
  reportExamples,
  renderReports,
} from "../src/render-reports.js";

const knowledge = JSON.parse(
  readFileSync(new URL("../src/data/knowledge.json", import.meta.url), "utf8"),
);
const html = renderReports(knowledge);
const articles = [...html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)];
const cards = articles.map(
  ([, , card]) => card,
);
const sectionKeys = ["company", "status", "history", "rejections", "reading"];
const sectionsFor = (card) => Object.fromEntries(
  [...card.matchAll(/<section\b[^>]*\bdata-section="([^"]+)"[^>]*>(.*?)<\/section>/gis)].map(
    ([, key, body]) => [key, body],
  ),
);
const scenarios = [
  { color: "green", codes: ["08"], firstRisk: "01.01.2026", currentStatus: "01.05.2026", months: ["yellow", "yellow", "orange", "orange", ...Array(7).fill("green")] },
  { color: "yellow", codes: ["07"], firstRisk: "01.10.2026", currentStatus: "01.10.2026", months: [...Array(9).fill("green"), "yellow", "yellow"] },
  { color: "red", codes: ["03", "07"], firstRisk: "01.09.2026", currentStatus: "01.11.2026", months: [...Array(8).fill("green"), "orange", "orange", "red"] },
];
const text = (markup) =>
  markup
    .replace(/<[^>]+>|&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const link = (id) => new RegExp(`href\\s*=\\s*["']#${id}["']`);

test("Три разные организации без повторяющихся идентификаторов", () => {
  assert.equal(cards.length, scenarios.length);
  const names = cards.map((card) =>
    text(card.match(/<h3\b[^>]*>(.*?)<\/h3>/is)?.[1] ?? ""),
  );
  assert.ok(names.every(Boolean));
  assert.equal(new Set(names).size, cards.length);
  const ids = [...html.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map(
    ([, id]) => id,
  );
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(reportExamples.map(({ id }) => id), ["meridian", "amber", "north"]);
  reportExamples.forEach((example, index) => {
    assert.match(articles[index][1], new RegExp(`data-example="${example.id}"`));
    assert.match(articles[index][1], new RegExp(`aria-labelledby="company-${index}"`));
  });
});

test("Красный пример открыт целиком: пять разделов без вкладок и скрытого содержимого", () => {
  assert.equal(defaultReportExampleIndex, 2);
  assert.equal(reportExamples[defaultReportExampleIndex].color, "red");
  assert.deepEqual(articles.map(([, attrs]) => /\bhidden\b/.test(attrs)), [true, true, false]);
  assert.doesNotMatch(html, /role="tabpanel"|data-panel=|data-open-report=|<button\b/);
  cards.forEach((card, index) => {
    assert.deepEqual(Object.keys(sectionsFor(card)), sectionKeys);
    assert.doesNotMatch(card, /\shidden(?:\s|>|=)/);
    assert.doesNotMatch(card, /class="(?:report-section|document-heading)\b/);
    sectionKeys.forEach((key) => {
      const sectionTag = card.match(new RegExp(`<section\\b[^>]*id="example-${index}-${key}"[^>]*>`))?.[0] ?? "";
      assert.match(sectionTag, new RegExp(`aria-labelledby="example-${index}-${key}-title"`));
      assert.match(sectionTag, /tabindex="-1"/);
      assert.match(card, new RegExp(`<h4 id="example-${index}-${key}-title">`));
    });
    for (const [, target] of card.matchAll(/href="#(example-[^"]+)"/g)) {
      assert.match(card, new RegExp(`id="${target}"`));
      assert.ok(target.startsWith(`example-${index}-`), "Ссылка ведёт в тот же пример");
    }
  });
});

scenarios.forEach(({ color, codes, firstRisk, currentStatus, months: expectedMonths }, index) => {
  test(`Пример ${index + 1} — статус, вехи, все месяцы и отказы согласованы`, () => {
    const { status, history, rejections } = sectionsFor(cards[index]);
    const circle = status.match(
      /<span\b[^>]*class\s*=\s*["']([^"']*\bstatus-circle\b[^"']*)["']/i,
    );
    assert.ok(circle?.[1].split(/\s+/).includes(color));
    const months = [
      ...history.matchAll(/<i\b[^>]*class\s*=\s*["']([^"']+)["']/gi),
    ];
    assert.equal(months.length, 11);
    assert.deepEqual(months.map(([, value]) => value), expectedMonths);
    assert.equal(reportExamples[index].color, color);
    const facts = Object.fromEntries(
      [...status.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/gs)].map(
        ([, name, value]) => [text(name), text(value)],
      ),
    );
    assert.equal(facts["Первая дата риска"], firstRisk);
    assert.equal(facts["Дата текущего статуса"], currentStatus);
    assert.match(facts["Дата реестра ЗСК"], /^30\.11\.2026/);

    assert.deepEqual(reportExamples[index].rejections.map(({ code }) => code), codes);
    assert.equal([...rejections.matchAll(/class="rejection-record /g)].length, codes.length);
    codes.forEach((code) => {
      const reason = knowledge.rejectionCodes.find((entry) => entry.code === code);
      assert.ok(text(rejections).includes(reason.description));
      assert.match(rejections, link(`rejection-${code}`));
    });
    reportExamples[index].rejections.forEach(({ decision, resolved }) => {
      assert.ok(text(rejections).includes(decision));
      if (resolved) {
        assert.ok(text(rejections).includes(resolved));
        assert.ok(text(rejections).includes("Основания устранены"));
        assert.ok(new Date(resolved.split(".").reverse().join("-")) >= new Date(decision.split(".").reverse().join("-")));
      }
    });
    if (color === "green") assert.match(history, link("risk-8-01"));
    if (color === "red") assert.match(status, link("risk-8-01"));
    else assert.doesNotMatch(status, /href\s*=\s*["']#risk-\d/);
  });
});

test("Все типологии и причины взяты из каталога, ОКВЭД — из справочника проекта", () => {
  const riskCodes = knowledge.riskGroups.flatMap(({ codes }) => codes);
  const okvedRows = readFileSync(new URL("./fixtures/okved-reference.csv", import.meta.url), "utf8").split(/\r?\n/);
  reportExamples.forEach((example, index) => {
    example.periods.filter(({ risk }) => risk).forEach(({ risk }) => {
      const entry = riskCodes.find(({ code }) => code === risk);
      assert.ok(entry, `Код ${risk} существует в каталоге`);
      assert.ok(text(cards[index]).includes(entry.description));
    });
    assert.ok(okvedRows.includes(`${example.okved},${example.okvedDescription}`));
  });
  assert.throws(() => renderReports({ ...knowledge, rejectionCodes: [] }), /Не найден код учебного отчёта/);
  assert.throws(() => renderReports({ ...knowledge, riskGroups: [] }), /Не найден код учебного отчёта/);
});

test("Реквизиты учебные, даты последовательны, ограничения данных видны в каждом примере", () => {
  cards.forEach((card, index) => {
    const example = reportExamples[index];
    const { company, reading } = sectionsFor(card);
    assert.match(company, /<code>X{10}<\/code>/);
    assert.doesNotMatch(text(card), /\b\d{10}(?:\d{2})?\b/);
    assert.doesNotMatch(text(card), /учебн|вымышл|маска ИНН/i);
    assert.match(text(company), /Статус компании: действующая/);
    assert.match(text(company), /Организация существует более 2 лет/);
    assert.ok(new Date(example.registryDate).getFullYear() - new Date(example.registered).getFullYear() > 2);
    for (const [, value] of card.matchAll(/datetime="([^"]+)"/g)) {
      assert.ok(new Date(value) <= new Date(example.registryDate), "Дата не позже учебного среза");
    }
    assert.match(text(reading), /Состав реального отчёта зависит от доступных сведений/);
    assert.match(text(reading), /не гарантирует отсутствие рисков/);
    assert.match(text(reading), /не обязательно действует сегодня/);
    assert.doesNotMatch(text(card), /PDF|Контур\.Фокус|судебн|финансов|гарантированно надёжн|рисков нет[.!]/i);
  });
});

