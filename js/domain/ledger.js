// As contas do mês: o que entrou, saiu, foi guardado e estava planejado.
import { S } from "../state/store.js";
import { excludedIds, notCounted, savingIds } from "./categories.js";
import { cardInstCat, cardVirtualTx, prepaidIn, unpaidIn } from "./credit-card.js";
import { addMonths, monthDiff, monthRange, thisMonth } from "./months.js";
import { round2, sum } from "./money.js";
import { QK_NORM } from "./quick-entry.js";

export const isActive = (r, mk) => (!r.start || mk >= r.start) && (!r.end || mk <= r.end);
export const txMonth = mk => S.transactions.filter(t => t.date && t.date.slice(0, 7) === mk).concat(cardVirtualTx(mk));
export const recOfCat = (cid, mk) => S.recurring.filter(r => r.cat === cid && isActive(r, mk));

// Realizado
export const expensesOf = mk => { const ex = excludedIds(); return txMonth(mk).filter(t => t.type === "despesa" && !ex.has(t.cat)); };
export const actual = (mk, type) => { const ex = excludedIds(); return sum(txMonth(mk).filter(t => t.type === type && !ex.has(t.cat)), t => t.value); };
export const actualCat = (cid, mk) => sum(txMonth(mk).filter(t => t.cat === cid), t => t.value);
export const invested = mk => { const sv = savingIds(); return sum(txMonth(mk).filter(t => sv.has(t.cat)), t => t.value); };

// Desde este mês o saldo já começa com o que sobrou (ou faltou) no anterior. O histórico de antes fica como estava.
const CARRY_FROM = "2027-01";
// "Mês passado" lançado à mão (receita, ou despesa se faltou) vale no lugar da sobra automática, para não contar em dobro
const isManualCarry = t => [t.desc, t.sub].some(x => /^((sobra|saldo)( d[oe])? )?mes passado$/.test(QK_NORM(x).trim()));
const carries = mk => mk >= CARRY_FROM && !(mk <= thisMonth() && txMonth(mk).some(isManualCarry));
export const carried = mk => carries(mk) ? saldoMes(addMonths(mk, -1)) : 0;
// Saldo do mês = veio do anterior + entrou − gastos − aportes nos cofrinhos (mês futuro: pelo plano). É o mesmo número no Painel e no Cartão.
export const saldoMes = (mk = thisMonth()) => carried(mk) + (mk > thisMonth() ? planned(mk, "receita") - planned(mk, "despesa") : actual(mk, "receita") - actual(mk, "despesa") - invested(mk));
// Dinheiro na conta hoje. O saldo já desconta as faturas em aberto; para saber se dá para pagá-las, elas voltam.
const unpaid = mk => unpaidIn(mk) + (carries(mk) ? unpaid(addMonths(mk, -1)) : 0);
export const cashNow = () => round2(saldoMes() + unpaid(thisMonth()));

// Planejado = contas fixas + o maior entre o limite da categoria e o que já está nas faturas do cartão
export const plannedCat = (c, mk) => sum(recOfCat(c.id, mk), r => r.value) + Math.max(+c.extra || 0, cardInstCat(c.id, mk)) + (c.id === "cartoes" ? prepaidIn(mk) : 0);
export const planned = (mk, type, filt = () => true) => sum(S.categories.filter(c => c.type === type && !notCounted(c) && filt(c)), c => plannedCat(c, mk));

// Gastos do mês por categoria (maior primeiro), com as subcategorias dentro
export function expensesByCategory(mk) {
  const groups = new Map();
  for (const t of expensesOf(mk)) {
    if (!groups.has(t.cat)) groups.set(t.cat, { cat: t.cat, total: 0, subs: new Map() });
    const g = groups.get(t.cat), sub = t.sub || "Sem subcategoria";
    g.total += +t.value; g.subs.set(sub, (g.subs.get(sub) || 0) + +t.value);
  }
  return [...groups.values()].map(g => ({ ...g, subs: [...g.subs].sort((a, b) => b[1] - a[1]) })).sort((a, b) => b.total - a.total);
}

export const monthsWithTx = () => [...new Set(S.transactions.filter(t => t.date).map(t => t.date.slice(0, 7)))].sort();
// Até 12 meses corridos terminando em mk, a partir do primeiro lançamento
export function historyMonths(mk) {
  const first = monthsWithTx()[0];
  if (!first || first > mk) return [];
  return monthRange(monthDiff(first, mk) > 11 ? addMonths(mk, -11) : first, mk);
}

// Compromissos do mês (contas fixas e receitas fixas) e quais já foram marcados
export const paidRecIds = mk => new Set(txMonth(mk).filter(t => t.recId).map(t => t.recId));
export const recurringOf = (mk, type) => S.recurring.filter(r => r.type === type && isActive(r, mk)).sort((a, b) => b.value - a.value);
