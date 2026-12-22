import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNum, toField } from "../js/domain/money.js";
import { addMonths, monthDiff, monthRange } from "../js/domain/months.js";

test("lê valores do jeito que se escreve no Brasil", () => {
  for (const [text, value] of [["1.234,56", 1234.56], ["1234.56", 1234.56], ["R$ 80", 80], ["1.200", 1200], ["12.50", 12.5], ["-3,5", -3.5], ["", 0], ["abc", 0]]) assert.equal(parseNum(text), value, text);
});
test("o valor que vai para o campo volta igual", () => {
  for (const v of [0.05, 9.9, 63.85, 1234.56, 2500, 1000000]) assert.equal(parseNum(toField(v)), v);
});
test("soma meses atravessando o ano", () => {
  assert.equal(addMonths("2026-11", 3), "2027-02");
  assert.equal(addMonths("2026-01", -1), "2025-12");
  assert.equal(monthDiff("2025-12", "2027-01"), 13);
  assert.deepEqual(monthRange("2026-12", "2027-02"), ["2026-12", "2027-01", "2027-02"]);
});
