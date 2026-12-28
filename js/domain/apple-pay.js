// Compras do Apple Pay: o Atalho do iPhone abre uma "issue" no repositório privado para cada pagamento, com o título
// "Apple Pay | loja | valor | cartão". Aqui o título vira lançamento.
import { S, snapshot, uid } from "../state/store.js";
import { addPurchase } from "./credit-card.js";
import { parseNum, round2 } from "./money.js";
import { isoDay } from "./months.js";
import { QK_NORM, cardIn, classify, mainCard } from "./quick-entry.js";

const SEEN_KEPT = 300; // a issue já lançada sai da lista de abertas; guardar as últimas basta para não repetir

// "R$ 1.234,56" (iPhone em português) e "1,234.56" (em inglês)
const amount = s => parseNum(/,\d{3}(,\d{3})*(\.\d+)?$/.test(s.trim()) ? s.replace(/,/g, "") : s);
const isBRL = s => !s.replace(/R\$|BRL/gi, "").replace(/[\d.,\s]/g, "");

export function readPayment(issue) {
  const parts = String(issue.title || "").split("|").map(p => p.trim());
  if (issue.pull_request || QK_NORM(parts[0]) !== "apple pay") return null; // não é do Atalho
  const [value, where] = parts.length > 3 ? parts.slice(-2) : [parts[2] || "", ""];
  const shop = (parts.length > 3 ? parts.slice(1, -2).join(" | ") : parts[1]) || "Apple Pay";
  const pay = { number: issue.number, date: isoDay(new Date(issue.created_at)), desc: shop, value: round2(amount(value)), where, text: parts.slice(1).filter(Boolean).join(", ") };
  pay.ok = pay.value > 0 && isBRL(value);
  return pay;
}

export const isSeen = number => S.applePaySeen.includes(number);
export function markSeen(number) { S.applePaySeen = [...S.applePaySeen, number].slice(-SEEN_KEPT); }

// O iPhone não diz se foi débito ou crédito (é o mesmo cartão): só dá para saber se estiver escrito no título
const isDebit = p => /\bdebito\b/.test(QK_NORM(p.where));
const isCredit = p => /\bcredito\b/.test(QK_NORM(p.where));
const isClear = p => p.ok && (isDebit(p) || isCredit(p) || !mainCard());

export function addPayment(p, debit) {
  const { cat, sub } = classify(p.desc, "despesa"), card = debit ? null : cardIn(QK_NORM(p.where)) || mainCard();
  if (card) addPurchase({ card, date: p.date, desc: p.desc, total: p.value, of: 1, cat, sub });
  else S.transactions.push({ id: uid(), created: Date.now(), date: p.date, value: p.value, cat, sub, desc: p.desc, method: "Débito", type: "despesa", hours: 0 });
}
// Lança o que ainda não foi lançado e já dá para saber como foi pago; o resto espera a resposta. Quem chama faz o commit().
export function addPayments(issues) {
  const news = issues.map(readPayment).filter(p => p && !isSeen(p.number));
  const added = news.filter(isClear), waiting = news.filter(p => !isClear(p));
  if (!added.length) return { added, waiting };
  added.forEach(p => markSeen(p.number));
  snapshot(); // depois de marcar: desfazer tira o lançamento sem ele voltar na próxima leitura
  added.forEach(p => addPayment(p, isDebit(p)));
  return { added, waiting };
}
