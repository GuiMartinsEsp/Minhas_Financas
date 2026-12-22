import { $ } from "./html.js";

export function showTip(e, html) {
  const t = $("#tooltip"); t.innerHTML = html; t.hidden = false;
  const w = t.offsetWidth, h = t.offsetHeight, x = e.clientX + 14 + w > innerWidth - 8 ? e.clientX - w - 14 : e.clientX + 14;
  t.style.left = Math.max(8, x) + "px";
  t.style.top = Math.max(8, e.clientY - h - 14) + "px";
}
export function hideTip() { $("#tooltip").hidden = true; }
document.addEventListener("scroll", () => { const t = $("#tooltip"); if (t && !t.hidden) hideTip(); }, { passive: true });
