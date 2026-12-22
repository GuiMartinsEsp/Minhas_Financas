// Categorias e o que cada grupo significa nas contas.
import { S } from "../state/store.js";
import { seed } from "./defaults.js";

export const GROUPS = ["Fixos", "Contas", "Variáveis", "Parcelas", "Investimentos", "Transferências", "Receitas"];
export const cat = id => S.categories.find(c => c.id === id);
export const catName = id => (cat(id) || { name: "Sem categoria" }).name;

// Aporte é dinheiro guardado e pagamento de fatura já foi contado nas compras: nenhum dos dois é gasto.
export const isSaving = c => !!c && c.group === "Investimentos";
export const isTransfer = c => !!c && c.group === "Transferências";
export const notCounted = c => isSaving(c) || isTransfer(c);
export const savingIds = () => new Set(S.categories.filter(isSaving).map(c => c.id));
export const excludedIds = () => new Set(S.categories.filter(notCounted).map(c => c.id));
export const expenseCats = () => S.categories.filter(c => c.type === "despesa" && !notCounted(c));

export function ensureCat(id) {
  if (cat(id)) return cat(id);
  const d = seed().categories.find(c => c.id === id) || { id, name: id, type: "despesa", group: "Variáveis", extra: 0, subs: [], hours: false };
  d.extra = 0; S.categories.push(d); return d;
}
export function rememberSub(catId, sub) {
  const c = cat(catId);
  if (c && sub && !c.subs.includes(sub)) c.subs.push(sub);
}
