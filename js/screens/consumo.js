// Consumo: para onde foi o dinheiro (Resumo) e a lista do que foi lançado (Lançamentos).
import { S } from "../state/store.js";
import { UI } from "../state/ui.js";
import { $, esc, card, empty, more, row, segmented } from "../ui/html.js";
import { catIcon } from "../ui/icons.js";
import { donut } from "../ui/donut.js";
import { drawBars, legend, tableView } from "../ui/bar-chart.js";
import { catColor, catSlot } from "../ui/category-colors.js";
import { fmt, pct, sum } from "../domain/money.js";
import { mkLabel, mkLong, mkNear, fmtDate, today, weekday } from "../domain/months.js";
import { cat, catName, excludedIds, expenseCats, isSaving, isTransfer, savingIds } from "../domain/categories.js";
import { expensesByCategory, expensesOf, invested, monthsWithTx, planned, plannedCat, txMonth } from "../domain/ledger.js";
import { cardById } from "../domain/credit-card.js";
import { QK_NORM } from "../domain/quick-entry.js";
import { setMonth } from "../ui/navigation.js";

export const title = "Consumo";
const TABS = [["resumo", "Resumo"], ["lancamentos", "Lançamentos"]];

/* ---------- Resumo ---------- */
function donutSegments(groups) {
  const own = groups.filter(g => catSlot(g.cat) < 8).sort((a, b) => catSlot(a.cat) - catSlot(b.cat)).map(g => ({ name: catName(g.cat), value: g.total, color: catColor(g.cat) }));
  const rest = sum(groups.filter(g => catSlot(g.cat) >= 8), g => g.total);
  return rest > 0 ? [...own, { name: "Outras categorias", value: rest, color: "var(--c-other)" }] : own;
}
function categoryRow(g, total) {
  const open = UI.openCats.has(g.cat), c = cat(g.cat);
  return `<details class="cat" data-cat="${esc(g.cat)}" ${open ? "open" : ""} style="--c:${catColor(g.cat)}"><summary>
      <span class="row-ic">${catIcon(c)}</span><span class="row-main"><span class="row-t">${esc(catName(g.cat))}</span><span class="share"><i style="width:${(g.total / total * 100).toFixed(1)}%"></i></span></span>
      <span class="row-v"><span class="num">${fmt(g.total)}</span><span class="row-s">${pct(g.total / total)}</span></span></summary>
    <div class="subs">${g.subs.map(([s, v]) => `<div><span>${esc(s)}</span><span class="num">${fmt(v)}</span></div>`).join("")}<button type="button" class="link" data-action="see-cat" data-cat="${esc(g.cat)}">Ver lançamentos</button></div></details>`;
}
function summary(mk) {
  const groups = expensesByCategory(mk), total = sum(groups, g => g.total), inv = invested(mk);
  if (!groups.length) return card(`Gastos de ${mkNear(mk)}`, empty("Nenhum gasto lançado neste mês."));
  return card(`Gastos de ${mkNear(mk)}`, `<div class="split">
      ${donut(donutSegments(groups), { label: "Gastei", value: fmt(total), note: inv ? `e ${fmt(inv)} nos cofrinhos` : "" })}
      <div class="cats">${groups.map(g => categoryRow(g, total)).join("")}</div></div>`)
    + more("consumo", () => card("Mês a mês", `<div id="by-month"></div>`, { action: `<select id="chart-cat" aria-label="Categoria do gráfico"><option value="">Todas</option>${expenseCats().map(c => `<option value="${c.id}" ${c.id === UI.chartCat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` }));
}

function drawByMonth(el) {
  const only = expenseCats().some(c => c.id === UI.chartCat) ? UI.chartCat : "";
  const months = [...new Set([...monthsWithTx().filter(m => m <= UI.month), UI.month])].sort().slice(-12);
  const data = months.map(mk => { const v = sum(expensesOf(mk).filter(t => !only || t.cat === only), t => t.value), plan = only ? plannedCat(cat(only), mk) : planned(mk, "despesa"); return { mk, values: [v], tip: [["Gastos", v], ["Orçamento", plan]] }; });
  const used = data.filter(d => d.values[0] > 0), avg = used.length ? sum(used, d => d.values[0]) / used.length : 0, now = data.at(-1).values[0];
  if (!used.length) { el.innerHTML = empty("Nenhum gasto lançado" + (only ? " nesta categoria." : ".")); return; }
  drawBars(el, { data, selected: UI.month, average: avg, label: "Gastos por mês", colors: () => "var(--s1)", onPick: setMonth });
  el.insertAdjacentHTML("beforeend", legend([["var(--s1)", "gastos"], ["var(--text-2)", "média " + fmt(avg), true]])
    + `<p class="foot">Este mês está ${fmt(Math.abs(now - avg))} ${now > avg ? "acima" : "abaixo"} da média. Meses sem lançamento ficam de fora.</p>`
    + tableView(["Mês", "Gastos", "Orçamento"], data.map(d => [mkLabel(d.mk), ...d.tip.map(t => fmt(t[1]))])));
}

/* ---------- Lançamentos ---------- */
function filtered(mk) {
  const q = QK_NORM(UI.txQuery.trim());
  return txMonth(mk).filter(t => (!UI.txCat || t.cat === UI.txCat) && (!q || QK_NORM([t.desc, t.sub, catName(t.cat), t.method].join(" ")).includes(q)));
}
function txRow(t) {
  const c = cat(t.cat), plus = t.type === "receita" || t.value < 0, off = isTransfer(c) ? "não conta como gasto" : isSaving(c) ? "guardado" : "";
  const where = t.virtual ? (cardById(t.card) || {}).name : t.method;
  const name = t.desc || t.sub || catName(t.cat);
  const sub = [catName(t.cat) === name ? "" : catName(t.cat), t.sub && t.sub !== name ? t.sub : "", t.virtual && t.origDate ? "comprado em " + fmtDate(t.origDate) : where, off].filter(Boolean).map(esc).join(" · ");
  return row({ ic: catIcon(c), color: t.type === "receita" ? "var(--good)" : catColor(t.cat), title: esc(name), sub, value: (plus ? "+ " : "") + fmt(Math.abs(t.value)), cls: plus ? "plus" : off ? "off" : "",
    action: "edit-entry", data: t.virtual ? { kind: "purchase", id: t.purchaseId } : { kind: "tx", id: t.id } });
}
function dayHead(d) {
  const label = d === today() ? "Hoje" : `${weekday(d)}, ${fmtDate(d)}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}
const group = (label, list) => { const ex = excludedIds(), out = sum(list.filter(t => t.type === "despesa" && !ex.has(t.cat)), t => t.value); return `<div class="group-h"><b>${label}</b><span class="num">${out ? fmt(out) : ""}</span></div><div class="rows">${list.map(txRow).join("")}</div>`; };

function listHTML(mk) {
  const list = filtered(mk), ex = excludedIds(), sv = savingIds();
  if (!list.length) return empty(UI.txCat || UI.txQuery ? "Nada encontrado com esse filtro." : `Nenhum lançamento em ${mkLong(mk)}. Use o botão + para lançar.`);
  const inn = sum(list.filter(t => t.type === "receita"), t => t.value), out = sum(list.filter(t => t.type === "despesa" && !ex.has(t.cat)), t => t.value), inv = sum(list.filter(t => sv.has(t.cat)), t => t.value);
  const own = list.filter(t => !t.virtual).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0)), shown = own.slice(0, UI.txShown);
  const cardsIn = [...new Set(list.filter(t => t.virtual).map(t => t.card))];
  const days = [...new Set(shown.map(t => t.date))];
  return `<p class="foot sums">Entrou <b class="num">${fmt(inn)}</b> · Gastos <b class="num">${fmt(out)}</b>${inv ? ` · Cofrinhos <b class="num">${fmt(inv)}</b>` : ""}</p>`
    + days.map(d => group(dayHead(d), shown.filter(t => t.date === d))).join("")
    + (own.length > shown.length ? `<button type="button" class="btn wide" data-action="more-tx">Ver mais</button>` : "")
    + cardsIn.map(id => group(`Fatura ${esc((cardById(id) || {}).name || "do cartão")}`, list.filter(t => t.virtual && t.card === id).sort((a, b) => b.value - a.value))).join("");
}
function entries(mk) {
  return `<div class="filters"><input type="search" id="tx-q" placeholder="Buscar" aria-label="Buscar lançamento" value="${esc(UI.txQuery)}"><select id="tx-cat" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${S.categories.map(c => `<option value="${c.id}" ${c.id === UI.txCat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
    <section class="card" id="tx-list">${listHTML(mk)}</section>`;
}

export function render() {
  return segmented("sub-consumo", TABS, UI.sub.consumo, "Partes do Consumo") + (UI.sub.consumo === "resumo" ? summary(UI.month) : entries(UI.month));
}
export function mount(root) {
  const chart = $("#by-month", root), refresh = () => { $("#tx-list", root).innerHTML = listHTML(UI.month); };
  if (chart && chart.clientWidth) drawByMonth(chart);
  $("#chart-cat", root)?.addEventListener("change", e => { UI.chartCat = e.target.value; drawByMonth(chart); });
  $("#tx-q", root)?.addEventListener("input", e => { UI.txQuery = e.target.value; refresh(); });
  $("#tx-cat", root)?.addEventListener("change", e => { UI.txCat = e.target.value; refresh(); });
  root.querySelectorAll("details.cat").forEach(d => d.addEventListener("toggle", () => UI.openCats[d.open ? "add" : "delete"](d.dataset.cat)));
}
