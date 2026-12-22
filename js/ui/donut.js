// Rosca com pedaços arredondados. O tamanho de cada pedaço é proporcional ao valor, mesmo os pequenos.
import { fmt, pct, sum } from "../domain/money.js";
import { esc } from "./html.js";

const C = 100, OUT = 92, IN = 70, GAP = 2.4; // no viewBox de 200
const at = (r, a) => `${(C + r * Math.sin(a)).toFixed(2)},${(C - r * Math.cos(a)).toFixed(2)}`;

function slice(a0, a1, color, tip) {
  const mid = (OUT + IN) / 2, len = (a1 - a0) * mid - GAP, r = Math.max(0.4, Math.min(7, len / 2 - 0.2));
  const pad = (GAP / 2 + r) / mid, b0 = a0 + pad, b1 = Math.max(b0 + 0.001, a1 - pad), o = OUT - r, i = IN + r, big = b1 - b0 > Math.PI ? 1 : 0;
  return `<path d="M${at(o, b0)}A${o},${o} 0 ${big} 1 ${at(o, b1)}L${at(i, b1)}A${i},${i} 0 ${big} 0 ${at(i, b0)}Z" style="fill:${color};stroke:${color}" stroke-width="${(2 * r).toFixed(2)}" stroke-linejoin="round"><title>${tip}</title></path>`;
}
export function donut(segs, { label, value, note = "", bad = false }) {
  const list = segs.filter(s => s.value > 0.004), total = sum(list, s => s.value) || 1;
  let a = 0;
  const parts = list.length === 1
    ? `<circle cx="${C}" cy="${C}" r="${(OUT + IN) / 2}" fill="none" style="stroke:${list[0].color}" stroke-width="${OUT - IN}"/>`
    : list.map(s => { const from = a; a += s.value / total * 2 * Math.PI; return slice(from, a, s.color, `${esc(s.name)}: ${fmt(s.value)} (${pct(s.value / total)})`); }).join("");
  return `<div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="${esc(label)}: ${esc(value)}">${parts}</svg>
    <div class="donut-c"><span>${esc(label)}</span><b class="num ${bad ? "neg" : ""}">${esc(value)}</b>${note ? `<span>${note}</span>` : ""}</div></div>`;
}
