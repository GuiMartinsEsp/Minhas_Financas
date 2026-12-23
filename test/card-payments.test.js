import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { S, replaceAll, snapshot, undo } from "../js/state/store.js";
import { saldoMes } from "../js/domain/ledger.js";
import { billRemaining, cardById, payBill, removeTransaction, syncPrepayTx } from "../js/domain/credit-card.js";
import { sampleData } from "./sample-data.js";

beforeEach(() => replaceAll(sampleData()));

test("apagar o lançamento que pagou a fatura devolve o valor ao saldo e à fatura", () => {
  const saldo = saldoMes("2026-03");
  payBill(cardById("nubank"), "2026-04", 25, "2026-03-20");
  payBill(cardById("nubank"), "2026-04", 4, "2026-03-28"); syncPrepayTx();
  assert.deepEqual([saldoMes("2026-03"), billRemaining("nubank", "2026-04")], [saldo - 29, 31]);
  snapshot(); removeTransaction(S.transactions.at(-1).id);
  assert.deepEqual([saldoMes("2026-03"), billRemaining("nubank", "2026-04")], [saldo - 25, 35]);
  undo();
  assert.deepEqual([saldoMes("2026-03"), billRemaining("nubank", "2026-04")], [saldo - 29, 31]);
});
test("apagar um lançamento comum não mexe nos pagamentos de fatura", () => {
  payBill(cardById("nubank"), "2026-03", 60, "2026-03-03");
  removeTransaction("t3");
  assert.equal(S.transactions.some(t => t.id === "t3"), false);
  assert.equal(billRemaining("nubank", "2026-03"), 0);
});
