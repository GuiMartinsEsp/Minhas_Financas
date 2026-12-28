// Sincronização, backup e importação.
import { S, commit, isValidData, replaceAll, snapshot } from "../state/store.js";
import { answerPayments, connect, disconnect, dismissPayment, paymentInbox, skipSync, syncConfig, syncStatus } from "../state/github-sync.js";
import { seed } from "../domain/defaults.js";
import { catName } from "../domain/categories.js";
import { cardVirtualTx, lastBill } from "../domain/credit-card.js";
import { fmtDate, mkLabel, monthRange, today } from "../domain/months.js";
import { batches, importXlsxFile } from "../import/spreadsheet-import.js";
import { fmt } from "../domain/money.js";
import { $, button, esc } from "../ui/html.js";
import { closeSheet, field, isSheetOpen, openSheet, showError } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";

export function openData() {
  const cfg = syncConfig(), lots = Object.entries(batches()).sort((a, b) => a[1].min.localeCompare(b[1].min));
  const file = (id, label, accept, hint) => `<label class="btn">${label}<input type="file" id="${id}" accept="${accept}" class="sr"></label><p class="hint">${hint}</p>`;
  const d = openSheet("Dados e backup", `
    <section><h3>Sincronização</h3><p>${cfg ? `Seus dados ficam em <b>${esc(cfg.owner + "/" + cfg.repo)}</b>. ${esc(syncStatus().text)}.` : "Desligada: os dados estão só neste aparelho."}</p>${button(cfg ? "Ajustar" : "Conectar ao GitHub", "open-sync", { cls: cfg ? "" : "primary" })}</section>
    ${cfg ? applePay() : ""}
    <section><h3>Guardar uma cópia</h3><div class="btns">${button("Baixar backup", "export-json")}${button("Baixar planilha", "export-csv")}${button("Copiar dados", "copy-data")}</div><p class="hint">O backup traz tudo de volta. A planilha (.csv) abre no Excel.</p></section>
    <section><h3>Trazer dados</h3>${file("in-xlsx", "Importar planilha", ".xlsx", "Exportação do Budget ou a planilha Orçamento mensal. O que já existe não duplica.")}
      ${file("in-json", "Restaurar backup", ".json,application/json", "Substitui tudo o que está no app.")}${button("Colar dados", "paste-data")}</section>
    ${lots.length ? `<section><h3>Planilhas importadas</h3>${lots.map(([k, v]) => `<div class="line"><span>${esc(k)}<small>${v.n} lançamentos, ${mkLabel(v.min.slice(0, 7))} a ${mkLabel(v.max.slice(0, 7))}</small></span>${button("Remover", "del-batch", { data: { batch: k }, cls: "small danger" })}</div>`).join("")}</section>` : ""}
    <section>${button("Apagar tudo", "reset-data", { cls: "danger" })}</section>`);
  $("#in-xlsx", d).addEventListener("change", e => importSheet(e.target.files[0]));
  $("#in-json", d).addEventListener("change", async e => { const f = e.target.files[0]; if (f) restore(await f.text(), "Backup restaurado"); });
}

const PAY_STATE = {
  ok: "Ligado: o que o Atalho do iPhone mandar aparece quando você abre o app.",
  denied: "Desligado. Para ligar, dê à chave de acesso do app a permissão <b>Issues: Read and write</b>.",
  error: "Não consegui conferir agora.", off: "Conferindo…"
};
function applePay() {
  const { state } = paymentInbox();
  return `<section><h3>Compras do Apple Pay</h3><p>${PAY_STATE[state]}</p>${waitingList()}</section>`;
}
function waitingList() {
  const { waiting } = paymentInbox(), ask = waiting.filter(p => p.ok), lost = waiting.filter(p => !p.ok);
  const line = (p, text, buttons) => `<div class="line"><span>${esc(text)}<small>${fmtDate(p.date)}</small></span>${buttons}</div>`;
  const pick = (p, how, label) => `<button type="button" data-action="answer-pay" data-n="${p.number}" data-how="${how}" aria-pressed="false">${label}</button>`;
  const choice = p => `<div class="seg" role="group" aria-label="${esc(p.desc)}">${pick(p, "debito", "Débito")}${pick(p, "credito", "Crédito")}</div>`;
  return (ask.length ? `<p class="hint">O iPhone não informa se foi no débito ou no crédito. Toque em como você pagou.</p>${ask.map(p => line(p, `${p.desc}, ${fmt(p.value)}`, choice(p))).join("")}` : "")
    + (lost.length ? `<p class="hint">Estas vieram sem um valor em reais. Lance à mão e toque em Já lancei.</p>${lost.map(p => line(p, p.text || "Compra sem detalhes", button("Já lancei", "dismiss-pay", { data: { n: p.number }, cls: "small" }))).join("")}` : "");
}
// Pergunta ao abrir o app, sem atropelar uma janela em uso; fechar sem responder deixa a compra em Dados e backup
export function askPayments() {
  if (!isSheetOpen() && paymentInbox().waiting.some(p => p.ok)) openSheet("Compras do Apple Pay", waitingList());
}
// Lança quando todas estiverem respondidas: até lá dá para trocar, e um "Desfazer" só vale para todas
function answer(_, el) {
  el.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === el));
  const groups = [...$("#sheet").querySelectorAll(".seg:has([data-action=answer-pay])")], picked = groups.map(g => g.querySelector("[aria-pressed=true]"));
  if (!picked.every(Boolean)) return;
  const list = answerPayments(new Map(picked.map(b => [+b.dataset.n, b.dataset.how === "debito"])));
  closeSheet();
  if (list.length) toast(list.length > 1 ? `${list.length} compras do Apple Pay lançadas` : `${list[0].desc}, ${fmt(list[0].value)} no ${el.dataset.how === "debito" ? "débito" : "crédito"}`, true);
}

async function importSheet(f) {
  if (!f) return;
  snapshot();
  try { const r = await importXlsxFile(f); closeSheet(); commit(); toast(`${r.added} lançamentos importados${r.skipped ? `, ${r.skipped} já existiam` : ""}`, true); }
  catch (e) { closeSheet(); toast("Não consegui ler a planilha: " + e.message); }
}
function restore(text, msg) {
  let d = null; try { d = JSON.parse(text); } catch (e) { console.warn(e); }
  if (!isValidData(d)) return false;
  closeSheet(); replaceAll(d); toast(`${msg}: ${S.transactions.length} lançamentos`, true);
  return true;
}
function download(name, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csv() {
  const months = [...new Set(S.cardPurchases.flatMap(p => monthRange(p.bill, lastBill(p))))];
  const list = [...S.transactions, ...months.flatMap(m => cardVirtualTx(m))].sort((a, b) => a.date.localeCompare(b.date));
  const rows = [["Data", "Tipo", "Categoria", "Subcategoria", "Descrição", "Pagamento", "Horas", "Valor"], ...list.map(t => [t.date, t.type, catName(t.cat), t.sub, t.desc, t.method, t.hours || "", String(t.value).replace(".", ",")])];
  return "\ufeff" + rows.map(r => r.map(v => '"' + String(v ?? "").replace(/"/g, '""') + '"').join(";")).join("\n");
}

function openPaste() {
  const d = openSheet("Colar dados", `<form id="paste"><p class="hint">Cole o que você copiou em outro aparelho. Isso substitui tudo o que está neste app.</p><textarea rows="6" aria-label="Dados copiados"></textarea><p class="form-err" role="alert" hidden></p></form>`, { foot: `<button type="submit" form="paste" class="btn primary">Substituir</button>` });
  const form = $("#paste", d);
  form.addEventListener("submit", e => { e.preventDefault(); if (!restore($("textarea", form).value.trim(), "Dados colados")) showError(form, "Não reconheci esses dados. Copie de novo no outro aparelho."); });
}
async function copyData() {
  try { await navigator.clipboard.writeText(JSON.stringify(S)); toast(`Copiado: ${S.transactions.length} lançamentos`); closeSheet(); }
  catch (e) { closeSheet(); toast("O navegador não deixou copiar. Use Baixar backup."); }
}

export function openSync() {
  const c = syncConfig() || {}, on = !!syncConfig(), f = (name, label, value, more = "") => `<div class="field wide"><label for="sy-${name}">${label}</label><input id="sy-${name}" name="${name}" value="${esc(value)}" autocapitalize="off" spellcheck="false" autocomplete="off" ${more}></div>`;
  const d = openSheet("Sincronizar com o GitHub", `<form id="sync" novalidate><p class="hint">Seus dados ficam num arquivo do seu repositório privado, e todo aparelho conectado mostra a mesma coisa. Sem internet o app continua funcionando e sincroniza depois.</p>
      <div class="fields">${f("owner", "Seu usuário do GitHub", c.owner || "", 'type="text"')}${f("repo", "Repositório dos dados", c.repo || "Minhas_Financas_data", 'type="text"')}${f("token", "Chave de acesso", c.token || "", 'type="password" placeholder="github_pat_…"')}</div>
      <p class="hint">Crie a chave em <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Fine-grained tokens</a>: só o repositório dos dados, permissão <b>Contents: Read and write</b> (e <b>Issues: Read and write</b>, para receber as compras do Apple Pay). Ela fica guardada só neste aparelho.</p><p class="form-err" role="alert" hidden></p></form>`,
    { foot: `${on ? button("Desconectar", "sync-off", { cls: "danger" }) : button("Agora não", "sync-skip")}<button type="submit" form="sync" class="btn primary" id="sy-go">Conectar</button>` });
  const form = $("#sync", d), go = $("#sy-go", d);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, x.trim()])); v.owner = v.owner.replace(/^@/, "");
    if (!v.owner || !v.repo || !v.token) { showError(form, "Preencha os três campos."); return; }
    go.disabled = true; go.textContent = "Conectando…"; showError(form, "");
    try { const r = await connect(v); closeSheet(); toast(r === "pulled" ? `Conectado. Trouxe ${S.transactions.length} lançamentos.` : "Conectado. Os dados deste aparelho foram para o GitHub."); }
    catch (err) { showError(form, err instanceof TypeError ? "Sem conexão com o GitHub agora." : err.message); go.disabled = false; go.textContent = "Conectar"; }
  });
}

export const dataActions = {
  "open-data": openData, "open-sync": openSync, "paste-data": openPaste, "copy-data": copyData,
  "answer-pay": answer,
  "dismiss-pay": ({ n }) => { dismissPayment(+n); openData(); },
  "sync-skip": () => { skipSync(); closeSheet(); },
  "sync-off": () => { disconnect(); closeSheet(); toast("Desconectado. Os dados continuam neste aparelho."); },
  "export-json": () => download(`financas-backup-${today()}.json`, JSON.stringify(S, null, 2), "application/json"),
  "export-csv": () => download(`lancamentos-${today()}.csv`, csv(), "text/csv"),
  "del-batch": ({ batch }) => { const n = S.transactions.filter(t => t.batch === batch).length; snapshot(); S.transactions = S.transactions.filter(t => t.batch !== batch); closeSheet(); commit(); toast(n + " lançamentos removidos", true); },
  "reset-data": (_, el) => {
    if (!el.dataset.armed) { el.dataset.armed = "1"; el.textContent = "Toque de novo para apagar tudo"; return; }
    closeSheet(); replaceAll(seed()); toast("Tudo apagado", true);
  }
};
