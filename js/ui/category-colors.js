// Cor de cada categoria. A cor segue a categoria, não a posição dela no mês:
// as 8 que mais pesaram nos últimos 12 meses têm cor própria (sempre a mesma), as outras ficam neutras.
import { S } from "../state/store.js";
import { expensesOf } from "../domain/ledger.js";
import { addMonths, monthRange, thisMonth } from "../domain/months.js";

const SLOTS = 8;
let cache = { key: "", rank: [] };
function ranking() {
  const key = [S.savedAt, S.transactions.length, S.cardPurchases.length, thisMonth()].join("|");
  if (cache.key === key) return cache.rank;
  const tot = {};
  for (const mk of monthRange(addMonths(thisMonth(), -11), thisMonth())) for (const t of expensesOf(mk)) tot[t.cat] = (tot[t.cat] || 0) + +t.value;
  cache = { key, rank: Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, SLOTS).map(e => e[0]) };
  return cache.rank;
}
export const catSlot = id => { const i = ranking().indexOf(id); return i < 0 ? SLOTS : i; };
export const catColor = id => { const i = catSlot(id); return i < SLOTS ? `var(--c${i + 1})` : "var(--c-other)"; };
