// Ponto de entrada: liga dados, telas, ações e sincronização.
import { S, commit, load, onChange, reload, snapshot, uid, undo, LS_KEY } from "./state/store.js";
import { UI } from "./state/ui.js";
import { paymentInbox, startSync, syncConfig, syncSkipped } from "./state/github-sync.js";
import { $ } from "./ui/html.js";
import { icon } from "./ui/icons.js";
import { listenActions, register } from "./ui/actions.js";
import { goTo, onNavigate, setMonth } from "./ui/navigation.js";
import { closeSheet, formSheet, initSheet, isSheetOpen } from "./ui/sheet.js";
import { hideTip } from "./ui/tooltip.js";
import { hideToast, toast } from "./ui/toast.js";
import { fmt, parseNum } from "./domain/money.js";
import { addMonths, mkLong, mkShort, thisMonth, today } from "./domain/months.js";
import { txMonth } from "./domain/ledger.js";
import { removePayment, syncPrepayTx } from "./domain/credit-card.js";
import * as painel from "./screens/painel.js";
import * as consumo from "./screens/consumo.js";
import * as cartao from "./screens/cartao.js";
import * as plano from "./screens/plano.js";
import * as uber from "./screens/uber.js";
import { forms as budgetForms } from "./screens/orcamento.js";
import { forms as goalForms } from "./screens/metas.js";
import { forms as reserveForms } from "./screens/reserva.js";
import { deleteEntry, openEntry, switchMode } from "./screens/entry-sheet.js";
import { askPayments, dataActions, openSync } from "./screens/data-sheet.js";
import { openMonths } from "./screens/month-sheet.js";

const SCREENS = { painel, consumo, cartao, plano, uber };

/* ---------- Desenho ---------- */
function drawHeader(screen) {
  $("#title").textContent = screen.title;
  $("#month-nav").hidden = screen.usesMonth === false;
  $("#month-nav").classList.toggle("away", UI.month !== thisMonth());
  $("#month-label").textContent = `${mkShort(UI.month)} ${UI.month.slice(0, 4)}`;
  $("#month-label").setAttribute("aria-label", `${mkLong(UI.month)}. Escolher outro mês`);
  document.querySelectorAll("#nav [data-tab]").forEach(b => { if (b.dataset.tab === UI.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
}
// Redesenhar troca os campos da tela: devolve o foco para o mesmo campo
function keepFocus(draw) {
  const el = document.activeElement, main = $("#screen");
  const key = main.contains(el) ? el.id ? "#" + CSS.escape(el.id) : el.dataset.bind ? `[data-bind="${CSS.escape(el.dataset.bind)}"]` : "" : "";
  draw();
  if (key) $(key, main)?.focus({ preventScroll: true });
}
function draw() {
  const screen = SCREENS[UI.tab], main = $("#screen");
  hideTip(); drawHeader(screen);
  keepFocus(() => { main.innerHTML = screen.render(); });
  main.querySelectorAll("details.more").forEach(d => d.addEventListener("toggle", () => { UI.more[d.dataset.more] = d.open; if (d.open) screen.mount?.(main); }));
  screen.mount?.(main);
}
const STATUS_ICON = { ok: "cloudOk", busy: "cloud", offline: "cloudOff", error: "alert", local: "cloudOff" };
function drawStatus({ kind, text }) {
  const b = $("#sync-btn");
  b.className = "icon-btn sync " + kind; b.innerHTML = icon(STATUS_ICON[kind]) + `<span>${text}</span>`;
  b.setAttribute("aria-label", `Dados e backup. ${text}`);
  const bad = $("#sync-alert"); bad.hidden = kind !== "error"; bad.textContent = text;
}

function showPayments({ added, fresh }) {
  const [p] = added, lost = fresh ? paymentInbox().waiting.filter(x => !x.ok).length : 0;
  const text = [!p ? "" : added.length > 1 ? `${added.length} compras do Apple Pay lançadas` : `Apple Pay: ${p.desc}, ${fmt(p.value)}`,
    lost ? `Apple Pay: ${lost} sem valor em reais, veja em Dados e backup` : ""].filter(Boolean).join(". ");
  if (text) toast(text, !!p);
  if (fresh) askPayments();
}

/* ---------- Ações ---------- */
function toggleRecurring({ id }) {
  const r = S.recurring.find(x => x.id === id), mk = UI.month;
  if (txMonth(mk).some(t => t.virtual && t.recId === id)) { draw(); toast("Este é pago no cartão. Veja na aba Cartão."); return; }
  const done = S.transactions.find(t => t.recId === id && t.date.slice(0, 7) === mk);
  if (done && done.srcId) delete done.recId; // veio de planilha: só desliga do compromisso
  else if (done) S.transactions = S.transactions.filter(t => t !== done);
  else S.transactions.push({ id: uid(), created: Date.now(), recId: id, date: mk === thisMonth() ? today() : mk + "-01", value: +r.value, cat: r.cat, sub: r.sub || "", desc: r.name, method: "", type: r.type, hours: 0 });
  commit();
}
register({
  tab: ({ tab }) => goTo(tab),
  "month-prev": () => setMonth(addMonths(UI.month, -1)), "month-next": () => setMonth(addMonths(UI.month, 1)),
  "month-open": () => openMonths(), "month-year": ({ v }) => openMonths(+v), "set-month": ({ v }) => { closeSheet(); setMonth(v); },
  "sub-consumo": ({ v }) => goTo("consumo", { sub: v }), "sub-plano": ({ v }) => goTo("plano", { sub: v }), "goto-plano": ({ v }) => goTo("plano", { sub: v }),
  "goto-card": ({ card, bill }) => { UI.card = card; UI.bill = bill || null; goTo("cartao"); },
  "see-cat": ({ cat }) => { UI.txCat = cat; UI.txQuery = ""; goTo("consumo", { sub: "lancamentos" }); },
  "more-tx": () => { UI.txShown += 80; draw(); }, "more-weeks": () => { UI.uberWeeks += 8; draw(); },
  "open-entry": ({ mode, pay }) => openEntry({ mode, pay }), "entry-mode": ({ v }) => switchMode(v), "entry-type": () => {},
  "edit-entry": ({ kind, id }) => openEntry({ mode: "form", edit: { kind, id } }), "edit-uber": ({ id }) => openEntry({ mode: "uber", edit: { kind: "uber", id } }), "delete-entry": d => deleteEntry(d),
  "toggle-rec": toggleRecurring,
  "pick-card": ({ v }) => { UI.card = v; UI.bill = null; draw(); }, "pick-bill": ({ bill }) => { const x = $(".bills").scrollLeft; UI.bill = bill; draw(); $(".bills").scrollLeft = x; },
  "pay-bill": ({ bill }) => cartao.forms.payForm(bill), "edit-card": ({ id }) => cartao.forms.cardForm(id), "new-card": () => cartao.forms.cardForm(),
  "del-payment": ({ id }) => { snapshot(); removePayment(id); commit(); toast("Pagamento excluído", true); },
  "new-rec": ({ type }) => budgetForms.recForm(null, type), "edit-rec": ({ id }) => budgetForms.recForm(id), "new-cat": () => budgetForms.catForm(), "edit-cat": ({ id }) => budgetForms.catForm(id),
  "new-goal": () => goalForms.goalForm(), "edit-goal": ({ id }) => goalForms.goalForm(id), contribute: ({ id }) => goalForms.contributionForm(id),
  "new-res": () => reserveForms.reserveForm(), "edit-res": ({ id }) => reserveForms.reserveForm(id), "edit-cdi": () => reserveForms.cdiForm(),
  "edit-uber-goal": () => formSheet({ title: "Meta da semana", fields: [{ name: "goal", label: "Quanto quer que sobre por semana (R$)", type: "money", value: uber.uberGoal(), wide: true, required: true }], onSave: v => { S.config.uberGoal = v.goal; commit(); } }),
  undo: () => { if (undo()) { hideToast(); askPayments(); } },
  ...dataActions
});

// <input data-bind="lista:id:campo"> grava direto no dado
function onBind(e) {
  const el = e.target;
  if (el.dataset.change === "add-limit" && el.value) { const id = el.value; editLimit(id); return; }
  if (!el.dataset.bind) return;
  const [list, id, key] = el.dataset.bind.split(":"), obj = list === "config" ? S.config : S[list].find(x => x.id === id);
  if (!obj) return;
  obj[key] = "num" in el.dataset ? parseNum(el.value) : el.value;
  setTimeout(commit); // depois do clique que tirou o foco, para não engolir o toque seguinte
}
function editLimit(id) {
  const c = S.categories.find(x => x.id === id);
  formSheet({ title: "Limite de gastos", fields: [{ name: "limit", label: `Limite por mês em ${c.name} (R$)`, type: "money", value: c.extra, required: true, wide: true }], onSave: v => { c.extra = v.limit; commit(); } });
}

/* ---------- Início ---------- */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // Versão nova do app: recarrega uma vez sozinho, mas nunca no meio de um lançamento
  const hadWorker = !!navigator.serviceWorker.controller; let done = false;
  const refresh = () => { if (done) return; done = true; location.reload(); };
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadWorker) return;
    if (isSheetOpen()) $("#sheet").addEventListener("close", () => setTimeout(refresh, 400), { once: true }); else refresh();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(e => console.warn("Sem service worker", e));
}

document.querySelectorAll("[data-icon]").forEach(el => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
initSheet(); listenActions();
document.addEventListener("change", onBind);
addEventListener("storage", e => { if (e.key === LS_KEY) reload(); });
{ let t, w = innerWidth; addEventListener("resize", () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(draw, 150); }); }
onNavigate(draw);
onChange(({ saved }) => { syncPrepayTx(); draw(); if (!saved) toast("Não consegui salvar no aparelho. Baixe um backup em Dados."); });
load(); syncPrepayTx(); draw();
startSync(drawStatus, showPayments);
registerServiceWorker();
if (!syncConfig() && !syncSkipped()) openSync();
