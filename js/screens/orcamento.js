// Orçamento: entra − contas fixas − limites − metas = sobra.
import { S, commit, snapshot, uid } from "../state/store.js";
import { UI } from "../state/ui.js";
import { bar, button, card, empty, esc, limitStatus, more, row, totalLine } from "../ui/html.js";
import { catIcon } from "../ui/icons.js";
import { catColor } from "../ui/category-colors.js";
import { donut } from "../ui/donut.js";
import { formSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, sum, toField } from "../domain/money.js";
import { mkLabel, mkNear } from "../domain/months.js";
import { GROUPS, cat, catName, expenseCats } from "../domain/categories.js";
import { actualCat, isActive, planned, plannedCat, recOfCat, recurringOf } from "../domain/ledger.js";
import { cardInstCat, prepaidIn } from "../domain/credit-card.js";
import { goalsMonthly } from "../domain/savings.js";

export function budgetNumbers(mk) {
  const inn = planned(mk, "receita"), out = planned(mk, "despesa"), fixed = sum(recurringOf(mk, "despesa"), r => r.value), goals = goalsMonthly(mk);
  return { inn, out, fixed, limits: Math.max(0, out - fixed), goals, left: inn - out - goals };
}

function planCard(mk) {
  const n = budgetNumbers(mk), bad = n.left < 0;
  const parts = [["Contas fixas", n.fixed, "var(--p1)"], ["Limites de gastos", n.limits, "var(--p2)"], ["Metas", n.goals, "var(--p3)"]].filter(p => p[1] > 0);
  const segs = parts.map(([name, value, color]) => ({ name, value, color }));
  if (n.left > 0) segs.push({ name: "Sobra", value: n.left, color: "var(--p4)" });
  const line = (name, v, color, op) => `<div class="eq-l"><i style="--c:${color}"></i><span>${name}</span><b class="num">${op}${fmt(v)}</b></div>`;
  return card(`Plano de ${mkNear(mk)}`, `<div class="split">${donut(segs, { label: bad ? "Vai faltar" : "Deve sobrar", value: fmt(Math.abs(n.left)), bad })}
    <div class="eq">${line("Entra", n.inn, "transparent", "")}${parts.map(p => line(p[0], p[1], p[2], "− ")).join("")}
      <div class="eq-l sum"><i style="--c:${bad ? "transparent" : "var(--p4)"}"></i><span>${bad ? "Falta" : "Sobra"}</span><b class="num ${bad ? "neg" : ""}">= ${fmt(n.left)}</b></div></div></div>
    ${bad ? `<p class="foot">O plano passa do que entra. Diminua algum limite ou conte com o Uber para fechar.</p>` : ""}`);
}

const recRow = mk => r => row({ ic: catIcon(cat(r.cat)), color: r.type === "receita" ? "var(--good)" : catColor(r.cat), title: esc(r.name), value: fmt(r.value), action: "edit-rec", data: { id: r.id },
  sub: esc(catName(r.cat)) + (r.end ? " · até " + mkLabel(r.end) : "") + (r.start && r.start > mk ? " · começa " + mkLabel(r.start) : "") });
function recCard(mk, type) {
  const list = recurringOf(mk, type), inc = type === "receita";
  return card(inc ? "Quanto entra" : "Contas fixas", list.length ? `<div class="rows">${list.map(recRow(mk)).join("")}</div>${totalLine("Total", fmt(sum(list, r => r.value)))}` : empty(inc ? "Nenhuma receita fixa." : "Nenhuma conta fixa."),
    { hint: inc ? "Receitas que se repetem todo mês." : "O que sai todo mês, com ou sem data para acabar.", action: button(inc ? "Receita" : "Conta", "new-rec", { data: { type }, cls: "small", ic: "plus" }) });
}

function limitsCard(mk) {
  const list = expenseCats().map(c => {
    const fixed = sum(recOfCat(c.id, mk), r => r.value), onCard = cardInstCat(c.id, mk) + (c.id === "cartoes" ? prepaidIn(mk) : 0);
    return { c, fixed, onCard, limit: +c.extra || 0, plan: plannedCat(c, mk), spent: actualCat(c.id, mk) };
  });
  const shown = list.filter(x => x.limit > 0 || x.onCard > 0 || x.spent - x.fixed > 0.009), hidden = list.filter(x => !shown.includes(x));
  const rows = shown.map(({ c, fixed, onCard, limit, plan, spent }) => {
    const extra = [fixed ? fmt(fixed) + " de contas fixas" : "", onCard > limit ? fmt(onCard) + " nas faturas" : ""].filter(Boolean).join(" e ");
    return `<div class="meter"><div class="meter-t"><span class="row-ic sm" style="--c:${catColor(c.id)}">${catIcon(c)}</span><b>${esc(c.name)}</b>
        <span class="cash"><span>R$</span><input type="text" inputmode="decimal" autocomplete="off" value="${toField(limit)}" placeholder="0" data-bind="categories:${c.id}:extra" data-num aria-label="Limite de ${esc(c.name)}"></span></div>
      ${bar(spent, plan, { over: true, label: c.name })}<p class="foot">Gasto ${fmt(spent)}${plan ? " de " + fmt(plan) : ""}${extra ? ` (inclui ${extra})` : ""} · ${limitStatus(spent, plan)}</p></div>`;
  }).join("");
  return card("Limites por categoria", rows + (hidden.length ? `<select id="add-limit" data-change="add-limit" aria-label="Pôr limite em outra categoria"><option value="">+ Pôr limite em outra categoria</option>${hidden.map(x => `<option value="${x.c.id}">${esc(x.c.name)}</option>`).join("")}</select>` : "")
    + totalLine("Total dos limites", fmt(budgetNumbers(mk).limits)), { hint: "Quanto você se permite gastar no mês, além das contas fixas. Toque no valor para mudar." });
}

function extras(mk) {
  const off = S.recurring.filter(r => !isActive(r, mk)).sort((a, b) => (b.end || "").localeCompare(a.end || ""));
  const catRow = c => row({ ic: catIcon(c), color: c.type === "receita" ? "var(--good)" : catColor(c.id), title: esc(c.name), sub: esc([c.group, c.subs.slice(0, 4).join(", ") + (c.subs.length > 4 ? "…" : "")].filter(Boolean).join(" · ")), action: "edit-cat", data: { id: c.id } });
  return `<div class="cols">${card("Fora deste mês", off.length ? `<div class="rows">${off.map(recRow(mk)).join("")}</div>` : empty("Nada fora deste mês."), { hint: `Receitas e contas que já acabaram ou ainda não começaram em ${mkNear(mk)}.` })}
    ${card("Categorias", `<div class="rows">${S.categories.map(catRow).join("")}</div>`, { action: button("Categoria", "new-cat", { cls: "small", ic: "plus" }) })}</div>`;
}
export const renderBudget = mk => planCard(mk) + `<div class="cols">${recCard(mk, "receita")}${recCard(mk, "despesa")}</div>` + limitsCard(mk) + more("orcamento", () => extras(mk));

/* ---------- Formulários ---------- */
function recForm(id, type) {
  const r = id ? S.recurring.find(x => x.id === id) : { name: "", type, cat: "", value: 0, start: UI.month, end: null }, inc = r.type === "receita";
  formSheet({
    title: id ? "Editar " + (inc ? "receita" : "conta fixa") : inc ? "Nova receita" : "Nova conta fixa",
    fields: [
      { name: "name", label: "Nome", type: "text", value: r.name, wide: true, required: true, placeholder: inc ? "ex.: Bolsa, salário" : "ex.: Aluguel, internet" },
      { name: "value", label: "Valor por mês (R$)", type: "money", value: r.value, required: true },
      { name: "cat", label: "Categoria", type: "select", value: r.cat, options: S.categories.filter(c => c.type === r.type).map(c => [c.id, c.name]) },
      { name: "start", label: "Começa em", type: "month", value: r.start }, { name: "end", label: "Termina em", type: "month", value: r.end, hint: "Vazio: sem data para acabar." }
    ],
    onSave: v => {
      if (id) { if (r.cat !== v.cat) r.sub = ""; Object.assign(r, v); } else S.recurring.push({ id: uid(), type: r.type, sub: "", ...v });
      commit();
    },
    onDelete: id ? () => { snapshot(); S.recurring = S.recurring.filter(x => x.id !== id); commit(); toast("Excluído", true); } : null
  });
}
function catForm(id) {
  const c = id ? cat(id) : { name: "", type: "despesa", group: "Variáveis", subs: [], hours: false, extra: 0 };
  formSheet({
    title: id ? "Editar categoria" : "Nova categoria",
    fields: [
      { name: "name", label: "Nome", type: "text", value: c.name, wide: true, required: true },
      { name: "type", label: "Tipo", type: "select", value: c.type, options: [["despesa", "Despesa"], ["receita", "Receita"]] },
      { name: "group", label: "Grupo", type: "select", value: c.group, options: GROUPS.map(g => [g, g]), hint: "Investimentos e Transferências não contam como gasto." },
      { name: "subs", label: "Subcategorias, separadas por vírgula", type: "list", value: c.subs, wide: true }
    ],
    onSave: v => { if (id) Object.assign(c, v); else S.categories.push({ ...c, ...v, id: uid() }); commit(); },
    onDelete: id ? () => {
      const n = S.transactions.filter(t => t.cat === id).length + S.recurring.filter(r => r.cat === id).length + S.cardPurchases.filter(p => p.cat === id).length;
      snapshot(); S.categories = S.categories.filter(x => x.id !== id); commit();
      toast("Categoria excluída" + (n ? ` (${n} itens ficaram sem categoria)` : ""), true);
    } : null
  });
}
export const forms = { recForm, catForm };
