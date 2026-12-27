// Website context supplements the exported bot instructions without changing them.
export const knowledgeContext = {
  colors: {
    paragraphs: [
      "ЗСК — «Знай своего клиента», платформа Банка России. Она даёт банкам информацию о риске вовлечённости организаций и ИП в подозрительные операции. В платформе три уровня риска: низкий, средний и высокий.",
      "В отчёте ZSK Risk цвет определяется по доступным реестрам. Оранжевый и белый — дополнительные обозначения бота: оранжевый означает жёлтый уровень с типологиями, а белый — ликвидацию или период до регистрации в истории. Ниже — правила чтения каждого цвета.",
    ],
    source: {
      url: "https://www.cbr.ru/counteraction_m_ter/platform_zsk/",
      label: "О платформе ЗСК на сайте Банка России",
    },
  },
};

export function knowledgeContextText(id) {
  return knowledgeContext[id]?.paragraphs.join(" ") || "";
}
