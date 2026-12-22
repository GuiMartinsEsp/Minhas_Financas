// Metas: quanto guardar por mês e quanto já foi guardado para cada objetivo.
import { S, commit, snapshot, uid } from "../state/store.js";
import { UI } from "../state/ui.js";
import { bar, button, card, empty, esc } from "../ui/html.js";
import { icon } from "../ui/icons.js";
import { formSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, pct } from "../domain/money.js";
import { fmtDate, mkLabel, monthDiff, today } from "../domain/months.js";
import { goalSaved, goalsMonthly } from "../domain/savings.js";

function goalCard(g, mk) {
  const saved = goalSaved(g), target = +g.target || 0, left = Math.max(0, target - saved), monthly = +g.monthly || 0, done = target && saved >= target;
  const months = g.deadline ? monthDiff(mk, g.deadline) + 1 : 0;
  const facts = [monthly ? fmt(monthly) + " por mês" : "", g.deadline ? "prazo " + mkLabel(g.deadline) : "", g.linkReserve ? "usa o total da Reserva" : ""].filter(Boolean).join(" · ") || "Sem prazo";
  let status = "";
  if (done) status = "Meta atingida!";
  else if (target && monthly) status = `Faltam ${fmt(left)}, cerca de ${Math.ceil(left / monthly)} ${Math.ceil(left / monthly) === 1 ? "mês" : "meses"} nesse ritmo.`;
  else if (target && g.deadline) status = months > 0 ? `Faltam ${fmt(left)}: guarde ${fmt(left / months)} por mês para chegar no prazo.` : `Faltam ${fmt(left)} e o prazo já passou.`;
  else if (target) status = `Faltam ${fmt(left)}.`;
  const last = (g.contributions || []).slice(-3).reverse().map(c => `${fmtDate(c.date)} ${fmt(c.value)}`).join(" · ");
  return card(esc(g.name), `<p class="hint">${facts}</p><div class="duo"><b class="big num">${fmt(saved)}</b><span class="muted">${target ? "de " + fmt(target) : "guardados"}</span>${target ? `<span class="end">${pct(Math.min(1, saved / target))}</span>` : ""}</div>
    ${target ? bar(saved, target, { label: "Progresso de " + g.name }) : ""}${status ? `<p class="foot">${status}</p>` : ""}${g.note ? `<p class="foot">${esc(g.note)}</p>` : ""}${last ? `<p class="foot">Últimos: ${last}</p>` : ""}
    ${g.linkReserve ? "" : `<div class="btns">${button(monthly ? `Guardar ${fmt(monthly)}` : "Registrar valor", "contribute", { data: { id: g.id }, ic: "plus" })}</div>`}`,
    { action: `<button type="button" class="icon-btn" data-action="edit-goal" data-id="${g.id}" aria-label="Editar meta ${esc(g.name)}">${icon("edit")}</button>` });
}
export function renderGoals(mk) {
  const monthly = goalsMonthly(mk);
  return `<div class="lead"><p>${monthly ? `Você separa <b>${fmt(monthly)}</b> por mês para as metas. Esse valor já entra no Orçamento.` : "Defina um objetivo e quanto quer guardar por mês."}</p>${button("Nova meta", "new-goal", { cls: "primary", ic: "plus" })}</div>`
    + (S.goals.length ? `<div class="cols">${S.goals.map(g => goalCard(g, mk)).join("")}</div>` : card("", empty("Nenhuma meta ainda.")));
}

function goalForm(id) {
  const g = id ? S.goals.find(x => x.id === id) : { name: "", contributions: [], start: UI.month };
  formSheet({
    title: id ? "Editar meta" : "Nova meta",
    fields: [
      { name: "name", label: "Nome", type: "text", value: g.name, wide: true, required: true, placeholder: "ex.: Viagem, trocar de carro" },
      { name: "monthly", label: "Guardar por mês (R$)", type: "money", value: g.monthly, placeholder: "opcional" }, { name: "target", label: "Valor final (R$)", type: "money", value: g.target, placeholder: "opcional" },
      { name: "saved", label: "Já guardado (R$)", type: "money", value: g.saved, hint: "Fora os valores registrados depois." }, { name: "deadline", label: "Prazo", type: "month", value: g.deadline },
      { name: "note", label: "Observação", type: "text", value: g.note, wide: true }, { name: "linkReserve", label: "Usar o total da Reserva como valor guardado", type: "check", value: g.linkReserve }
    ],
    onSave: v => { const data = { ...v, deadline: v.deadline || "", start: g.start || UI.month }; if (id) Object.assign(g, data); else S.goals.push({ id: uid(), contributions: [], ...data }); commit(); },
    onDelete: id ? () => { snapshot(); S.goals = S.goals.filter(x => x.id !== id); commit(); toast("Meta excluída", true); } : null
  });
}
function contributionForm(id) {
  const g = S.goals.find(x => x.id === id);
  formSheet({
    title: `Guardar em ${esc(g.name)}`, saveLabel: "Registrar", intro: "Use valor negativo para registrar uma retirada.",
    fields: [{ name: "value", label: "Valor (R$)", type: "money", value: g.monthly, required: true }, { name: "date", label: "Data", type: "date", value: today(), required: true }],
    onSave: v => { snapshot(); (g.contributions = g.contributions || []).push({ date: v.date, value: v.value }); commit(); toast("Registrado em " + g.name, true); }
  });
}
export const forms = { goalForm, contributionForm };
