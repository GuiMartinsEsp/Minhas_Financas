// Cofrinhos (reserva) e metas.
import { S } from "../state/store.js";
import { sum } from "./money.js";

// Rendimento estimado, bruto, a partir do CDI anual informado em config.cdi
export const monthlyRate = p => Math.pow(1 + (+S.config.cdi || 0) / 100 * (+p || 0) / 100, 1 / 12) - 1;
export const yieldMonth = r => (+r.balance || 0) * monthlyRate(r.pct);
export const yieldYear = r => (+r.balance || 0) * (Math.pow(1 + monthlyRate(r.pct), 12) - 1);
export const reserveTotal = () => sum(S.reserve, r => r.balance);
export const reserveYield = () => sum(S.reserve, yieldMonth);
export const reserveAvgPct = () => { const t = reserveTotal(); return t ? sum(S.reserve, r => (+r.balance || 0) * (+r.pct || 0)) / t : 0; };

export const goalSaved = g => g.linkReserve ? reserveTotal() : (+g.saved || 0) + sum(g.contributions || [], c => c.value);
export const goalMonthly = (g, mk) => {
  const m = +g.monthly || 0;
  if (!m || (g.start && mk < g.start) || (g.deadline && mk > g.deadline)) return 0;
  return +g.target && goalSaved(g) >= +g.target ? 0 : m;
};
export const goalsMonthly = mk => sum(S.goals, g => goalMonthly(g, mk));
