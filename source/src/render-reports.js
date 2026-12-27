import { codeId, escapeHtml } from "./render-content.js";

// Only fictional examples. The last period determines the current status.
const examples = [
  {
    id: "meridian",
    name: "ООО «Меридиан»",
    summary: "В реестре ЗСК на выбранную дату записи об организации нет.",
    periods: [
      {
        through: 2,
        color: "yellow",
        label: "Январь — февраль",
        text: "Жёлтый статус без типологий.",
      },
      {
        through: 4,
        color: "orange",
        label: "Март — апрель",
        text: "Жёлтый уровень с типологией",
        risk: "8.01",
      },
      {
        through: 11,
        color: "green",
        label: "Май — ноябрь",
        text: "Запись об организации исчезла из реестра.",
      },
    ],
    rejections: [
      { code: "08", decision: "12.02.2026", resolved: "18.02.2026" },
    ],
    note: "Зелёный не значит «рисков нет»",
    detail:
      "Сейчас записи в реестре нет, но весной у компании был оранжевый статус. В истории также сохранился февральский отказ.",
    caption:
      "18 февраля поступило сообщение об устранении оснований. Сам отказ остался в истории компании.",
  },
  {
    id: "amber",
    name: "ООО «Янтарный берег»",
    summary: "В реестре ЗСК указан жёлтый уровень риска без типологий.",
    periods: [
      {
        through: 9,
        color: "green",
        label: "Январь — сентябрь",
        text: "В доступных срезах реестра записи об организации нет.",
      },
      {
        through: 11,
        color: "yellow",
        label: "Октябрь — ноябрь",
        text: "Появилась запись о жёлтом уровне риска. Типологии не указаны.",
      },
    ],
    rejections: [{ code: "07", decision: "12.10.2026" }],
    note: "Почему компании отказали?",
    detail:
      "В октябре компания не представила обязательные документы. Об этом говорит код отказа 07. Причина жёлтого статуса в реестре не указана.",
    caption:
      "В данных нет связанного сообщения об устранении оснований. По одной этой записи нельзя судить, сохраняются ли они сейчас.",
  },
  {
    id: "north",
    name: "ООО «Северный мыс»",
    summary: "В реестре ЗСК указан красный уровень риска с типологией 8.01.",
    periods: [
      {
        through: 8,
        color: "green",
        label: "Январь — август",
        text: "В доступных срезах реестра записи об организации нет.",
      },
      {
        through: 10,
        color: "orange",
        label: "Сентябрь — октябрь",
        text: "Жёлтый уровень с типологией",
        risk: "8.01",
      },
      {
        through: 11,
        color: "red",
        label: "Ноябрь",
        text: "Уровень риска стал красным. Сохранилась типология",
        risk: "8.01",
      },
    ],
    rejections: [
      { code: "03", decision: "19.11.2026" },
      { code: "07", decision: "14.09.2026", resolved: "18.09.2026" },
    ],
    note: "У компании два разных отказа",
    detail:
      "По сентябрьскому отказу основания устранены. По ноябрьскому такой отметки нет. Цвет ЗСК и отказы учитываются отдельно.",
    caption:
      "Сообщение от 18 сентября относится только к решению от 14 сентября. По ноябрьскому отказу подтверждения об устранении нет.",
  },
];

export const defaultReportExampleIndex = 2;
export const reportExamples = examples.map((example) => ({
  ...example,
  color: example.periods.at(-1).color,
  innMask: "XXXXXXXXXX",
  registered: "2018-04-12",
  registryDate: "2026-11-30",
  year: 2026,
  okved: "46.90",
  okvedDescription: "Торговля оптовая неспециализированная",
}));

const months = [
  "Янв",
  "Фев",
  "Мар",
  "Апр",
  "Май",
  "Июн",
  "Июл",
  "Авг",
  "Сен",
  "Окт",
  "Ноя",
];
const colors = {
  green: "Зелёный",
  yellow: "Жёлтый",
  orange: "Оранжевый",
  red: "Красный",
};

function catalogEntry(entries, code) {
  const item = entries.find((entry) => entry.code === code);
  if (!item) throw new Error(`Не найден код учебного отчёта ${code}`);
  return escapeHtml(item.description);
}

function riskLink(knowledge, code) {
  const title = catalogEntry(
    knowledge.riskGroups.flatMap((group) => group.codes),
    code,
  );
  return `<a href="#risk-${codeId(code)}">${code} — «${title}»</a>`;
}

function displayDate(value) {
  return value.split("-").reverse().join(".");
}

function dateMarkup(value) {
  return `<time datetime="${value}">${displayDate(value)}</time>`;
}

function periodStart(example, index) {
  const month = index ? example.periods[index - 1].through + 1 : 1;
  return `${example.year}-${String(month).padStart(2, "0")}-01`;
}

function companySection(example) {
  return `<dl class="document-facts r-company-facts">
    <div><dt>ИНН организации</dt><dd><code>${example.innMask}</code></dd></div>
    <div><dt>Наименование</dt><dd>${escapeHtml(example.name)}</dd></div>
    <div><dt>Дата создания</dt><dd>${dateMarkup(example.registered)}</dd></div>
    <div><dt>Основной ОКВЭД</dt><dd>${example.okved} · ${example.okvedDescription}</dd></div>
  </dl>
  <div class="r-checks">
    <h5>Факторы благонадёжности</h5>
    <ul><li>Статус компании: действующая</li><li>Организация существует более 2 лет</li></ul>
  </div>`;
}

function statusSection(example, knowledge, index) {
  const current = example.periods.at(-1);
  const firstRiskIndex = example.periods.findIndex((period) => period.color !== "green");
  const records = example.rejections;
  const cleared = records.filter((r) => r.resolved).length;
  const summary =
    records.length === 1
      ? `1 отказ · ${cleared ? "основания устранены" : "нет отметки об устранении"}`
      : `${records.length} отказа · ${records.length - cleared} без отметки об устранении`;
  return `<div class="status-result">
    <span class="status-circle ${current.color}" aria-hidden="true"></span>
    <div><strong class="r-status-title">${colors[current.color]} статус</strong><p>${example.summary}</p></div>
  </div>
  <dl class="document-facts">
    <div><dt>Дата реестра ЗСК</dt><dd>${dateMarkup(example.registryDate)}</dd></div>
    <div><dt>Первая дата риска</dt><dd>${dateMarkup(periodStart(example, firstRiskIndex))}</dd></div>
    <div><dt>Дата текущего статуса</dt><dd>${dateMarkup(periodStart(example, example.periods.length - 1))}</dd></div>
    <div><dt>Типологии текущего риска</dt><dd>${current.risk ? riskLink(knowledge, current.risk) : "Не указаны"}</dd></div>
    <div><dt>История риска</dt><dd>${example.periods.map((p) => colors[p.color]).join(" → ")}</dd></div>
    <div><dt>Отказы</dt><dd>
      <a class="inline-action" href="#example-${index}-rejections">${summary}
        <svg aria-hidden="true"><use href="#arrow" /></svg>
      </a>
    </dd></div>
  </dl>
  <p class="document-caption">Дата реестра — дата среза, а не время запроса. Первая дата риска — самая ранняя известная дата в доступной истории.</p>`;
}

function historySection(example, knowledge) {
  const { periods } = example;
  const description = periods.map(
    (p) => `${p.label} — ${colors[p.color].toLowerCase()}`,
  );
  const chart = months.map((month, i) => {
    const { color } = periods.find((p) => p.through > i);
    return `<span><i class="${color}"></i>${month}</span>`;
  });
  return `<div class="history-heading">
    <h5>История изменения цвета</h5>
    <span>${example.year}</span>
  </div>
  <div class="month-chart" role="img" aria-label="${description.join(". ")}">${chart.join("")}</div>
  <div class="history-periods">
    ${periods
      .map(
        (p) => `<div>
      <span class="small-dot ${p.color}" aria-hidden="true"></span>
      <p><strong>${p.label}</strong><br />${p.text}${p.risk ? " " + riskLink(knowledge, p.risk) + "." : ""}</p>
    </div>`,
      )
      .join("")}
  </div>
  <p class="document-caption">Один квадрат — один месяц. За прошедший месяц показывается худший цвет. За последний месяц реестра — последний известный.</p>`;
}

function rejectionsSection(example, knowledge) {
  return `${example.rejections
      .map(
        ({
          code,
          decision,
          resolved,
        }) => `<div class="rejection-record ${resolved ? "resolved" : "unconfirmed"}">
      <div class="rejection-summary">
        <span class="resolved-label">${resolved ? "Основания устранены" : "Нет отметки об устранении"}</span>
        <a href="#rejection-${code}" aria-label="Код причины ${code}">Код ${code}</a>
      </div>
      <h5>${catalogEntry(knowledge.rejectionCodes, code)}</h5>
      <dl class="document-facts">
        <div><dt>Дата решения</dt><dd>${decision}</dd></div>
        ${resolved ? `<div><dt>Сообщение об устранении</dt><dd>${resolved}</dd></div>` : ""}
      </dl>
    </div>`,
      )
      .join("")}
    <p class="document-caption">${example.caption}</p>`;
}

function readingSection(example, knowledge, index) {
  return `<div class="document-note">
    <strong>${example.note}</strong><p>${example.detail}</p>
    <a class="inline-action" href="#example-${index}-history">Вернуться к истории этого примера <svg aria-hidden="true"><use href="#arrow" /></svg></a>
  </div>
  <p class="document-caption">Зелёный статус не гарантирует благонадёжность. Отказ без отметки об устранении не обязательно действует сегодня; дата сообщения об устранении может отличаться от даты фактического устранения оснований.</p>
  <p class="document-caption">Состав реального отчёта зависит от доступных сведений. Отчёт помогает оценить контрагента, но не гарантирует отсутствие рисков.</p>`;
}

export function renderReports(knowledge) {
  const sections = [
    ["company", "Карточка компании", companySection],
    ["status", "Статус и основные вехи", statusSection],
    ["history", "История ЗСК", historySection],
    ["rejections", "Сведения об отказах", rejectionsSection],
    ["reading", "Как читать этот пример", readingSection],
  ];
  return reportExamples
    .map(
      (
        example,
        i,
      ) => `<article class="report-example" data-example="${example.id}" aria-labelledby="company-${i}"${i === defaultReportExampleIndex ? "" : " hidden"}>
    <div class="report-identity">
      <span class="example-color">
        <span class="small-dot ${example.periods.at(-1).color}" aria-hidden="true"></span>
        ${colors[example.periods.at(-1).color]} статус
      </span>
      <h3 id="company-${i}">${example.name}</h3>
    </div>
    ${sections
      .map(
        ([key, title, render], sectionIndex) => `<section class="report-part report-part--${key}" data-section="${key}"
      id="example-${i}-${key}" tabindex="-1" aria-labelledby="example-${i}-${key}-title">
      <div class="r-section-heading"><span aria-hidden="true">${String(sectionIndex + 1).padStart(2, "0")}</span><h4 id="example-${i}-${key}-title">${title}</h4></div>
      ${render(example, knowledge, i)}
    </section>`,
      )
      .join("")}
  </article>`,
    )
    .join("");
}
