// Uber: a semana, as médias e os dias salvos. O cálculo do dia fica na janela de lançar.
import { S } from "../state/store.js";
import { UI } from "../state/ui.js";
import { bar, button, card, empty, esc, more, row } from "../ui/html.js";
import { icon } from "../ui/icons.js";
import { fmt, num, pct, sum } from "../domain/money.js";
import { fmtDate, mkName, thisMonth, today, weekday } from "../domain/months.js";
import { uberCalc, uberDays, uberTotal, uberWeeks, weekLabel, weekOf } from "../domain/uber.js";

export const title = "Uber";
export const usesMonth = false;
export const uberGoal = () => +S.config.uberGoal || 500;
const days = n => `${n} ${n === 1 ? "dia" : "dias"}`;

function weekHero(list) {
  const wk = weekOf(today()), t = uberTotal(list.filter(d => weekOf(d.date) === wk)), goal = uberGoal(), month = uberTotal(list.filter(d => d.date.slice(0, 7) === thisMonth()));
  return `<section class="hero"><p class="hero-l">Esta semana, ${weekLabel(wk)}</p><p class="hero-v num">${fmt(t.net)}</p>
    <p class="hero-tag">${t.net >= goal ? "meta batida" : `faltam ${fmt(goal - t.net)} para ${fmt(goal)}`}</p>
    <div class="flow" aria-hidden="true"><i class="saved" style="width:${Math.max(0, Math.min(100, t.net / goal * 100)).toFixed(1)}%"></i></div>
    <dl class="hero-pair"><div><dt>Rodados</dt><dd class="num">${t.n ? days(t.n) : "nenhum dia"}</dd>${t.n ? `<dd class="sm">${fmt(t.gross + t.extras)} bruto, ${fmt(t.fuel + t.maint)} de carro</dd>` : ""}</div>
      <div><dt>Em ${mkName(thisMonth())}</dt><dd class="num">${fmt(month.net)}</dd><dd class="sm">${month.n ? "líquidos em " + days(month.n) : "nenhum dia salvo"}</dd></div></dl>
    ${button("Calcular o dia", "open-entry", { data: { mode: "uber" }, cls: "on-hero", ic: "plus" })}</section>`;
}

function averages(list) {
  if (!list.length) return card("Médias", empty("Salve o primeiro dia para ver as médias."));
  const all = uberTotal(list), withH = list.filter(d => +d.hours > 0), h = uberTotal(withH), k = uberTotal(list.filter(d => +d.km > 0)), hk = uberTotal(withH.filter(d => +d.km > 0));
  const per = (v, n) => n ? fmt(v / n) : "—", gross = t => t.gross + t.extras, cost = t => t.fuel + t.maint;
  const line = (label, a, b, c, strong) => `<tr class="${strong ? "strong" : ""}"><th scope="row">${label}</th><td class="num">${a}</td><td class="num">${b}</td><td class="num">${c}</td></tr>`;
  return card("Médias", `<table class="matrix"><thead><tr><th><span class="sr">Média de</span></th><th>por dia</th><th>por hora</th><th>por km</th></tr></thead><tbody>
      ${line("Líquido", per(all.net, all.n), per(h.net, h.hours), per(k.net, k.km), true)}
      ${line("Bruto", per(gross(all), all.n), per(gross(h), h.hours), per(gross(k), k.km))}
      ${line("Custo do carro", per(cost(all), all.n), per(cost(h), h.hours), per(cost(k), k.km))}
      ${line("Distância", k.n ? num(k.km / k.n, 0) + " km" : "—", hk.hours ? num(hk.km / hk.hours, 0) + " km" : "—", "")}
      ${line("Tempo", h.n ? num(h.hours / h.n) + " h" : "—", "", "")}</tbody></table>
    <p class="foot">Sobram ${pct(gross(all) ? all.net / gross(all) : 0)} do que entra. ${k.liters ? `Consumo médio de ${num(sum(list.filter(d => +d.kml > 0), d => +d.km || 0) / k.liters)} km/l. ` : ""}${k.km ? `Por km, ${fmt(k.fuel / k.km)} são combustível e ${fmt(k.maint / k.km)} manutenção.` : ""}</p>`,
    { hint: `De ${list.length === 1 ? "1 dia salvo" : list.length + " dias salvos"}. Bruto inclui gorjetas e extras.` });
}

function weeksCard(list) {
  const weeks = uberWeeks(list), goal = uberGoal(), shown = weeks.slice(0, UI.uberWeeks);
  const dayRow = d => { const c = uberCalc(d); return row({ ic: icon("uber"), title: `${weekday(d.date)}, ${fmtDate(d.date)}${d.note ? ` <small>${esc(d.note)}</small>` : ""}`, sub: [fmt(c.gross + c.extras) + " bruto", num(c.km, 0) + "\u00a0km", c.hours ? num(c.hours) + "\u00a0h" : ""].filter(Boolean).join(" · "), value: fmt(c.net), note: c.hours ? fmt(c.perHour) + "/h" : "", action: "edit-uber", data: { id: d.id } }); };
  return card("Dias salvos", shown.map(([k, ds]) => { const t = uberTotal(ds); return `<div class="group-h"><b>${weekLabel(k)}/${k.slice(0, 4)}</b><span class="num">${fmt(t.net)} de ${fmt(goal)}</span></div>${bar(t.net, goal, { label: "Meta da semana" })}<div class="rows">${ds.map(dayRow).join("")}</div>`; }).join("")
    + (weeks.length > shown.length ? `<button type="button" class="btn wide" data-action="more-weeks">Ver mais</button>` : ""), { hint: "Toque num dia para corrigir.", action: button("Meta da semana", "edit-uber-goal", { cls: "small" }) });
}

export function render() {
  const list = uberDays();
  return `<div class="cols">${weekHero(list)}${averages(list)}</div>` + (list.length ? more("uber", () => weeksCard(list)) : "");
}
