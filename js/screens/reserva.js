// Reserva: cofrinhos e investimentos, com rendimento estimado pelo CDI.
import { S, commit, snapshot, uid } from "../state/store.js";
import { button, card, empty, esc, row } from "../ui/html.js";
import { icon } from "../ui/icons.js";
import { formSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, num } from "../domain/money.js";
import { mkNear } from "../domain/months.js";
import { planned } from "../domain/ledger.js";
import { reserveAvgPct, reserveTotal, reserveYield, yieldMonth } from "../domain/savings.js";

export function renderReserve(mk) {
  const total = reserveTotal(), y = reserveYield(), cost = planned(mk, "despesa");
  const list = S.reserve.slice().sort((a, b) => b.balance - a.balance);
  return `<div class="cols"><section class="hero"><p class="hero-l">Total guardado</p><p class="hero-v num">${fmt(total)}</p>
      ${cost ? `<p class="hero-tag">paga ${num(total / cost)} meses de gastos</p>` : ""}
      <dl class="hero-pair"><div><dt>Rende por mês</dt><dd class="num">${fmt(y)}</dd><dd class="sm">estimado, antes do imposto</dd></div>
        <div><dt>Rendimento médio</dt><dd class="num">${num(reserveAvgPct())}%</dd><dd class="sm">do CDI</dd></div></dl></section>
    ${card("Onde está", list.length ? `<div class="rows">${list.map(r => row({ ic: icon("piggy"), color: "var(--good)", title: esc(r.name), sub: [r.inst ? esc(r.inst) : "", num(r.pct) + "% do CDI"].filter(Boolean).join(" · "), value: fmt(r.balance), note: `+ ${fmt(yieldMonth(r))}/mês`, action: "edit-res", data: { id: r.id } })).join("")}</div>` : empty("Nenhum cofrinho ainda."),
      { action: button("Cofrinho", "new-res", { cls: "small", ic: "plus" }), hint: "Toque num cofrinho para atualizar o saldo." })}</div>
    ${card("Conta do rendimento", `<p>Uso o CDI de <b>${num(S.config.cdi, 2)}% ao ano</b> e o percentual de cada cofrinho. Meses de gastos: total guardado dividido pelo orçamento de ${mkNear(mk)}, ${fmt(cost)}.</p><div class="btns">${button("Mudar o CDI", "edit-cdi")}</div>`)}`;
}

function reserveForm(id) {
  const r = id ? S.reserve.find(x => x.id === id) : { name: "", inst: "", balance: 0, pct: 100 };
  formSheet({
    title: id ? "Atualizar cofrinho" : "Novo cofrinho",
    fields: [
      { name: "balance", label: "Saldo (R$)", type: "money", value: r.balance }, { name: "pct", label: "Quanto rende (% do CDI)", type: "money", value: r.pct },
      { name: "name", label: "Nome", type: "text", value: r.name, wide: true, required: true }, { name: "inst", label: "Instituição", type: "text", value: r.inst, wide: true }
    ],
    onSave: v => { if (id) Object.assign(r, v); else S.reserve.push({ id: uid(), ...v }); commit(); },
    onDelete: id ? () => { snapshot(); S.reserve = S.reserve.filter(x => x.id !== id); commit(); toast("Cofrinho excluído", true); } : null
  });
}
function cdiForm() {
  formSheet({ title: "CDI anual", fields: [{ name: "cdi", label: "CDI (% ao ano)", type: "money", value: S.config.cdi, required: true, wide: true }], onSave: v => { S.config.cdi = v.cdi; commit(); } });
}
export const forms = { reserveForm, cdiForm };
