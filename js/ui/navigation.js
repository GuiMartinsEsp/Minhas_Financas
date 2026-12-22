// Trocar de aba, subaba e mês. Quem desenha a tela se registra em onNavigate().
import { UI } from "../state/ui.js";

let redraw = () => {};
export const onNavigate = fn => { redraw = fn; };
export function goTo(tab, { sub = null } = {}) {
  UI.tab = tab;
  if (sub) UI.sub[tab] = sub;
  redraw(); scrollTo(0, 0);
}
export function setMonth(mk) {
  if (!/^\d{4}-\d{2}$/.test(mk)) return;
  UI.month = mk; UI.txShown = 40;
  redraw();
}
