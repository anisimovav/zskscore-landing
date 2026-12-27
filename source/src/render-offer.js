import { escapeHtml } from "./render-content.js";

const sectionId = (text) => "section-" + text.match(/^\d+/)[0];

export function renderOfferContents(offer) {
  return `<ol>${offer.blocks
    .filter((block) => block.type === "heading")
    .map(
      (block) =>
        `<li><a href="#${sectionId(block.text)}">${escapeHtml(block.text)}</a></li>`,
    )
    .join("")}</ol>`;
}

export function renderOffer(offer) {
  let html = "";
  let inSection = false;
  for (const block of offer.blocks) {
    if (block.type === "heading") {
      if (inSection) html += "</section>";
      html += `<section id="${sectionId(block.text)}"><h2>${escapeHtml(block.text)}</h2>`;
      inSection = true;
    } else if (block.type === "subheading") {
      html += `<h3>${escapeHtml(block.text)}</h3>`;
    } else if (block.type === "paragraph") {
      html += `<p>${escapeHtml(block.text)}</p>`;
    } else if (block.type === "list") {
      html += `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    } else if (block.type === "table") {
      const [head, ...rows] = block.rows;
      html += `<table><thead><tr>${head.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, index) => `<td data-label="${escapeHtml(head[index])}">${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
  }
  return html + (inSection ? "</section>" : "");
}

export function renderOfferMetadata(offer) {
  return `<dl class="offer-metadata">${offer.metadata.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`;
}
