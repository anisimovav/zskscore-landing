import "./analytics.css";
import { METRIKA_COUNTER_ID } from "./analytics-config.js";
import { CONSENT_KEY, createAnalyticsController, telegramPlacement } from "./analytics-core.js";

function mountAnalytics() {
  if (!Number.isSafeInteger(METRIKA_COUNTER_ID) || METRIKA_COUNTER_ID <= 0) return;
  let storage;
  try { storage = window.localStorage; } catch { storage = null; }
  const notice = document.createElement("aside");
  notice.className = "analytics-notice";
  notice.setAttribute("role", "region");
  notice.setAttribute("aria-label", "Аналитика сайта");
  notice.hidden = true;
  notice.innerHTML = `<div class="analytics-notice-copy"><strong>Статистика сайта</strong><p>С вашего разрешения Яндекс Метрика использует cookies для статистики посещений и переходов в бота.</p></div><div class="analytics-actions"><button type="button" data-analytics-choice="granted">Разрешить</button><button type="button" data-analytics-choice="denied">Без аналитики</button><button type="button" class="analytics-details">Подробнее</button></div>`;

  const dialog = document.createElement("dialog");
  dialog.className = "analytics-dialog";
  dialog.setAttribute("aria-labelledby", "analytics-dialog-title");
  dialog.innerHTML = `<form method="dialog" class="analytics-dialog-header"><h2 id="analytics-dialog-title">Настройки аналитики</h2><button class="analytics-close" aria-label="Закрыть настройки аналитики">×</button></form><p class="analytics-current" role="status"></p><p>С вашего разрешения Яндекс Метрика помогает понять, откуда приходят посетители и какие кнопки перехода в бота используют.</p><p>Яндексу передаются адреса просмотренных страниц и источник перехода, сведения о браузере и устройстве, IP-адрес. Метрика использует cookies для статистики посещений.</p><p>Вебвизор и карты кликов отключены. Сайт не передаёт Метрике содержимое отчётов бота, введённые в боте ИНН и данные платежей.</p><p>Выбор сохраняется в этом браузере на 180 дней. Его можно изменить кнопкой «Аналитика» внизу любой страницы. При отключении страница может обновиться.</p><p><a href="https://yandex.ru/legal/metrica_termsofuse/" target="_blank" rel="noopener noreferrer">Условия Яндекс Метрики</a></p><div class="analytics-actions"><button type="button" data-analytics-choice="granted">Разрешить</button><button type="button" data-analytics-choice="denied">Без аналитики</button></div>`;
  const settings = document.createElement("button");
  settings.type = "button";
  settings.className = "analytics-footer-control";
  settings.textContent = "Аналитика";
  settings.setAttribute("aria-haspopup", "dialog");
  document.querySelector("footer")?.append(settings);
  document.body.append(notice, dialog);

  let choiceNotSaved = false;
  function update(choice) {
    notice.hidden = choice !== null;
    dialog.querySelector(".analytics-current").textContent = choice === "granted"
      ? "Вы разрешили аналитику" : choice === "denied" ? "Аналитика отключена" : "Аналитика ещё не включена";
    if (choiceNotSaved) dialog.querySelector(".analytics-current").textContent += ". Не удалось сохранить выбор в браузере. Он действует только на этой странице.";
  }
  const controller = createAnalyticsController({
    counterId: METRIKA_COUNTER_ID, win: window, doc: document, storage, onChange: update,
  });
  update(controller.getChoice());

  const openSettings = () => {
    update(controller.getChoice());
    if (!dialog.open) dialog.showModal();
  };
  settings.addEventListener("click", openSettings);
  notice.querySelector(".analytics-details").addEventListener("click", openSettings);
  for (const button of [...notice.querySelectorAll("[data-analytics-choice]"), ...dialog.querySelectorAll("[data-analytics-choice]")]) {
    button.addEventListener("click", () => {
      choiceNotSaved = controller.choose(button.dataset.analyticsChoice) === false;
      update(controller.getChoice());
      if (choiceNotSaved) openSettings();
      else if (dialog.open) dialog.close();
    });
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link) return;
    controller.trackTelegramClick({ href: link.href, placement: telegramPlacement(link), pagePath: location.pathname });
  }, { passive: true });
  window.addEventListener("storage", (event) => {
    if (event.key === CONSENT_KEY || event.key === null) controller.syncStoredConsent();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) controller.syncStoredConsent();
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountAnalytics, { once: true });
else mountAnalytics();
