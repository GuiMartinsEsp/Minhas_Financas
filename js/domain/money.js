// Dinheiro e números no formato brasileiro.
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const round2 = v => Math.round(v * 100) / 100;
export const fmt = v => BRL.format(round2(+v || 0));
export const fmtK = v => { const a = Math.abs(v); return (v < 0 ? "−" : "") + (a >= 1000 ? (a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : String(Math.round(a))); };
export const pct = v => (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + "%";
export const num = (v, d = 1) => (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: d });
export const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (+f(x) || 0), 0);

// "1.234,56", "1234.56", "R$ 80" e "1.200" (mil e duzentos) viram número; o que não der vira 0.
export const parseNum = v => {
  const t = String(v ?? "").trim().replace(/[^\d.,-]/g, "");
  const s = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t;
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
};
// Número → texto de campo editável ("63,90"); zero vira campo vazio. Sem ponto de milhar: apagar um dígito de "2.500" viraria 2,50.
export const toField = v => { const n = round2(+v || 0); return !n ? "" : (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace(".", ","); };
