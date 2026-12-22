// Calcular (e salvar) um dia de Uber: o resultado aparece enquanto você digita.
import { S, commit, snapshot, uid } from "../state/store.js";
import { $, esc } from "../ui/html.js";
import { closeSheet, field, showError } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, num, parseNum, pct } from "../domain/money.js";
import { today } from "../domain/months.js";
import { uberCalc, uberDays } from "../domain/uber.js";

const NUMS = ["gross", "km", "kml", "price", "hours", "extras"];
const read = f => ({ date: f.date.value || today(), ...Object.fromEntries(NUMS.map(k => [k, parseNum(f[k].value)])) });

function result(d) {
  const c = uberCalc(d);
  if (!d.gross && !d.km) return `<p class="empty">Preencha quanto entrou e os km para ver quanto sobrou.</p>`;
  const line = (label, v, small = "") => `<div><span>${label}${small ? `<small>${small}</small>` : ""}</span><b class="num">${v}</b></div>`;
  return `<div class="uber-net"><span>Sobrou</span><b class="num ${c.net < 0 ? "neg" : ""}">${fmt(c.net)}</b><span>${[c.gross + c.extras > 0 ? pct(c.share) + " do que entrou" : "", c.hours ? fmt(c.perHour) + " por hora" : ""].filter(Boolean).join(" · ")}</span></div>
    <div class="uber-lines">${line("Entrou", fmt(c.gross + c.extras), c.extras ? `${fmt(c.extras)} de gorjetas e extras` : "")}
      ${line("Combustível", "− " + fmt(c.fuel), c.liters ? `${num(c.km)} km ÷ ${num(c.kml)} km/l = ${num(c.liters)} L` : "")}${line("Manutenção", "− " + fmt(c.maint), "20% do combustível")}</div>
    ${c.km && (!c.kml || !c.price) ? `<p class="st over">Falta o km/l ou o preço do litro para calcular o combustível.</p>` : ""}`;
}

export const uberEntry = {
  render({ edit }) {
    const last = uberDays()[0] || {}, d = edit ? S.uber.find(x => x.id === edit.id) : { date: today(), kml: last.kml, price: last.price };
    const money = (name, label, extra = {}) => field({ name, label, type: "money", value: d[name], placeholder: "0", ...extra });
    return {
      title: edit ? "Corrigir dia de Uber" : "Lançar",
      body: `<form id="uber-form" novalidate><div class="fields">
        ${money("gross", "Quanto entrou (R$)")}${money("km", "Km rodados")}${money("kml", "Km por litro")}${money("price", "Preço do litro (R$)")}
        ${money("hours", "Horas rodando", { placeholder: "opcional" })}${money("extras", "Gorjetas e extras (R$)", { placeholder: "opcional" })}${field({ name: "date", label: "Dia", type: "date", value: d.date, wide: true })}</div>
        <div class="uber-res" id="uber-res" aria-live="polite">${result(d)}</div><p class="form-err" role="alert" hidden></p></form>`,
      foot: `${edit ? `<button type="button" class="btn danger" data-action="delete-entry" data-kind="uber" data-id="${esc(edit.id)}">Excluir</button>` : ""}<button type="submit" form="uber-form" class="btn primary">${edit ? "Salvar" : "Salvar dia"}</button>`
    };
  },
  mount(body, sheet, { edit }) {
    const form = $("#uber-form", body);
    form.addEventListener("input", () => { $("#uber-res", form).innerHTML = result(read(form.elements)); });
    form.addEventListener("submit", e => {
      e.preventDefault();
      const d = read(form.elements);
      if (!d.gross && !d.km) { showError(form, "Preencha pelo menos quanto entrou."); return; }
      const day = edit && S.uber.find(x => x.id === edit.id);
      if (edit && !day) { showError(form, "Este dia foi apagado em outro aparelho."); return; }
      snapshot();
      if (day) Object.assign(day, d); else S.uber.push({ id: uid(), created: Date.now(), ...d });
      closeSheet(); commit(); toast(edit ? "Dia corrigido" : `Dia salvo: sobraram ${fmt(uberCalc(d).net)}`, true);
    });
  }
};
