// Cartão de crédito: compras parceladas, faturas e pagamentos.
// A fatura leva o nome do mês em que é paga, e a compra conta como gasto no mês da fatura.
import { S, uid } from "../state/store.js";
import { ensureCat } from "./categories.js";
import { addMonths, mkLabel, monthDiff, monthRange } from "./months.js";
import { round2, sum } from "./money.js";

export const cards = () => S.cards;
export const cardById = id => cards().find(c => c.id === id);
export const splitOf = card => Math.max(1, Math.round(+card.split || 1));

// Parcela que cai na fatura bm (0 = nenhuma)
export const instIndex = (p, bm) => { const k = p.n + monthDiff(p.bill, bm); return k >= p.n && k <= p.of ? k : 0; };
export const lastBill = p => addMonths(p.bill, p.of - p.n);
export function cardItems(cardId, bm) {
  const out = [];
  for (const p of S.cardPurchases) {
    if (cardId && p.card !== cardId) continue;
    const k = instIndex(p, bm);
    if (k) out.push({ p, k });
  }
  return out;
}
// Os itens da fatura por dia da compra, do mais novo ao mais antigo. Depois, as compras sem data (date "") e as parcelas de compras anteriores (date null).
export function billByDay(cardId, bm) {
  const days = new Map();
  for (const x of cardItems(cardId, bm).sort((a, b) => b.p.value - a.p.value)) {
    const date = x.k > x.p.n ? null : x.p.date || "";
    days.set(date, [...(days.get(date) || []), x]);
  }
  return [...days].map(([date, items]) => ({ date, items, total: sum(items, x => x.p.value) })).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.date === null) - (b.date === null));
}

/* Pagamento feito antes do mês da fatura conta como gasto no mês em que foi pago;
   no mês da fatura entra só o que falta (as compras são reduzidas na mesma proporção). */
const isPrepay = x => x.date && x.date.slice(0, 7) < x.bill;
export const paymentsOf = (cardId, bm) => S.cardPayments.filter(x => x.card === cardId && x.bill === bm);
export const prepaid = (cardId, bm) => sum(paymentsOf(cardId, bm).filter(isPrepay), x => x.value);
export const prepaidIn = mk => sum(S.cardPayments.filter(x => isPrepay(x) && x.date.slice(0, 7) === mk), x => x.value);
const billFactor = (cardId, bm) => { const t = billTotal(cardId, bm), pp = prepaid(cardId, bm); return t > 0 && pp > 0 ? Math.max(0, 1 - pp / t) : 1; };
export function syncPrepayTx() {
  for (const x of S.cardPayments) {
    const t = x.txId && S.transactions.find(y => y.id === x.txId); if (!t) continue;
    const card = cardById(x.card) || {};
    if (isPrepay(x)) { ensureCat("cartoes"); t.cat = "cartoes"; t.sub = "Fatura paga antes"; t.desc = `Fatura ${card.name || ""} de ${mkLabel(x.bill)} (paga antes)`; }
    else if (t.cat === "cartoes" && t.sub === "Fatura paga antes") { t.cat = "fatura"; t.sub = card.name || ""; }
  }
}

// As parcelas de um mês, no mesmo formato de um lançamento comum
export function cardVirtualTx(mk) {
  const f = {};
  return cardItems(null, mk).map(({ p, k }) => ({
    id: "cp_" + p.id + "_" + k, virtual: true, purchaseId: p.id, card: p.card, bill: mk,
    date: mk + "-01", origDate: k === p.n ? p.date : "", value: round2(p.value * (f[p.card] ??= billFactor(p.card, mk))), cat: p.cat, sub: p.sub || "",
    desc: p.desc + (p.of > 1 ? ` (${k}/${p.of})` : ""), method: "Crédito", type: "despesa", hours: 0,
    recId: p.of === 1 ? p.recId : undefined, created: 0
  }));
}
// O que as faturas de um mês já descontaram do saldo sem ter saído da conta
export const unpaidIn = mk => round2(sum(cardVirtualTx(mk), t => t.value) - sum(S.cardPayments.filter(x => x.bill === mk && !isPrepay(x)), x => x.value));
export const cardInstCat = (cid, mk) => sum(cardVirtualTx(mk).filter(t => t.cat === cid && !t.recId), t => t.value);

export const billTotal = (cardId, bm) => sum(cardItems(cardId, bm), x => x.p.value);
export const billPaid = (cardId, bm) => sum(paymentsOf(cardId, bm), x => x.value);
export const billRemaining = (cardId, bm) => Math.max(0, round2(billTotal(cardId, bm) - billPaid(cardId, bm)));
export function billMonths(cardId) {
  const ps = S.cardPurchases.filter(p => p.card === cardId);
  const pays = S.cardPayments.filter(p => p.card === cardId).map(p => p.bill);
  if (!ps.length && !pays.length) return [];
  return monthRange(ps.map(p => p.bill).concat(pays).sort()[0], ps.map(lastBill).concat(pays).sort().at(-1));
}
export const openBill = cardId => billMonths(cardId).find(bm => billRemaining(cardId, bm) > 0.009) || null;

/* Se vence depois do dia de fechamento (ex.: fecha 2, vence 7), a fatura é paga no mesmo mês em que fecha; senão (ex.: fecha 27, vence 3), no mês seguinte. */
const dueOffset = card => (+card.dueDay && +card.dueDay > (+card.closeDay || 31)) ? 0 : 1;
export const defaultBillFor = (card, date) => { const d = +date.slice(8, 10), mk = date.slice(0, 7); return addMonths(mk, (d > (+card.closeDay || 31) ? 1 : 0) + dueOffset(card)); };
export function billPeriod(card, bm) {
  const cd = +card.closeDay; if (!cd) return "";
  const cur = addMonths(bm, -dueOffset(card)), prev = addMonths(cur, -1);
  return `${cd + 1 > 28 && cd >= 28 ? 1 : cd + 1}/${(cd >= 28 ? cur : prev).slice(5)} a ${cd}/${cur.slice(5)}`;
}

export function addPurchase({ card, date, desc, total, of, bill, cat, sub }) {
  const p = { id: uid(), card: card.id, date, desc, value: round2(total / of), n: 1, of, bill: bill || defaultBillFor(card, date), cat, sub: sub || "" };
  S.cardPurchases.push(p);
  return p;
}
export function payBill(card, bm, value, date) {
  ensureCat("fatura");
  const tx = { id: uid(), created: Date.now(), date, value, cat: "fatura", sub: card.name, desc: `Pagamento fatura ${card.name} ${mkLabel(bm)}`, method: "Pix", type: "despesa", hours: 0 };
  S.transactions.push(tx);
  S.cardPayments.push({ id: uid(), card: card.id, bill: bm, date, value, txId: tx.id });
}
export function removePayment(id) {
  const x = S.cardPayments.find(p => p.id === id);
  const t = x && x.txId && S.transactions.find(t => t.id === x.txId);
  if (t && !t.srcId) S.transactions = S.transactions.filter(y => y !== t);
  S.cardPayments = S.cardPayments.filter(p => p.id !== id);
}
// Apagar o lançamento que pagou a fatura apaga também o pagamento, senão a fatura continua como paga
export function removeTransaction(id) {
  S.transactions = S.transactions.filter(t => t.id !== id);
  S.cardPayments = S.cardPayments.filter(x => x.txId !== id);
}

/* Ao importar do Budget: “Cartão” com o mesmo valor de uma fatura detalhada vira pagamento de fatura */
export function matchCardPayments(added) {
  let n = 0;
  for (const t of added) {
    if (t.cat !== "cartoes" || t.sub !== "Fatura do cartão") continue;
    for (const card of cards()) {
      const known = S.cardPayments.find(x => x.card === card.id && !x.txId && Math.abs(x.value - t.value) <= 0.5 && Math.abs(monthDiff(x.date.slice(0, 7), t.date.slice(0, 7))) <= 1);
      const bm = known ? known.bill : billMonths(card.id).find(m => billRemaining(card.id, m) > 0 && Math.abs(billRemaining(card.id, m) - t.value) <= 0.5 && monthDiff(t.date.slice(0, 7), m) >= 0 && monthDiff(t.date.slice(0, 7), m) <= 2);
      if (!bm) continue;
      ensureCat("fatura"); t.cat = "fatura"; t.sub = card.name; t.desc = t.desc || `Pagamento fatura ${card.name} ${mkLabel(bm)}`;
      if (known) known.txId = t.id; else S.cardPayments.push({ id: uid(), card: card.id, bill: bm, date: t.date, value: t.value, txId: t.id });
      n++; break;
    }
  }
  return n;
}
