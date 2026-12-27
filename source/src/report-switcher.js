const sheet = document.querySelector(".report-sheet");
const examples = [...sheet.querySelectorAll(".report-example")];
const choices = [...document.querySelectorAll("[data-report-example]")];
const links = [...document.querySelectorAll("[data-report-section]")];
const announcement = sheet.querySelector("[data-report-announcement]");
let index = examples.findIndex((example) => !example.hidden);
let scheduled = false;

function highlightSection(key) {
  for (const link of links) {
    if (link.dataset.reportSection === key) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function trackReading() {
  scheduled = false;
  const sections = [...examples[index].querySelectorAll("[data-section]")];
  const current = sections.filter((section) => section.getBoundingClientRect().top <= 180).at(-1) || sections[0];
  if (current) highlightSection(current.dataset.section);
}
function scheduleTracking() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(trackReading);
}
function selectExample(next, announce = false) {
  if (!Number.isInteger(next) || !examples[next]) return;
  index = next;
  examples.forEach((example, i) => { example.hidden = i !== index; });
  choices.forEach((choice) => choice.setAttribute("aria-pressed", String(Number(choice.dataset.reportExample) === index)));
  for (const link of links) {
    const section = examples[index].querySelector(`[data-section="${link.dataset.reportSection}"]`);
    link.href = "#" + section.id;
  }
  if (announce) announcement.textContent = `Показан отчёт: ${examples[index].querySelector("h3").textContent}`;
  scheduleTracking();
}
for (const choice of choices) choice.addEventListener("click", () => {
  selectExample(Number(choice.dataset.reportExample), true);
  if (/^#example-\d+-/.test(location.hash)) history.replaceState(history.state, "", `#example-${index}-company`);
});
function followReportLink() {
  const match = /^#example-(\d+)-(company|status|history|rejections|reading)$/.exec(location.hash);
  if (!match || !examples[Number(match[1])]) return;
  selectExample(Number(match[1]));
  requestAnimationFrame(() => {
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ block: "start", behavior: "instant" });
    target?.focus({ preventScroll: true });
    highlightSection(match[2]);
  });
}
window.addEventListener("hashchange", followReportLink);
window.addEventListener("scroll", scheduleTracking, { passive: true });
window.addEventListener("resize", scheduleTracking);
selectExample(index);
followReportLink();
