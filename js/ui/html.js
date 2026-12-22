// Pedaços de HTML usados por várias telas. Todo texto vindo dos dados passa por esc().
import { S } from "../state/store.js";
import { UI } from "../state/ui.js";
import { fmt, pct } from "../domain/money.js";
import { icon } from "./icons.js";

export const $ = (s, root = document) => root.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const card = (title, body, { action = "", hint = "", cls = "" } = {}) =>
  `<section class="card ${cls}">${title ? `<div class="card-head"><h2>${title}</h2>${action}</div>` : ""}${hint ? `<p class="hint">${hint}</p>` : ""}${body}</section>`;
export const empty = text => `<p class="empty">${text}</p>`;
export const notice = (kind, body) => `<div class="notice ${kind}">${icon(kind === "warn" ? "alert" : "check")}<div>${body}</div></div>`;
export const button = (label, action, { data = {}, cls = "", ic = "" } = {}) =>
  `<button type="button" class="btn ${cls}" data-action="${action}" ${dataAttrs(data)}>${ic ? icon(ic) : ""}${label}</button>`;
export const dataAttrs = data => Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ");

export const segmented = (action, options, current, label) =>
  `<div class="seg" role="group" aria-label="${esc(label)}">${options.map(([v, text]) => `<button type="button" data-action="${action}" data-v="${esc(v)}" aria-pressed="${v === current}">${esc(text)}</button>`).join("")}</div>`;

// O botão diz só "Ver mais" (preferência do dono do app) e lembra se estava aberto
export const more = (id, body) =>
  `<details class="more" data-more="${id}" ${UI.more[id] ? "open" : ""}><summary><span class="when-closed">Ver mais</span><span class="when-open">Ver menos</span>${icon("down")}</summary><div class="more-body">${body()}</div></details>`;

export function bar(value, max, { over = false, label = "" } = {}) {
  const r = max > 0 ? value / max : value > 0 ? 1 : 0, cls = !over ? "" : !(max > 0) ? "warn" : value > max + 0.004 ? "over" : r >= 0.9 && value < max - 0.004 ? "warn" : "";
  return `<div class="bar ${cls}" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${esc(label)}"><span style="width:${(Math.max(0, Math.min(1, r)) * 100).toFixed(1)}%"></span></div>`;
}
// "Resta X" / "Passou X": o texto diz o estado, a cor só reforça
export function limitStatus(spent, plan) {
  if (!(plan > 0)) return spent > 0 ? `<span class="st warn">sem limite definido</span>` : "";
  if (spent > plan + 0.004) return `<span class="st over">passou ${fmt(spent - plan)}</span>`;
  if (spent > plan - 0.004) return "usado por inteiro";
  return `<span class="st ${spent / plan >= 0.9 ? "warn" : ""}">${spent / plan >= 0.9 ? pct(spent / plan) + " usado, " : ""}resta ${fmt(plan - spent)}</span>`;
}
// Linha tocável: ícone, título, detalhe e valor
export const row = ({ ic = "", color = "", title, sub = "", value = "", note = "", action = "", data = {}, cls = "" }) => {
  const tag = action ? "button" : "div";
  return `<${tag} class="row ${cls}" ${action ? `type="button" data-action="${action}" ${dataAttrs(data)}` : ""}>
    ${ic ? `<span class="row-ic" ${color ? `style="--c:${color}"` : ""}>${ic}</span>` : ""}
    <span class="row-main"><span class="row-t">${title}</span>${sub ? `<span class="row-s">${sub}</span>` : ""}</span>
    ${value || note ? `<span class="row-v"><span class="num">${value}</span>${note ? `<span class="row-s">${note}</span>` : ""}</span>` : ""}</${tag}>`;
};
export const totalLine = (label, value) => `<div class="total"><span>${label}</span><span class="num">${value}</span></div>`;
export const hasData = () => S.transactions.length > 0 || S.cardPurchases.length > 0;
