// Lançar escrevendo: cada linha vira um lançamento, conferido na hora antes de salvar.
import { S, commit, snapshot, uid } from "../state/store.js";
import { $, esc } from "../ui/html.js";
import { closeSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { fmt, round2 } from "../domain/money.js";
import { mkNear } from "../domain/months.js";
import { isTransfer } from "../domain/categories.js";
import { addPurchase, cardById, cards } from "../domain/credit-card.js";
import { parseEntries } from "../domain/quick-entry.js";

const draft = { text: "", rows: [] }; // sobrevive a fechar a janela sem querer

// Linha que não mudou mantém o que já foi corrigido à mão
function read(text) {
  const old = draft.rows.slice();
  draft.text = text;
  draft.rows = parseEntries(text).map(r => { const i = old.findIndex(o => o.raw === r.raw && o.edited && !r.error); return i >= 0 ? old.splice(i, 1)[0] : r; });
}

function rowHTML(r, i) {
  if (r.error) return `<li class="parsed err"><span>“${esc(r.raw)}”: ${esc(r.error)}</span></li>`;
  const cats = S.categories.filter(c => c.type === r.type && !isTransfer(c)).map(c => `<option value="${c.id}" ${c.id === r.cat ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  const pays = (r.type === "despesa" ? cards().map(c => `<option value="card:${c.id}" ${r.card === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("") : "") + `<option value="" ${r.card ? "" : "selected"}>Conta (${esc(r.method)})</option>`;
  const inst = r.card && r.n > 1 ? `${r.n}x de ${fmt(r.value / r.n)}` : "";
  return `<li class="parsed" data-i="${i}">
    <div class="parsed-t"><input type="text" data-k="desc" value="${esc(r.desc)}" aria-label="Descrição"><b class="num ${r.type === "receita" ? "pos" : ""}">${r.type === "receita" ? "+ " : ""}${fmt(r.value)}</b></div>
    <div class="parsed-f"><input type="date" data-k="date" value="${r.date}" aria-label="Data"><select data-k="where" aria-label="Pago com">${pays}</select><select data-k="cat" class="${r.guess ? "guess" : ""}" aria-label="Categoria">${cats}</select></div>
    ${inst || r.guess ? `<p class="foot">${[inst, r.guess ? `<span class="st warn">confira a categoria</span>` : ""].filter(Boolean).join(" · ")}</p>` : ""}</li>`;
}

function save() {
  const rows = draft.rows.filter(r => !r.error); if (!rows.length) return;
  snapshot();
  const bills = new Set();
  for (const r of rows) {
    const c = r.type === "despesa" && r.card && cardById(r.card);
    if (c) bills.add(addPurchase({ card: c, date: r.date, desc: r.desc, total: r.value, of: r.n, cat: r.cat, sub: r.sub }).bill);
    else S.transactions.push({ id: uid(), created: Date.now(), date: r.date, value: round2(r.value), cat: r.cat, sub: r.sub || "", desc: r.desc, method: r.method, type: r.type, hours: 0 });
  }
  draft.text = ""; draft.rows = [];
  closeSheet(); commit();
  toast((rows.length > 1 ? rows.length + " lançamentos adicionados" : "Lançamento adicionado") + (bills.size === 1 ? ` (cartão: fatura de ${mkNear([...bills][0])})` : ""), true);
}

export const textEntry = {
  render: () => ({
    body: `<div class="field"><label for="entry-text">Um por linha, do seu jeito</label><textarea id="entry-text" rows="3" autofocus autocapitalize="sentences" placeholder="mercado 63,85 no crédito&#10;roupas 405,30 em 6x nubank&#10;ontem recebi 120 do uber">${esc(draft.text)}</textarea></div><ul class="parsed-list" id="parsed" aria-live="polite"></ul>`,
    foot: `<button type="button" class="btn primary" id="entry-save" disabled>Lançar</button>`
  }),
  mount(body, sheet) {
    const text = $("#entry-text", body), list = $("#parsed", body), go = $("#entry-save", sheet);
    const draw = () => {
      const ok = draft.rows.filter(r => !r.error);
      list.innerHTML = draft.rows.map(rowHTML).join("");
      go.disabled = !ok.length; go.textContent = ok.length > 1 ? `Lançar ${ok.length} itens` : ok.length ? `Lançar ${fmt(ok[0].value)}` : "Lançar";
    };
    const grow = () => { text.style.height = "auto"; text.style.height = Math.min(260, text.scrollHeight + 2) + "px"; };
    text.addEventListener("input", () => { read(text.value); grow(); draw(); });
    text.addEventListener("keydown", e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } });
    list.addEventListener("change", e => {
      const k = e.target.dataset.k, r = draft.rows[+e.target.closest(".parsed").dataset.i], v = e.target.value;
      r.edited = true;
      if (k === "date") r.date = v || r.date;
      if (k === "desc") r.desc = v.trim() || r.desc;
      if (k === "cat") { r.cat = v; r.sub = ""; r.guess = false; }
      if (k === "where") r.card = v.slice(5);
      draw();
    });
    go.addEventListener("click", save);
    draw(); grow();
  }
};
