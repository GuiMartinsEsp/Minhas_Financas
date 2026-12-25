// Janela única de lançar: escrevendo, preenchendo ou calculando um dia de Uber. Também edita o que já foi lançado.
import { S, commit, snapshot } from "../state/store.js";
import { UI, lastEntryMode, saveEntryMode } from "../state/ui.js";
import { $, segmented } from "../ui/html.js";
import { closeSheet, openSheet } from "../ui/sheet.js";
import { toast } from "../ui/toast.js";
import { removeTransaction } from "../domain/credit-card.js";
import { textEntry } from "./entry-text.js";
import { formEntry } from "./entry-form.js";
import { uberEntry } from "./entry-uber.js";

const MODES = { texto: textEntry, form: formEntry, uber: uberEntry };
const TABS = [["texto", "Escrever"], ["form", "Preencher"], ["uber", "Dia de Uber"]];
let current = {};

// opts: { mode, pay } para lançar algo novo; { mode, edit } para corrigir
export function openEntry(opts = {}) {
  const mode = opts.mode || (UI.tab === "uber" ? "uber" : lastEntryMode());
  current = { ...opts, mode: MODES[mode] ? mode : "texto" };
  const m = MODES[current.mode], view = m.render(current);
  const d = openSheet(view.title || "Lançar", (current.edit ? "" : segmented("entry-mode", TABS, current.mode, "Jeito de lançar")) + view.body, { foot: view.foot, cls: "entry" });
  m.mount($(".sheet-body", d), d, current);
}
export const switchMode = mode => { if (mode !== "uber") saveEntryMode(mode); openEntry({ mode }); };

const LISTS = { tx: ["transactions", "Lançamento excluído"], purchase: ["cardPurchases", "Compra excluída do cartão"], uber: ["uber", "Dia excluído"] };
export function deleteEntry({ kind, id }) {
  const [list, msg] = LISTS[kind];
  snapshot();
  if (kind === "tx") removeTransaction(id); else S[list] = S[list].filter(x => x.id !== id);
  closeSheet(); commit(); toast(msg, true);
}
