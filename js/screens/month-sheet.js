// Escolher o mês numa grade. Os meses com lançamentos aparecem marcados.
import { UI } from "../state/ui.js";
import { monthsWithTx } from "../domain/ledger.js";
import { MESES, mkLong, thisMonth } from "../domain/months.js";
import { button } from "../ui/html.js";
import { icon } from "../ui/icons.js";
import { openSheet } from "../ui/sheet.js";

export function openMonths(year = +UI.month.slice(0, 4)) {
  const used = new Set(monthsWithTx()), now = thisMonth();
  const cells = MESES.map((m, i) => { const mk = `${year}-${String(i + 1).padStart(2, "0")}`; return `<button type="button" data-action="set-month" data-v="${mk}" aria-pressed="${mk === UI.month}" aria-label="${mkLong(mk)}" class="${used.has(mk) ? "used" : ""} ${mk === now ? "now" : ""}">${m}</button>`; }).join("");
  const step = (n, ic, label) => `<button type="button" class="icon-btn" data-action="month-year" data-v="${year + n}" aria-label="${label}">${icon(ic)}</button>`;
  openSheet("Escolher mês", `<div class="year">${step(-1, "left", "Ano anterior")}<b>${year}</b>${step(1, "right", "Próximo ano")}</div><div class="months">${cells}</div>`,
    { cls: "small", foot: UI.month === now ? "" : button("Voltar para este mês", "set-month", { data: { v: now }, cls: "primary" }) });
}
