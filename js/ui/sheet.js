// Janela que sobe de baixo no celular e fica no centro no computador.
import { parseNum, toField } from "../domain/money.js";
import { $, esc } from "./html.js";
import { icon } from "./icons.js";

const dlg = () => $("#sheet");
export const isSheetOpen = () => dlg().open;
export const closeSheet = () => { if (dlg().open) dlg().close(); };

export function openSheet(title, body, { foot = "", cls = "" } = {}) {
  const d = dlg();
  d.className = cls;
  d.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${title}</h2><button type="button" class="icon-btn" data-sheet-close aria-label="Fechar">${icon("close")}</button></div><div class="sheet-body">${body}</div>${foot ? `<div class="sheet-foot">${foot}</div>` : ""}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d;
}

/* Formulário a partir de uma lista de campos:
   { name, label, type: text|money|int|date|month|select|check|list, value, options, wide, placeholder, required, hint } */
function control(f) {
  const id = "f-" + f.name, base = `id="${id}" name="${f.name}" ${f.required ? "required" : ""} placeholder="${esc(f.placeholder || "")}"`;
  if (f.type === "select") return `<select ${base}>${f.options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(f.value) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  if (f.type === "money" || f.type === "int") return `<input type="text" inputmode="${f.type === "int" ? "numeric" : "decimal"}" autocomplete="off" ${base} value="${toField(+f.value || 0)}">`;
  if (f.type === "date" || f.type === "month") return `<input type="${f.type}" ${base} value="${esc(f.value || "")}">`;
  return `<input type="text" autocomplete="off" ${base} value="${esc(f.type === "list" ? (f.value || []).join(", ") : f.value || "")}">`;
}
export const field = f => f.type === "check"
  ? `<label class="check wide"><input type="checkbox" name="${f.name}" ${f.value ? "checked" : ""}><span>${f.label}</span></label>`
  : `<div class="field ${f.wide ? "wide" : ""}"><label for="f-${f.name}">${f.label}</label>${control(f)}${f.hint ? `<small>${f.hint}</small>` : ""}</div>`;

const READ = {
  money: parseNum, int: v => Math.round(parseNum(v)), list: v => v.split(",").map(s => s.trim()).filter(Boolean),
  month: v => v || null, text: v => v.trim()
};
export function formSheet({ title, fields, intro = "", saveLabel = "Salvar", onSave, onDelete = null, deleteLabel = "Excluir" }) {
  const d = openSheet(title, `<form id="sheet-form" novalidate>${intro ? `<p class="hint">${intro}</p>` : ""}<div class="fields">${fields.map(field).join("")}</div><p class="form-err" role="alert" hidden></p></form>`,
    { foot: `${onDelete ? `<button type="button" class="btn danger" data-sheet-delete>${deleteLabel}</button>` : ""}<button type="submit" form="sheet-form" class="btn primary">${saveLabel}</button>` });
  const form = $("#sheet-form", d);
  form.addEventListener("submit", e => {
    e.preventDefault();
    const out = {};
    for (const f of fields) {
      const el = form.elements[f.name];
      out[f.name] = f.type === "check" ? el.checked : (READ[f.type] || (v => v))(el.value);
      if (f.required && !out[f.name]) { showError(form, `Preencha “${f.label}”.`); el.focus(); return; }
    }
    if (onSave(out) !== false) closeSheet();
  });
  if (onDelete) $("[data-sheet-delete]", d).addEventListener("click", () => { closeSheet(); onDelete(); });
}
export function showError(form, text) { const p = $(".form-err", form); p.textContent = text; p.hidden = !text; }

export function initSheet() {
  const d = dlg();
  d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-sheet-close]")) d.close(); });
  // no iPhone o teclado cobre o fim da tela: sobe a janela junto com ele
  const vv = window.visualViewport;
  if (vv) vv.addEventListener("resize", () => document.documentElement.style.setProperty("--kb", Math.max(0, innerHeight - vv.height) + "px"));
}
