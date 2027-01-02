// Painel: como está o mês. À vista só saldo, orçamento e faturas; o resto fica no "Ver mais".
import { S } from "../state/store.js";
import { UI } from "../state/ui.js";
import { esc, bar, button, card, empty, limitStatus, more, notice, row } from "../ui/html.js";
import { icon, catIcon } from "../ui/icons.js";
import { drawBars, legend, tableView } from "../ui/bar-chart.js";
import { catColor } from "../ui/category-colors.js";
import { fmt, num, sum } from "../domain/money.js";
import { addMonths, daysLeft, mkLabel, mkLong, mkName, mkNear, mkShort, thisMonth } from "../domain/months.js";
import { expenseCats } from "../domain/categories.js";
import { actual, actualCat, carried, cashNow, historyMonths, invested, paidRecIds, planned, plannedCat, recurringOf, saldoMes, txMonth } from "../domain/ledger.js";
import { billRemaining, billTotal, cards, openBill, prepaid, splitOf } from "../domain/credit-card.js";
import { reserveTotal, reserveYield } from "../domain/savings.js";
import { setMonth } from "../ui/navigation.js";

export const title = "Painel";

function monthNumbers(mk) {
  if (mk > thisMonth()) {
    return { future: true, inn: planned(mk, "receita"), uber: planned(mk, "receita", c => c.hours), out: planned(mk, "despesa"), carry: carried(mk), saldo: saldoMes(mk) };
  }
  const spent = actual(mk, "despesa"), saved = invested(mk);
  return { future: false, inn: actual(mk, "receita"), spent, saved, out: spent + saved, carry: carried(mk), saldo: saldoMes(mk) };
}

function carryLine(mk, v) {
  if (Math.abs(v) < 0.005) return "";
  const prev = addMonths(mk, -1), now = thisMonth(), up = v > 0;
  return `<dd class="sm">${up ? "mais" : "menos"} ${fmt(Math.abs(v))} da ${up ? "sobra" : "falta"} ${prev > now ? "prevista " : ""}de ${mkName(prev)}${prev === now ? " até agora" : ""}</dd>`;
}

function hero(mk) {
  const n = monthNumbers(mk), base = Math.max(n.inn + n.carry, n.out, 1), w = v => (Math.max(0, v) / base * 100).toFixed(1) + "%";
  const tag = n.future ? n.uber > 0 ? `previsto, contando com ${fmt(n.uber)} de Uber` : "previsto" : (n.saldo >= 0 ? "sobrou" : "faltou") + (n.carry ? "" : " no mês");
  return `<section class="hero">
    <p class="hero-l">${n.future ? "Saldo previsto" : "Saldo"} de ${mkNear(mk)}</p>
    <p class="hero-v num">${fmt(n.saldo)}</p>
    <p class="hero-tag ${n.saldo < 0 ? "bad" : ""}">${tag}</p>
    <div class="flow" aria-hidden="true">${n.future ? `<i class="spent" style="width:${w(n.out)}"></i>` : `<i class="spent" style="width:${w(n.spent)}"></i><i class="saved" style="width:${w(n.saved)}"></i>`}</div>
    <dl class="hero-pair">
      <div><dt>${icon("in")}${n.future ? "Deve entrar" : "Entrou"}</dt><dd class="num">${fmt(n.inn)}</dd>${carryLine(mk, n.carry)}</div>
      <div><dt>${icon("out")}${n.future ? "Deve sair" : "Saiu da conta"}</dt><dd class="num">${fmt(n.out)}</dd>${n.saved ? `<dd class="sm">${fmt(n.spent)} de gastos e ${fmt(n.saved)} nos cofrinhos</dd>` : ""}</div>
    </dl></section>`;
}

function budgetCard(mk) {
  if (mk > thisMonth()) return "";
  const spent = actual(mk, "despesa"), plan = planned(mk, "despesa"), left = plan - spent, days = daysLeft(mk);
  if (!plan) return card("Gastos do mês", empty("Defina limites em Plano para acompanhar aqui."));
  const status = left < 0 ? `<span class="st over">passou ${fmt(-left)} do orçamento</span>` : `ainda cabem <b>${fmt(left)}</b>${days ? days === 1 ? " (último dia do mês)" : ` nos ${days} dias que faltam` : ""}`;
  return card("Gastos do mês", `<div class="duo"><b class="big num">${fmt(spent)}</b><span class="muted">de ${fmt(plan)}</span></div>${bar(spent, plan, { over: true, label: "Gastos contra o orçamento" })}<p class="foot">${status}</p>`);
}

// Mês futuro: as faturas daquele mês. Mês atual ou passado: a próxima fatura em aberto de cada cartão.
function billsCard(mk) {
  if (!cards().length) return "";
  const open = cards().map(c => ({ c, bm: mk > thisMonth() ? (billRemaining(c.id, mk) > 0.009 ? mk : null) : openBill(c.id) })).filter(x => x.bm);
  if (!open.length) return card("Faturas", `<p class="foot">${icon("check")} Nenhuma fatura em aberto${mk > thisMonth() ? " em " + mkLong(mk) : ""}.</p>`);
  const due = sum(open.filter(x => x.bm <= thisMonth()), x => billRemaining(x.c.id, x.bm)), cash = cashNow(), missing = due - cash;
  const rows = open.sort((a, b) => a.bm.localeCompare(b.bm)).map(({ c, bm }) => {
    const total = billTotal(c.id, bm), sp = splitOf(c), pre = prepaid(c.id, bm);
    const sub = [c.dueDay ? `vence ${c.dueDay}/${mkShort(bm)}` : "fatura de " + mkNear(bm), pre ? fmt(pre) + " já pago" : "", sp > 1 ? `volta ${fmt(total * (sp - 1) / sp)} dos outros` : ""].filter(Boolean).join(" · ");
    return row({ ic: icon("cartao"), title: esc(c.name), sub, value: fmt(billRemaining(c.id, bm)), action: "goto-card", data: { card: c.id, bill: bm } });
  }).join("");
  return card(mk > thisMonth() ? `Faturas de ${mkName(mk)}` : "Próximas faturas", `<div class="rows">${rows}</div>${due > 0 && missing > 0 ? notice("warn", `<b>Faltam ${fmt(missing)}.</b> As faturas que vencem este mês somam ${fmt(due)} e você tem ${fmt(cash)} na conta.`) : ""}`);
}

function limitsCard(mk) {
  const list = expenseCats().map(c => ({ c, spent: actualCat(c.id, mk), plan: plannedCat(c, mk) })).filter(x => x.plan > 0 || x.spent > 0)
    .sort((a, b) => (b.spent - b.plan > 0.004) - (a.spent - a.plan > 0.004) || b.spent - a.spent);
  return card("Quanto já gastei de cada categoria", list.length ? list.map(({ c, spent, plan }) =>
    `<div class="meter"><div class="meter-t"><span class="row-ic sm" style="--c:${catColor(c.id)}">${catIcon(c)}</span><b>${esc(c.name)}</b><span class="num">${fmt(spent)}</span></div>${bar(spent, plan, { over: true, label: c.name })}<p class="foot">${plan ? `de ${fmt(plan)} · ` : ""}${limitStatus(spent, plan)}</p></div>`).join("") : empty("Nenhuma categoria com valor previsto."));
}

function commitmentsCard(mk) {
  const paid = paidRecIds(mk);
  const group = (label, type) => {
    const list = recurringOf(mk, type), tot = sum(list, r => r.value), ok = sum(list.filter(r => paid.has(r.id)), r => r.value);
    return `<div class="group-h"><b>${label}</b><span class="num">${fmt(ok)} de ${fmt(tot)}</span></div>` + (list.map(r =>
      `<label class="tick ${paid.has(r.id) ? "done" : ""}"><input type="checkbox" data-action="toggle-rec" data-id="${r.id}" ${paid.has(r.id) ? "checked" : ""}><span>${esc(r.name)}${r.end ? ` <small>até ${mkLabel(r.end)}</small>` : ""}</span><span class="num">${fmt(r.value)}</span></label>`).join("") || empty("Nada neste mês."));
  };
  return card("Compromissos do mês", group("Já paguei", "despesa") + group("Já recebi", "receita"), { hint: "Marque quando pagar ou receber: o app lança para você." });
}

function uberCard(mk) {
  const out = planned(mk, "despesa"), gap = planned(mk, "receita", c => !c.hours) - out, ids = S.categories.filter(c => c.hours).map(c => c.id);
  const tx = txMonth(mk).filter(t => ids.includes(t.cat)), got = sum(tx, t => t.value), hours = sum(tx, t => t.hours), rate = +S.config.uberRate || 20;
  const done = `${fmt(got)} de Uber lançados no mês${hours ? ` (${num(hours)} h, ${fmt(got / hours)}/h)` : ""}.`;
  if (gap >= 0) return card("Uber no mês", `<p>Sem o Uber, o plano de ${mkNear(mk)} já fecha com sobra de <b>${fmt(gap)}</b>.</p><p class="foot">${done}</p>`);
  const need = -gap;
  return card("Uber no mês", `<p>Sem o Uber, o plano de ${mkNear(mk)} fecha com <b class="neg">${fmt(gap)}</b>. A ${fmt(rate)} por hora, são cerca de <b>${Math.ceil(need / rate)} horas</b> para empatar.</p>${bar(got, need, { label: "Uber contra o que falta" })}
    <p class="foot">${done} ${got >= need ? "Já cobriu a diferença." : `Faltam ${fmt(need - got)}.`}</p>
    <div class="field inline"><label for="uber-rate">Valor por hora usado na conta (R$)</label><input type="text" inputmode="decimal" id="uber-rate" data-bind="config::uberRate" data-num value="${num(rate, 2)}"></div>`);
}

const savingsCard = () => card("Cofrinhos", row({ ic: icon("piggy"), title: fmt(reserveTotal()), sub: `rende cerca de ${fmt(reserveYield())} por mês`, action: "goto-plano", data: { v: "reserva" } }));

export function render() {
  const mk = UI.month;
  if (!S.transactions.length && !S.cardPurchases.length) return hero(mk) + card("Comece por aqui", `<p>Lance o primeiro gasto escrevendo do seu jeito, como <i>mercado 63,85 no crédito</i>.</p>${button("Lançar", "open-entry", { cls: "primary", ic: "plus" })}`) + billsCard(mk);
  return `<div class="cols">${hero(mk)}<div class="stack">${budgetCard(mk)}${billsCard(mk)}</div></div>` + more("painel", () => `
    <div class="cols">${limitsCard(mk)}<div class="stack">${commitmentsCard(mk)}${uberCard(mk)}${savingsCard()}</div></div>
    ${card("Histórico", `<div id="history"></div>`, { hint: "O que entrou e o que foi gasto em cada mês. Toque num mês para abrir." })}
    ${card("Próximos 12 meses", `<div id="projection"></div>`, { hint: "Quanto deve sobrar ou faltar pelo plano, somando a sobra do mês anterior e o Uber previsto. Não conta as metas nem gastos fora do previsto." })}`);
}

function drawHistory(el, mk) {
  const months = historyMonths(mk), carry = months.some(carried) ? ["Do mês anterior"] : [];
  const data = months.map(m => { const i = actual(m, "receita"), o = actual(m, "despesa"), v = invested(m), c = carried(m); return { mk: m, values: [i, o], tip: [...carry.map(l => [l, c]), ["Entrou", i], ["Gastos", o], ["Cofrinhos", v], ["Saldo", c + i - o - v]] }; });
  if (!data.length) { el.innerHTML = empty("Ainda não há lançamentos."); return; }
  drawBars(el, { data, selected: mk, label: "Entradas e gastos por mês", colors: (v, k) => k ? "var(--s2)" : "var(--s1)", onPick: setMonth });
  el.insertAdjacentHTML("beforeend", legend([["var(--s1)", "entrou"], ["var(--s2)", "gastos"]]) + tableView(["Mês", ...carry, "Entrou", "Gastos", "Cofrinhos", "Saldo"], data.map(d => [mkLabel(d.mk), ...d.tip.map(t => fmt(t[1]))])));
}
function drawProjection(el, mk) {
  const from = mk > thisMonth() ? mk : addMonths(thisMonth(), 1);
  const data = Array.from({ length: 12 }, (_, i) => addMonths(from, i)).map(m => { const c = carried(m), i = planned(m, "receita"), o = planned(m, "despesa"), s = saldoMes(m); return { mk: m, values: [s], tip: [["Do mês anterior", c], ["Deve entrar", i], ["Deve sair", o], ["Saldo", s]] }; });
  drawBars(el, { data, label: "Saldo previsto por mês", colors: v => v >= 0 ? "var(--s1)" : "var(--s2)" });
  el.insertAdjacentHTML("beforeend", legend([["var(--s1)", "sobra"], ["var(--s2)", "falta"]]) + tableView(["Mês", "Do mês anterior", "Deve entrar", "Deve sair", "Saldo"], data.map(d => [mkLabel(d.mk), ...d.tip.map(t => fmt(t[1]))])));
}
export function mount(root) {
  const h = root.querySelector("#history"), p = root.querySelector("#projection");
  if (h && h.clientWidth) drawHistory(h, UI.month);
  if (p && p.clientWidth) drawProjection(p, UI.month);
}
