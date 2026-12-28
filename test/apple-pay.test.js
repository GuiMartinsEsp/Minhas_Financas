import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { S, replaceAll, undo } from "../js/state/store.js";
import { addPayment, addPayments, readPayment } from "../js/domain/apple-pay.js";
import { sampleData } from "./sample-data.js";

beforeEach(() => replaceAll(sampleData()));
const issue = (number, title, extra) => ({ number, title, created_at: "2026-03-15T15:00:00Z", ...extra });
const value = text => { const p = readPayment(issue(1, `Apple Pay | Loja | ${text} | Nubank`)); return p.ok ? p.value : null; };

test("valor em vários formatos", () => {
  assert.deepEqual(["R$ 12,50", "R$\u00a01.234,56", "12.5", "BRL 1,234.56", "1,234"].map(value), [12.5, 1234.56, 12.5, 1234.56, 1234]);
});
test("sem valor ou em outra moeda não vira lançamento", () => {
  assert.deepEqual(["", "0", "US$ 10,00", "€ 5,00"].map(value), [null, null, null, null]);
  const { added, waiting } = addPayments([issue(7, "Apple Pay | Loja |  | Crédito")]);
  assert.deepEqual([added.length, waiting.length, S.applePaySeen], [0, 1, []]);
});
test("compra vai para a fatura do cartão, com a categoria pelo nome da loja", () => {
  addPayments([issue(1, "Apple Pay | POSTO EXEMPLO | R$ 80,00 | Nubank crédito")]);
  const p = S.cardPurchases.at(-1);
  assert.deepEqual([p.card, p.value, p.date, p.bill, p.cat, p.sub], ["nubank", 80, "2026-03-15", "2026-04", "carro", "Combustível"]);
});
test("outro cartão pelo nome, e débito sai da conta", () => {
  addPayments([issue(1, "Apple Pay | Loja | R$ 10,00 | Mercado Pago crédito"), issue(2, "Apple Pay | Loja | A | R$ 20,00 | Débito")]);
  assert.equal(S.cardPurchases.at(-1).card, "mpago");
  const t = S.transactions.at(-1);
  assert.deepEqual([t.desc, t.value, t.method, t.type], ["Loja | A", 20, "Débito", "despesa"]);
});
test("a mesma compra não entra duas vezes, nem depois de desfazer", () => {
  const list = [issue(1, "Apple Pay | Loja | R$ 10,00 | Crédito")], before = S.cardPurchases.length;
  addPayments(list); addPayments(list);
  assert.equal(S.cardPurchases.length, before + 1);
  undo(); addPayments(list);
  assert.equal(S.cardPurchases.length, before);
});
test("só com o nome do cartão, espera a resposta e não lança nada", () => {
  const n = S.cardPurchases.length, m = S.transactions.length, { added, waiting } = addPayments([issue(1, "Apple Pay | Loja | R$ 10,00 | Nubank")]);
  assert.deepEqual([added.length, waiting.length, S.applePaySeen.length, S.cardPurchases.length, S.transactions.length], [0, 1, 0, n, m]);
  addPayment(waiting[0], true); addPayment(waiting[0], false);
  assert.deepEqual([S.transactions.at(-1).method, S.cardPurchases.at(-1).card], ["Débito", "nubank"]);
});
test("ignora issues que não são do Atalho", () => {
  assert.equal(readPayment(issue(1, "Lembrar de algo")), null);
  assert.equal(readPayment(issue(1, "Apple Pay | Loja | R$ 1,00 | Nubank", { pull_request: {} })), null);
});
