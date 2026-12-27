import "./analytics.js";
import "./style.css";
import "./knowledge-page.css";

const status = document.querySelector(".copy-status");
let noticeTimer;

function announce(message) {
  if (!status) return;
  clearTimeout(noticeTimer);
  status.textContent = message;
  status.classList.add("visible");
  noticeTimer = window.setTimeout(() => {
    status.classList.remove("visible");
    status.textContent = "";
  }, 4500);
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-command], [data-copy-article]");
  if (!button) return;
  const command = button.dataset.command;
  const url = new URL(location.pathname, location.origin);
  try {
    await navigator.clipboard.writeText(command || url.href);
    announce(command ? `Команда ${command} скопирована` : "Ссылка на статью скопирована");
  } catch {
    announce(command ? `Команда для бота: ${command}` : "Ссылку можно скопировать из адресной строки браузера");
  }
});

function revealLinkedEntry() {
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  const group = target.closest("details");
  if (group && !group.open) {
    group.open = true;
    requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }
}

revealLinkedEntry();
window.addEventListener("hashchange", revealLinkedEntry);
