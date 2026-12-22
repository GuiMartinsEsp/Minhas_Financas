// Importa a exportação do app Budget e a planilha "Orçamento mensal". Reimportar não duplica: cada linha tem um srcId.
import { S, uid } from "../state/store.js";
import { ensureCat, rememberSub } from "../domain/categories.js";
import { matchCardPayments } from "../domain/credit-card.js";
import { isActive } from "../domain/ledger.js";
import { today } from "../domain/months.js";
import { round2 } from "../domain/money.js";
import { mapBudget, mapOrc } from "./category-mapping.js";
import { readXlsx } from "./xlsx-reader.js";

const serialToISO = v => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)); return d.toISOString().slice(0, 10); };
export async function importXlsxFile(file) {
  const x = await readXlsx(await file.arrayBuffer()), recs = [], f = file.name;
  if (x.names.includes("Records")) {
    const rows = await x.read("Records"), h = rows[0] || [], ix = k => h.indexOf(k);
    for (const r of rows.slice(1)) {
      if (!r) continue;
      const g = k => r[ix(k)];
      recs.push({ s: "b", f, u: g("source_uid"), t: g("record_type") === "income" ? "i" : "e", c: g("category_name") || "", sb: g("subcategory_name") || "", a: +g("original_amount"), d: String(g("Data") || "").slice(0, 10), n: String(g("note") || "").trim() });
    }
  } else if (x.names.includes("Transações")) {
    const rows = await x.read("Transações"), hi = rows.findIndex(r => r && r[1] === "Data" && r[2] === "Valor");
    for (const r of rows.slice(hi + 1)) {
      if (!r) continue;
      for (const [t, b] of [["e", 1], ["i", 6]]) {
        const d = r[b], v = r[b + 1], ds = r[b + 2], c = r[b + 3];
        if (typeof v === "number" && v > 0) recs.push({ s: "o", f, t, d: typeof d === "number" ? serialToISO(d) : "", a: v, ds: String(ds ?? "").trim(), c: String(c ?? "").trim() });
      }
    }
  } else throw new Error("formato de planilha não reconhecido");
  return importRaw(recs);
}
function srcKey(r, counts) {
  if (r.s === "b") return "b|" + r.u;
  const base = ["o", r.t, r.d || "", (+r.a).toFixed(2), (r.ds || "").trim(), (r.c || "").trim()].join("|");
  counts[base] = (counts[base] || 0) + 1;
  return base + "#" + counts[base];
}
function importRaw(records) {
  const have = new Set(S.transactions.filter(t => t.srcId).map(t => t.srcId));
  const counts = {}, added = [];
  const orcMonths = records.filter(r => r.s === "o" && r.d).map(r => r.d.slice(0, 7));
  const orcDefault = orcMonths.sort((a, b) => orcMonths.filter(x => x === b).length - orcMonths.filter(x => x === a).length)[0];
  let skipped = 0;
  for (const r of records) {
    const srcId = srcKey(r, counts);
    if (have.has(srcId)) { skipped++; continue; }
    if (!(+r.a > 0)) continue;
    if (r.s === "b" && r.d) {
      const twin = S.transactions.find(t => !t.srcId && !t.virtual && t.awaitSrc && t.date === r.d && Math.abs(t.value - +r.a) < 0.005 && t.type === (r.t === "i" ? "receita" : "despesa"));
      if (twin) { twin.srcId = srcId; delete twin.awaitSrc; have.add(srcId); skipped++; continue; }
    }
    const m = r.s === "b" ? mapBudget(r) : mapOrc(r);
    ensureCat(m.cat); rememberSub(m.cat, m.sub);
    const date = r.d || ((orcDefault || today().slice(0, 7)) + "-01");
    const tx = { id: uid(), created: Date.now(), srcId, batch: r.f, date, value: round2(+r.a), cat: m.cat, sub: m.sub || "", desc: m.desc || "", method: m.method || "", type: r.t === "i" ? "receita" : "despesa", hours: 0 };
    S.transactions.push(tx); added.push(tx); have.add(srcId);
  }
  linkRecurring(added);
  matchCardPayments(added);
  return { added: added.length, skipped };
}
function linkRecurring(added) {
  const months = [...new Set(added.map(t => t.date.slice(0, 7)))];
  for (const mk of months) {
    const pool = added.filter(t => t.date.slice(0, 7) === mk);
    for (const r of S.recurring.filter(x => isActive(x, mk)).sort((a, b) => b.value - a.value)) {
      if (S.transactions.some(t => t.recId === r.id && t.srcId && t.date.slice(0, 7) === mk)) continue;
      const cand = pool.filter(t => !t.recId && t.type === r.type && t.cat === r.cat && (
        (t.sub === r.sub && Math.abs(t.value - r.value) <= 0.25 * r.value) ||
        ((!t.sub || t.sub === "Fatura do cartão") && Math.abs(t.value - r.value) <= 0.1 * r.value)))
        .sort((a, b) => Math.abs(a.value - r.value) - Math.abs(b.value - r.value));
      if (!cand.length) continue;
      S.transactions = S.transactions.filter(t => !(t.recId === r.id && !t.srcId && t.date.slice(0, 7) === mk));
      cand[0].recId = r.id; if (!cand[0].desc) cand[0].desc = r.name;
    }
  }
}
// Lotes já importados: quantos lançamentos e de quando a quando
export function batches() {
  const m = {};
  for (const t of S.transactions) {
    if (!t.batch) continue;
    const b = m[t.batch] = m[t.batch] || { n: 0, min: t.date, max: t.date };
    b.n++; if (t.date < b.min) b.min = t.date; if (t.date > b.max) b.max = t.date;
  }
  return m;
}
