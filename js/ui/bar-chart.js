// Gráfico de barras por mês (1 ou 2 séries, valores positivos ou negativos), desenhado na largura real da tela.
import { fmtK, fmt } from "../domain/money.js";
import { mkLong, mkShort } from "../domain/months.js";
import { esc } from "./html.js";
import { hideTip, showTip } from "./tooltip.js";

function niceTicks(lo, hi, n) {
  const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
  const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(Math.round(t));
  return out;
}
function column(x, w, y0, y1, color) {
  const h = Math.abs(y1 - y0); if (h < 0.5) return "";
  const r = Math.min(4, h, w / 2), s = y1 < y0 ? 1 : -1; // ponta arredondada, base reta no zero
  return `<path d="M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + s * r}V${y0}Z" style="fill:${color}"/>`;
}
/* data: [{ mk, values: [n, …], tip: [[rótulo, valor], …] }]
   colors: função (valor, série) → cor · average: linha tracejada · onPick: toque no mês */
export function drawBars(el, { data, colors, label, selected, average = 0, onPick = null }) {
  const W = Math.max(260, el.clientWidth), H = W < 560 ? 210 : 250, L = 46, R = 4, T = 24, B = 26;
  const vals = data.flatMap(d => d.values), top = Math.max(0, average, ...vals), low = Math.min(0, ...vals), span = (top - low) || 100;
  const hi = top + span * 0.08, lo = low < 0 ? low - span * 0.08 : 0;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B), y0 = y(0), slot = (W - L - R) / data.length;
  const n = data[0].values.length, bw = Math.min(n > 1 ? 18 : 34, (slot - (n > 1 ? 6 : 8)) / n), skip = Math.ceil(34 / slot), sel = data.findIndex(d => d.mk === selected);
  let s = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(label)}">`;
  for (const t of niceTicks(lo, hi, 4)) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${fmtK(t)}</text>`;
  const middle = i => L + slot * (i + 0.5), end = data.length - 1;
  data.forEach((d, i) => {
    const x = middle(i) - (bw * n + 2 * (n - 1)) / 2, on = i === sel;
    s += `<g class="${sel >= 0 && !on ? "dim" : ""}">${d.values.map((v, k) => column(x + k * (bw + 2), bw, y0, y(v), colors(v, k))).join("")}</g>`;
  });
  if (average) s += `<line class="avg" x1="${L}" x2="${W - R}" y1="${y(average)}" y2="${y(average)}"/>`;
  data.forEach((d, i) => {
    const mid = middle(i), on = i === sel;
    if (on && n === 1) { const v = d.values[0]; s += `<text class="lbl" x="${Math.min(W - R - 24, Math.max(L + 20, mid))}" y="${v >= 0 ? y(v) - 7 : y(v) + 15}" text-anchor="middle">${fmtK(v)}</text>`; }
    const near = sel >= 0 && !on && Math.abs(i - sel) < skip;
    if (on || (!near && (end - i) % skip === 0)) s += `<text class="${on ? "lbl" : ""}" x="${mid}" y="${H - 8}" text-anchor="middle">${mkShort(d.mk)}${d.mk.endsWith("-01") && slot > 44 ? "/" + d.mk.slice(2, 4) : ""}</text>`;
  });
  s += `<line class="zero" x1="${L}" x2="${W - R}" y1="${y0}" y2="${y0}"/>`;
  data.forEach((d, i) => { s += `<rect class="hit" x="${L + slot * i}" y="0" width="${slot}" height="${H}" data-i="${i}" ${onPick ? `role="button" tabindex="0" aria-label="${mkLong(d.mk)}: ${esc(d.tip.map(([l, v]) => l + " " + fmt(v)).join(", "))}"` : ""}/>`; });
  el.innerHTML = s + "</svg>";
  el.querySelectorAll(".hit").forEach(h => {
    const d = data[+h.dataset.i];
    const tip = e => showTip(e, `<b>${mkLong(d.mk)}</b>${d.tip.map(([l, v]) => `<div><span>${esc(l)}</span><span class="num">${fmt(v)}</span></div>`).join("")}`);
    h.addEventListener("pointermove", e => { if (e.pointerType === "mouse") tip(e); });
    h.addEventListener("pointerleave", hideTip);
    const pick = e => { if (onPick) { hideTip(); onPick(d.mk); } else tip(e); };
    h.addEventListener("click", pick);
    h.addEventListener("keydown", e => { if (e.key === "Enter" && onPick) pick(e); });
  });
}
export const legend = items => `<div class="legend">${items.map(([color, text, dashed]) => `<span><i class="${dashed ? "dash" : ""}" style="--c:${color}"></i>${text}</span>`).join("")}</div>`;
export const tableView = (heads, rows) => `<details class="as-table"><summary>Ver em tabela</summary><div class="scroll"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td class="num">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
