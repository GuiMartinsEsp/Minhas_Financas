// Cartão: a fatura escolhida, as próximas e as compras parceladas.
import { S, commit, snapshot, uid } from "../state/store.js";
import { UI } from "../state/ui.js";
import { esc, bar, button, card, empty, more, notice, row, segmented, totalLine } from "../ui/html.js";
import { icon, catIcon } from "../ui/icons.js";
import { catColor } from "../ui/category-colors.js";
import { formSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, fmtK, sum } from "../domain/money.js";
import { dayLabel, fmtDate, mkLabel, mkNear, mkShort, monthDiff, thisMonth, today } from "../domain/months.js";
import { cat, catName } from "../domain/categories.js";
import { cashNow, saldoMes } from "../domain/ledger.js";
import { billByDay, billMonths, billPaid, billPeriod, billRemaining, billTotal, cardById, cards, lastBill, openBill, payBill, paymentsOf, prepaid, splitOf } from "../domain/credit-card.js";

export const title = "Cartão";
export const usesMonth = false;

function billHero(c, bm, open) {
  const total = billTotal(c.id, bm), rem = billRemaining(c.id, bm), paid = billPaid(c.id, bm), saldo = saldoMes();
  const state = rem <= 0.009 ? "paga" : bm === open ? "aberta" : "futura", due = c.dueDay ? `vence ${c.dueDay}/${mkShort(bm)}` : "";
  const dueNow = bm === open && bm <= thisMonth(), cash = cashNow(), missing = rem - cash;
  return `<section class="hero">
    <p class="hero-l">Fatura de ${mkNear(bm)}</p>
    <p class="hero-v num">${fmt(state === "paga" ? total : rem)}</p>
    <p class="hero-tag ${dueNow && missing > 0 ? "bad" : ""}">${[state, state === "paga" ? "" : due].filter(Boolean).join(" · ")}</p>
    <dl class="hero-pair">
      <div><dt>Saldo em conta</dt><dd class="num">${fmt(saldo)}</dd><dd class="sm">${dueNow ? missing > 0 ? `${fmt(cash)} antes das faturas: faltam ${fmt(missing)}` : "cobre a fatura" : "igual ao do Painel"}</dd></div>
      <div><dt>${paid && rem > 0.009 ? "Já pago" : "Total da fatura"}</dt><dd class="num">${fmt(paid && rem > 0.009 ? paid : total)}</dd>${paid && rem > 0.009 ? `<dd class="sm">de ${fmt(total)}</dd>` : ""}</div>
    </dl>
    ${rem > 0.009 ? button("Registrar pagamento", "pay-bill", { data: { bill: bm }, cls: "on-hero" }) : ""}</section>`;
}

function timeline(c, months, open) {
  const max = Math.max(1, ...months.map(m => billTotal(c.id, m))), from = Math.max(0, months.indexOf(open || months.at(-1)) - 2);
  return `<div class="bills" role="group" aria-label="Escolher fatura">${months.map((m, i) => {
    const t = billTotal(c.id, m), paid = billRemaining(c.id, m) <= 0.009;
    return `<button type="button" class="bill ${paid ? "paid" : ""}" data-action="pick-bill" data-bill="${m}" aria-pressed="${m === UI.bill}" ${i === from ? "data-start" : ""} aria-label="Fatura de ${mkNear(m)}: ${fmt(t)}${paid ? ", paga" : ""}">
      <span class="num">${fmtK(t)}</span><i style="height:${Math.max(4, t / max * 56).toFixed(0)}px"></i><b>${mkShort(m)}${paid ? icon("check") : ""}</b></button>`;
  }).join("")}</div>`;
}

function purchases(c, bm) {
  const pays = paymentsOf(c.id, bm), sp = splitOf(c), pre = prepaid(c.id, bm), period = billPeriod(c, bm);
  const item = ({ p, k }) => row({
    ic: catIcon(cat(p.cat)), color: catColor(p.cat), title: esc(p.desc), value: (p.value < 0 ? "+ " : "") + fmt(Math.abs(p.value)), cls: p.value < 0 ? "plus" : "",
    sub: esc(catName(p.cat)), note: p.of > 1 ? `${k} de ${p.of}` : "", action: "edit-entry", data: { kind: "purchase", id: p.id }
  });
  const rows = billByDay(c.id, bm).map(d => `<div class="group-h"><b>${d.date ? dayLabel(d.date) : d.date === null ? "Parcelas de compras anteriores" : "Sem data"}</b><span class="num">${fmt(d.total)}</span></div><div class="rows">${d.items.map(item).join("")}</div>`).join("");
  return card("Compras", (rows ? `${rows}${totalLine("Total da fatura", fmt(billTotal(c.id, bm)))}` : empty("Nenhuma compra nesta fatura."))
    + (sp > 1 ? totalLine(`Sua parte (dividido por ${sp})`, fmt(billTotal(c.id, bm) / sp)) + `<p class="foot">Você paga a fatura inteira e recebe ${fmt(billTotal(c.id, bm) * (sp - 1) / sp)}${c.splitWith ? " de " + esc(c.splitWith) : " dos outros"}.</p>` : "")
    + (pays.length ? `<div class="group-h"><b>Pagamentos</b></div>${pays.map(x => `<div class="line"><span>${fmtDate(x.date)}</span><span class="num">${fmt(x.value)}</span><button type="button" class="icon-btn" data-action="del-payment" data-id="${x.id}" aria-label="Excluir pagamento de ${fmt(x.value)}">${icon("trash")}</button></div>`).join("")}` : "")
    + (pre ? notice("info", `${fmt(pre)} foram pagos antes e contam como gasto do mês em que você pagou. Em ${mkNear(bm)} entra só o que falta.`) : ""),
    { hint: period ? `De ${period}` : "", action: button("Compra", "open-entry", { data: { mode: "form", pay: "card:" + c.id }, cls: "small", ic: "plus" }) });
}

function installments(c, from) {
  const list = S.cardPurchases.filter(p => p.card === c.id && p.of > 1 && lastBill(p) >= from)
    .map(p => ({ p, last: lastBill(p), left: monthDiff(from < p.bill ? p.bill : from, lastBill(p)) + 1 })).sort((a, b) => a.last.localeCompare(b.last));
  return card("Parcelas em andamento", list.length ? `<div class="rows">${list.map(({ p, last, left }) => row({ ic: catIcon(cat(p.cat)), color: catColor(p.cat), title: esc(p.desc), sub: `${left === 1 ? "falta 1" : "faltam " + left} de ${fmt(p.value)} · até ${mkLabel(last)}`, value: fmt(left * p.value), action: "edit-entry", data: { kind: "purchase", id: p.id } })).join("")}</div>${totalLine(`A pagar de ${mkLabel(from)} em diante`, fmt(sum(list, x => x.left * x.p.value)))}` : empty("Nenhuma compra parcelada em andamento."));
}
function aboutCard(c, months) {
  const limit = +c.limit || 0, used = sum(months, m => billRemaining(c.id, m));
  return card("Este cartão", `${limit ? `<div class="duo"><b class="big num">${fmt(limit - used)}</b><span class="muted">livres de ${fmt(limit)}</span></div>${bar(used, limit, { over: true, label: "Limite usado" })}` : ""}
    <p class="foot">${[c.closeDay ? "fecha dia " + c.closeDay : "", c.dueDay ? "vence dia " + c.dueDay : "", c.note ? esc(c.note) : ""].filter(Boolean).join(" · ")}</p>
    <div class="btns">${button("Editar cartão", "edit-card", { data: { id: c.id } })}${button("Outro cartão", "new-card", { ic: "plus" })}</div>`);
}

export function render() {
  if (!cards().length) return card("", empty("Nenhum cartão cadastrado.") + button("Adicionar cartão", "new-card", { cls: "primary", ic: "plus" }));
  if (!cardById(UI.card)) UI.card = cards()[0].id;
  const c = cardById(UI.card), months = billMonths(c.id), open = openBill(c.id);
  if (!months.includes(UI.bill)) UI.bill = open || months.at(-1) || null;
  const tabs = cards().length > 1 ? segmented("pick-card", cards().map(x => [x.id, x.name]), c.id, "Escolher cartão") : "";
  if (!UI.bill) return tabs + card("", empty("Nenhuma compra neste cartão ainda.") + button("Lançar compra", "open-entry", { data: { mode: "form", pay: "card:" + c.id }, cls: "primary", ic: "plus" })) + aboutCard(c, months);
  const ahead = months.filter(m => !open || m > open), future = sum(ahead, m => billRemaining(c.id, m));
  return `${tabs}<div class="cols"><div class="stack">${billHero(c, UI.bill, open)}
      ${card("Faturas", timeline(c, months, open) + (future > 0 ? `<p class="foot">Depois da aberta, já há <b>${fmt(future)}</b> comprometidos até ${mkLabel(ahead.at(-1))}.</p>` : ""))}</div>
    ${purchases(c, UI.bill)}</div>` + more("cartao", () => `<div class="cols">${installments(c, open || thisMonth())}${aboutCard(c, months)}</div>`);
}
// Começa com a fatura aberta à vista, não com a mais antiga
export function mount(root) {
  const start = root.querySelector(".bill[data-start]");
  if (start) start.parentElement.scrollLeft = start.offsetLeft - start.parentElement.offsetLeft;
}

const DAY = v => Math.min(31, Math.max(0, v)) || "";
function cardForm(id) {
  const c = id ? cardById(id) : { name: "", split: 1 };
  const inUse = id && (S.cardPurchases.some(p => p.card === id) || S.cardPayments.some(p => p.card === id));
  formSheet({
    title: id ? "Editar cartão" : "Novo cartão",
    fields: [
      { name: "name", label: "Nome", type: "text", value: c.name, wide: true, required: true, placeholder: "ex.: Nubank" },
      { name: "closeDay", label: "Fecha no dia", type: "int", value: c.closeDay }, { name: "dueDay", label: "Vence no dia", type: "int", value: c.dueDay },
      { name: "limit", label: "Limite (R$)", type: "money", value: c.limit, placeholder: "opcional" }, { name: "split", label: "Dividido entre quantas pessoas", type: "int", value: c.split || 1 },
      { name: "splitWith", label: "Dividido com", type: "text", value: c.splitWith, placeholder: "ex.: amigos", wide: true }, { name: "note", label: "Observação", type: "text", value: c.note, wide: true, placeholder: "para que serve este cartão" }
    ],
    onSave: v => {
      const data = { ...v, closeDay: DAY(v.closeDay), dueDay: DAY(v.dueDay), limit: v.limit || "", split: Math.max(1, v.split) };
      if (id) Object.assign(c, data); else { UI.card = uid(); UI.bill = null; S.cards.push({ id: UI.card, ...data }); }
      commit();
    },
    onDelete: id && !inUse ? () => { snapshot(); S.cards = S.cards.filter(x => x.id !== id); commit(); toast("Cartão excluído", true); } : null
  });
}
function payForm(bm) {
  const c = cardById(UI.card);
  formSheet({
    title: `Pagar fatura de ${mkNear(bm)}`, saveLabel: "Registrar", intro: "Não conta como gasto de novo: as compras já estão contadas.",
    fields: [{ name: "value", label: "Valor pago (R$)", type: "money", value: billRemaining(c.id, bm), required: true }, { name: "date", label: "Data", type: "date", value: today(), required: true }],
    onSave: v => { snapshot(); payBill(c, bm, v.value, v.date); commit(); toast("Pagamento registrado", true); }
  });
}
export const forms = { cardForm, payForm };
