import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { replaceAll } from "../js/state/store.js";
import { parseEntries } from "../js/domain/quick-entry.js";
import { sampleData } from "./sample-data.js";

mock.timers.enable({ apis: ["Date"], now: new Date(2026, 2, 15, 12) });
beforeEach(() => replaceAll(sampleData()));
const one = text => parseEntries(text)[0];

test("gasto na conta", () => {
  const r = one("mercado 63,85 pix");
  assert.deepEqual([r.type, r.value, r.cat, r.card || "", r.date], ["despesa", 63.85, "mercado", "", "2026-03-15"]);
});
test("compra parcelada no cartão", () => {
  const r = one("roupas 405,30 em 6x nubank");
  assert.deepEqual([r.value, r.n, r.card, r.cat, r.sub], [405.3, 6, "nubank", "pessoal", "Roupas"]);
});
test("receita de ontem", () => {
  const r = one("ontem recebi 120 do uber");
  assert.deepEqual([r.type, r.value, r.date, r.cat], ["receita", 120, "2026-03-14", "r_uber"]);
});
test("título sem valor vale para as linhas de baixo", () => {
  const rows = parseEntries("Compras no cartão nubank:\nmercado 10\nlanche 20 pix").filter(r => !r.error);
  assert.deepEqual(rows.map(r => [r.value, r.card || ""]), [[10, "nubank"], [20, ""]]);
});
test("linha sem valor avisa em vez de lançar", () => assert.ok(one("nada aqui").error));
