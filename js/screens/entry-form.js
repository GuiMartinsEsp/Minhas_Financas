// Lançar preenchendo: um formulário só para gasto, receita e compra no cartão. Serve também para editar.
import { S, commit, snapshot, uid } from "../state/store.js";
import { UI } from "../state/ui.js";
import { $, esc, segmented } from "../ui/html.js";
import { closeSheet, showError } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, parseNum, round2, toField } from "../domain/money.js";
import { addMonths, mkLabel, mkNear, thisMonth, today } from "../domain/months.js";
import { cat, rememberSub } from "../domain/categories.js";
import { addPurchase, cardById, cards, defaultBillFor } from "../domain/credit-card.js";
import { classify } from "../domain/quick-entry.js";

const METHODS = ["Pix", "Débito", "Dinheiro", "Boleto", "Transferência", "Outro"];
const TYPES = [["despesa", "Gasto"], ["receita", "Receita"]];

// Transforma o que vai ser editado (ou o vazio) nos campos do formulário
function initial({ edit, pay }) {
  if (edit?.kind === "tx") { const t = S.transactions.find(x => x.id === edit.id); return { ...t, pay: t.method || "", of: 1 }; }
  if (edit?.kind === "purchase") { const p = S.cardPurchases.find(x => x.id === edit.id); return { ...p, type: "despesa", value: round2(p.value * p.of), pay: "card:" + p.card }; }
  const date = UI.month === thisMonth() || UI.tab === "cartao" ? today() : UI.month + "-01";
  return { type: "despesa", value: 0, desc: "", cat: "", sub: "", date, pay: pay || "Pix", of: 1, bill: "", hours: 0 };
}

const catOptions = (type, sel) => (cat(sel) ? "" : `<option value="">Escolha</option>`) + S.categories.filter(c => c.type === type).map(c => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
function payOptions(v, edit) {
  const accounts = !edit || edit.kind === "tx" ? [...new Set([...METHODS, ...(edit ? [v.pay] : [])])] : [];
  const onCard = v.type === "despesa" && edit?.kind !== "tx" ? cards() : [];
  const opt = (val, text) => `<option value="${esc(val)}" ${val === v.pay ? "selected" : ""}>${esc(text)}</option>`;
  return (onCard.length ? `<optgroup label="Cartão de crédito">${onCard.map(c => opt("card:" + c.id, c.name)).join("")}</optgroup>` : "")
    + (accounts.length ? `<optgroup label="Conta">${accounts.map(m => opt(m, m || "Não informado")).join("")}</optgroup>` : "");
}
const subChips = (cid, sub) => { const c = cat(cid); return c ? c.subs.map(s => `<button type="button" class="chip" data-sub="${esc(s)}" aria-pressed="${s === sub}">${esc(s)}</button>`).join("") : ""; };

export const formEntry = {
  render(ctx) {
    const v = ctx.values = initial(ctx), edit = ctx.edit, buying = edit?.kind === "purchase";
    return {
      title: edit ? buying ? "Editar compra" : "Editar lançamento" : "Lançar",
      body: `<form id="entry-form" novalidate>
        ${buying ? "" : segmented("entry-type", TYPES, v.type, "Tipo")}
        <div class="amount"><label for="e-value">${buying ? "Valor total" : "Valor"} (R$)</label><input type="text" inputmode="decimal" autocomplete="off" id="e-value" name="value" value="${toField(v.value)}" placeholder="0,00" ${edit ? "" : "autofocus"}></div>
        <div class="fields">
          <div class="field wide"><label for="e-desc">Descrição</label><input type="text" autocomplete="off" id="e-desc" name="desc" value="${esc(v.desc)}" placeholder="ex.: Mercado, gasolina, iFood"></div>
          <div class="field wide"><label for="e-cat">Categoria</label><select id="e-cat" name="cat">${catOptions(v.type, v.cat)}</select></div>
          <div class="field wide"><label for="e-sub">Subcategoria</label><div class="chips" id="e-chips">${subChips(v.cat, v.sub)}</div><input type="text" autocomplete="off" id="e-sub" name="sub" value="${esc(v.sub)}" placeholder="opcional"></div>
          <div class="field"><label for="e-date">Data</label><input type="date" id="e-date" name="date" value="${v.date || today()}"></div>
          <div class="field"><label for="e-pay" id="e-pay-l">Pago com</label><select id="e-pay" name="pay">${payOptions(v, edit)}</select></div>
          <div class="field" data-when="card"><label for="e-of">Parcelas</label><input type="text" inputmode="numeric" id="e-of" name="of" value="${v.of}"></div>
          <div class="field" data-when="card"><label for="e-bill">Primeira fatura</label><select id="e-bill" name="bill"></select></div>
          <div class="field wide" data-when="hours"><label for="e-hours">Horas trabalhadas</label><input type="text" inputmode="decimal" id="e-hours" name="hours" value="${toField(v.hours)}" placeholder="opcional"></div>
        </div>
        <p class="foot" id="e-hint"></p><p class="form-err" role="alert" hidden></p></form>`,
      foot: `${edit ? `<button type="button" class="btn danger" data-action="delete-entry" data-kind="${edit.kind}" data-id="${esc(edit.id)}">${buying && v.of > 1 ? "Excluir todas as parcelas" : "Excluir"}</button>` : ""}<button type="submit" form="entry-form" class="btn primary">${edit ? "Salvar" : "Lançar"}</button>`
    };
  },
  mount(body, sheet, ctx) {
    const form = $("#entry-form", body), f = form.elements, v = ctx.values;
    let catTouched = !!ctx.edit, billTouched = !!ctx.edit;
    const card = () => f.pay.value.startsWith("card:") ? cardById(f.pay.value.slice(5)) : null;
    const count = () => Math.min(48, Math.max(1, Math.round(parseNum(f.of.value)) || 1));
    const chips = () => { $("#e-chips", form).innerHTML = subChips(f.cat.value, f.sub.value); };
    const bills = () => {
      const c = card(); if (!c) return;
      const def = defaultBillFor(c, f.date.value || today()), keep = billTouched ? f.bill.value || v.bill : def;
      const list = [...new Set([-2, -1, 0, 1, 2, 3].map(i => addMonths(def, i)).concat(keep))].sort();
      f.bill.innerHTML = list.map(m => `<option value="${m}" ${m === keep ? "selected" : ""}>${mkLabel(m)}</option>`).join("");
    };
    const refresh = () => {
      const c = card(), n = count(), total = parseNum(f.value.value), hours = cat(f.cat.value)?.hours;
      form.querySelectorAll("[data-when=card]").forEach(x => { x.hidden = !c; });
      form.querySelector("[data-when=hours]").hidden = !hours;
      $("#e-pay-l", form).textContent = v.type === "receita" ? "Recebido por" : "Pago com";
      $("#e-hint", form).textContent = !c ? "" : n > 1 && total ? `${n} parcelas de ${fmt(total / n)}, da fatura de ${mkNear(f.bill.value)} até ${mkNear(addMonths(f.bill.value, n - 1))}.` : `Conta como gasto em ${mkNear(f.bill.value)}, quando a fatura é paga.`;
    };
    const setCat = (id, sub) => { f.cat.value = id; f.sub.value = sub || ""; chips(); };

    form.addEventListener("click", e => {
      const chip = e.target.closest("[data-sub]"), type = e.target.closest("[data-action=entry-type]");
      if (chip) { f.sub.value = chip.dataset.sub === f.sub.value ? "" : chip.dataset.sub; catTouched = true; chips(); }
      if (type && type.dataset.v !== v.type) {
        v.type = type.dataset.v;
        form.querySelectorAll("[data-action=entry-type]").forEach(b => b.setAttribute("aria-pressed", b === type));
        f.cat.innerHTML = catOptions(v.type); v.pay = card() ? "Pix" : f.pay.value; f.pay.innerHTML = payOptions(v, ctx.edit); setCat(""); catTouched = false; refresh();
      }
    });
    form.addEventListener("input", e => { if (e.target === f.sub) chips(); refresh(); });
    form.addEventListener("change", e => {
      if (e.target === f.cat) { catTouched = true; f.sub.value = ""; chips(); }
      if (e.target === f.bill) billTouched = true;
      if (e.target === f.date || e.target === f.pay) bills();
      // a descrição sugere a categoria, até você escolher uma
      if (e.target === f.desc && !catTouched && f.desc.value.trim()) { const g = classify(f.desc.value, v.type); if (!g.guess) setCat(g.cat, g.sub); }
      refresh();
    });
    form.addEventListener("submit", e => { e.preventDefault(); save(form, ctx, { card: card(), of: count() }); });
    bills(); refresh();
  }
};

function save(form, ctx, { card, of }) {
  const f = form.elements, { edit, values: v } = ctx, value = round2(parseNum(f.value.value)), c = cat(f.cat.value);
  if (!c) { showError(form, "Escolha a categoria."); f.cat.focus(); return; }
  if (!value || (value < 0 && edit?.kind !== "purchase")) { showError(form, "Coloque o valor."); f.value.focus(); return; }
  const target = edit && S[edit.kind === "purchase" ? "cardPurchases" : "transactions"].find(x => x.id === edit.id);
  if (edit && !target) { showError(form, "Este lançamento foi apagado em outro aparelho."); return; }
  const base = { date: f.date.value || today(), cat: f.cat.value, sub: f.sub.value.trim(), desc: f.desc.value.trim() };
  snapshot(); rememberSub(base.cat, base.sub);
  let msg = "Alteração salva";
  if (edit?.kind === "purchase") {
    const same = value === v.value && of === target.of;
    Object.assign(target, base, { desc: base.desc || target.desc, card: card.id, bill: f.bill.value }, same ? {} : { value: round2(value / of), of, n: Math.min(target.n, of) });
  } else if (card) {
    const p = addPurchase({ ...base, desc: base.desc || base.sub || c?.name || "Compra", card, total: value, of, bill: f.bill.value });
    msg = `Compra na fatura de ${mkNear(p.bill)}`;
  } else {
    const data = { ...base, value, method: f.pay.value, type: v.type, hours: c?.hours ? parseNum(f.hours.value) : 0 };
    if (edit) Object.assign(target, data);
    else { S.transactions.push({ id: uid(), created: Date.now(), ...data }); msg = "Lançamento adicionado"; }
  }
  closeSheet(); commit(); toast(msg, true);
}
