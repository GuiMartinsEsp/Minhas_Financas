// Dias de Uber: quanto sobra depois de combustível e manutenção.
import { S } from "../state/store.js";
import { fmtDate, isoDay, parseDay } from "./months.js";

const MAINT = 0.2; // manutenção = 20% do combustível (regra do dono do app)
export const uberCalc = d => {
  const gross = +d.gross || 0, extras = +d.extras || 0, km = +d.km || 0, kml = +d.kml || 0, price = +d.price || 0, hours = +d.hours || 0;
  const liters = kml > 0 ? km / kml : 0, fuel = liters * price, maint = fuel * MAINT, net = gross + extras - fuel - maint;
  return { gross, extras, km, kml, price, hours, liters, fuel, maint, net, perHour: hours > 0 ? net / hours : 0, share: gross + extras > 0 ? net / (gross + extras) : 0 };
};
const TOTALS = ["gross", "extras", "fuel", "maint", "net", "hours", "km", "liters"];
export const uberTotal = list => {
  const t = { n: list.length }; for (const k of TOTALS) t[k] = 0;
  for (const d of list) { const c = uberCalc(d); for (const k of TOTALS) t[k] += c[k]; }
  return t;
};
export const uberDays = () => S.uber.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));

// Semana de segunda a domingo, identificada pela segunda-feira
export const weekOf = ds => { const d = parseDay(ds); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoDay(d); };
export const weekLabel = k => { const b = parseDay(k); b.setDate(b.getDate() + 6); return `${fmtDate(k)} a ${fmtDate(isoDay(b))}`; };
export function uberWeeks(list) {
  const m = new Map();
  for (const d of list) { const k = weekOf(d.date); if (!m.has(k)) m.set(k, []); m.get(k).push(d); }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}
