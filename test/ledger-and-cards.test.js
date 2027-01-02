import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { S, adopt, commit, replaceAll, snapshot, undo } from "../js/state/store.js";
import { actual, actualCat, carried, cashNow, invested, planned, saldoMes } from "../js/domain/ledger.js";
import { addPurchase, billByDay, billMonths, billRemaining, billTotal, cardById, defaultBillFor, payBill, removePayment, syncPrepayTx } from "../js/domain/credit-card.js";
import { goalsMonthly, reserveYield } from "../js/domain/savings.js";
import { uberCalc, weekOf } from "../js/domain/uber.js";
import { sampleData } from "./sample-data.js";

beforeEach(() => replaceAll(sampleData()));
afterEach(() => mock.timers.reset());
const setToday = day => mock.timers.enable({ apis: ["Date"], now: new Date(day + "T12:00:00") });
const addTx = (date, type, value, desc) => S.transactions.push({ id: date + desc, date, value, cat: type === "receita" ? "r_outras" : "mercado", sub: "", desc, method: "", type, hours: 0 });

test("saldo = entrou − gastos (com a parcela do cartão) − cofrinhos", () => {
  assert.equal(actual("2026-03", "receita"), 2000);
  assert.equal(actual("2026-03", "despesa"), 800 + 100.5 + 60);
  assert.equal(invested("2026-03"), 150);
  assert.equal(saldoMes("2026-03"), 889.5);
});
test("a sobra passa para o mês seguinte a partir de jan/2027, sem mexer no histórico", () => {
  setToday("2027-02-10");
  addTx("2026-12-05", "receita", 500, "Bico"); addTx("2027-01-05", "despesa", 120, "Feira");
  assert.deepEqual([carried("2026-12"), saldoMes("2026-12")], [0, 500]);
  assert.deepEqual([carried("2027-01"), saldoMes("2027-01")], [500, 380]);
  assert.equal(carried("2027-02"), 380);
});
test("se faltou, a falta também passa", () => {
  setToday("2027-01-10");
  addTx("2026-12-05", "despesa", 70, "Feira");
  assert.deepEqual([carried("2027-01"), saldoMes("2027-01")], [-70, -70]);
});
test("\"Mês passado\" lançado à mão vale no lugar da sobra automática", () => {
  setToday("2027-01-10");
  addTx("2026-12-05", "receita", 500, "Bico"); addTx("2027-01-03", "receita", 40, "Uber do mês passado");
  assert.equal(saldoMes("2027-01"), 540);
  addTx("2027-01-01", "receita", 450, "Mes passado");
  assert.deepEqual([carried("2027-01"), saldoMes("2027-01")], [0, 490]);
  S.transactions.pop(); addTx("2027-01-01", "despesa", 30, "Mês passado");
  assert.deepEqual([carried("2027-01"), saldoMes("2027-01")], [0, 10]);
});
test("mês futuro: o plano mais o saldo de hoje, acumulando", () => {
  setToday("2026-12-22");
  S.recurring.forEach(r => { r.end = null; });
  addTx("2026-12-05", "receita", 500, "Bico");
  assert.equal(saldoMes("2027-01"), 500 + 2000 - 800 - 300 - 200);
  assert.equal(saldoMes("2027-02"), 500 + 2 * 700);
  addTx("2027-01-01", "receita", 500, "Mês passado"); // adiantado, com data futura: ainda não conta
  assert.equal(saldoMes("2027-01"), 1200);
});
test("plano = contas fixas + limites, só enquanto a conta existe", () => {
  assert.equal(planned("2026-03", "receita"), 2000);
  assert.equal(planned("2027-01", "receita"), 0);
  assert.equal(planned("2026-03", "despesa"), 800 + 300 + 200 + 60);
});
test("a compra cai na fatura certa conforme o dia de fechamento", () => {
  const nubank = cardById("nubank"), mpago = cardById("mpago");
  assert.equal(defaultBillFor(nubank, "2026-12-27"), "2027-01");
  assert.equal(defaultBillFor(nubank, "2026-12-28"), "2027-02");
  assert.equal(defaultBillFor(mpago, "2026-12-02"), "2026-12");
  assert.equal(defaultBillFor(mpago, "2026-12-03"), "2027-01");
});
test("compra parcelada aparece uma vez em cada fatura", () => {
  addPurchase({ card: cardById("nubank"), date: "2026-03-10", desc: "Livro", total: 90, of: 2, cat: "pessoal" });
  assert.deepEqual(["2026-03", "2026-04", "2026-05", "2026-06"].map(m => billTotal("nubank", m)), [60, 105, 105, 0]);
  assert.deepEqual(billMonths("nubank"), ["2026-03", "2026-04", "2026-05"]);
});
test("fatura separada por dia, com as parcelas antigas no fim", () => {
  const nubank = cardById("nubank"), buy = (date, desc, total) => addPurchase({ card: nubank, date, desc, total, of: 1, bill: "2026-04", cat: "pessoal" });
  buy("2026-03-10", "Livro", 30); buy("2026-03-12", "Café", 8); buy("2026-03-10", "Camisa", 50); buy("", "Sem data", 5);
  const days = billByDay("nubank", "2026-04");
  assert.deepEqual(days.map(d => [d.date, d.total, d.items.map(x => x.p.desc)]), [["2026-03-12", 8, ["Café"]], ["2026-03-10", 80, ["Camisa", "Livro"]], ["", 5, ["Sem data"]], [null, 60, ["Tênis"]]]);
  assert.deepEqual(billByDay("nubank", "2026-03").map(d => d.date), ["2026-02-20"]);
});
test("pagar a fatura não conta o gasto duas vezes", () => {
  const before = saldoMes("2026-03");
  payBill(cardById("nubank"), "2026-03", 60, "2026-03-03");
  assert.equal(billRemaining("nubank", "2026-03"), 0);
  assert.equal(saldoMes("2026-03"), before);
});
test("dinheiro na conta: a fatura em aberto não é descontada, nem quando atrasa", () => {
  S.cardPurchases = []; addTx("2026-12-05", "receita", 500, "Bico");
  for (const [card, total] of [["nubank", 300], ["mpago", 90]]) addPurchase({ card: cardById(card), date: "2026-12-10", desc: "Compra", total, of: 1, bill: "2027-01", cat: "pessoal" });
  payBill(cardById("nubank"), "2027-01", 100, "2026-12-20"); syncPrepayTx();
  setToday("2027-01-02");
  assert.deepEqual([saldoMes(), cashNow()], [110, 400]);
  payBill(cardById("nubank"), "2027-01", 200, "2027-01-03");
  assert.deepEqual([saldoMes(), cashNow()], [110, 200]);
  mock.timers.reset(); setToday("2027-02-02"); // a do Mercado Pago ficou sem pagar
  assert.deepEqual([saldoMes(), cashNow()], [110, 200]);
  addTx("2027-02-01", "receita", 200, "Mês passado");
  assert.deepEqual([saldoMes(), cashNow()], [200, 200]);
});
test("fatura paga no mês anterior conta no mês em que foi paga", () => {
  payBill(cardById("nubank"), "2026-04", 60, "2026-03-28"); syncPrepayTx();
  assert.equal(actualCat("cartoes", "2026-03"), 60);
  assert.equal(actual("2026-04", "despesa"), 0);
  removePayment(S.cardPayments[0].id);
  assert.equal(actual("2026-04", "despesa"), 60);
});
test("metas e rendimento dos cofrinhos", () => {
  assert.equal(goalsMonthly("2026-01"), 0);
  assert.equal(goalsMonthly("2026-03"), 100);
  assert.ok(Math.abs(reserveYield() - 9.4888) < 0.001);
});
test("dia de Uber: combustível e 20% de manutenção", () => {
  assert.equal(uberCalc({ gross: 200, km: 100, kml: 10, price: 6 }).net, 128);
  assert.equal(weekOf("2026-12-20"), "2026-12-14");
});
test("desfazer volta tudo, mas nunca por cima do que veio de outro aparelho", () => {
  snapshot(); S.transactions.pop(); commit();
  assert.equal(undo(), true); assert.equal(S.transactions.length, 4);
  snapshot(); adopt({ ...sampleData(), transactions: [] });
  assert.equal(undo(), false); assert.equal(S.transactions.length, 0);
});
test("dados vindos de outro aparelho mantêm vivo o item aberto num formulário", () => {
  const goal = S.goals[0]; adopt(sampleData());
  assert.equal(S.goals[0], goal);
});
