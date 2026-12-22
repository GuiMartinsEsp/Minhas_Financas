// Estado do app: um único objeto S, salvo no aparelho a cada mudança.
// As telas leem S direto e chamam commit() depois de mudar algo; quem quiser saber (tela, sincronização) usa onChange().
import { seed } from "../domain/defaults.js";

export const LS_KEY = "minhas-financas-v1";
const LISTS = ["categories", "recurring", "transactions", "goals", "reserve", "cards", "cardPurchases", "cardPayments", "uber", "imports", "applePaySeen"];

export let S = normalize(seed());
let undoSnap = null;
const listeners = new Set();

export function normalize(d) {
  d.config = Object.assign({ cdi: 13.65, uberRate: 20 }, d.config || {});
  for (const k of LISTS) d[k] = d[k] || [];
  return d;
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const isValidData = d => !!d && Array.isArray(d.categories) && Array.isArray(d.transactions);

export const onChange = fn => { listeners.add(fn); };
const notify = change => listeners.forEach(fn => fn(change));

export function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { console.warn("Dados locais ilegíveis", e); }
  S = normalize(saved || seed());
}
function write() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); return true; }
  catch (e) { console.warn("Não foi possível salvar no aparelho", e); return false; }
}
// Grava uma mudança feita pelo usuário (marca a hora, para a sincronização saber qual versão é a mais nova).
export function commit() {
  S.savedAt = Date.now();
  notify({ source: "user", saved: write() });
}
// Aproveita os objetos que já existem (mesmo id): um formulário aberto continua editando o item certo.
function keepObjects(old, next) {
  const byId = new Map(old.filter(x => x?.id).map(x => [x.id, x]));
  return next.map(n => {
    const o = byId.get(n?.id); if (!o) return n;
    byId.delete(n.id);
    Object.keys(o).forEach(k => delete o[k]);
    return Object.assign(o, n);
  });
}
// Troca tudo pelos dados que vieram da nuvem, sem mexer na hora em que foram salvos.
export function adopt(data) {
  undoSnap = null; // desfazer agora apagaria o que veio do outro aparelho
  const old = S; S = normalize(data);
  for (const k of LISTS) S[k] = keepObjects(old[k], S[k]);
  notify({ source: "remote", saved: write() });
}
export function reload() { load(); notify({ source: "storage", saved: true }); }

export function snapshot() { undoSnap = JSON.stringify(S); }
export function undo() {
  if (!undoSnap) return false;
  S = JSON.parse(undoSnap); undoSnap = null; commit(); return true;
}
// Substitui os dados (backup, colar, reiniciar). Dá para desfazer.
export function replaceAll(data) { snapshot(); S = normalize(data); commit(); }
