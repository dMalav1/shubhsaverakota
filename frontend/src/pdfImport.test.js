import test from "node:test";
import assert from "node:assert/strict";
import { parseFiscalPages } from "./pdfImport.js";

function statementRow(number = "A-001", y = 400) {
  return [
    { x: 26, y, text: number },
    { x: 77, y, text: "Owner" },
    { x: 129, y, text: "9876543210" },
    { x: 180, y, text: "V" },
    { x: 220, y, text: "Apr May" },
    { x: 297, y, text: "2" },
    { x: 350, y, text: "Jun" },
    { x: 415, y, text: "1" },
    { x: 490, y, text: "Jul" },
    { x: 560, y, text: "0" },
    { x: 610, y, text: "3" },
    { x: 654, y, text: "1500" },
    { x: 703, y, text: "0" },
    { x: 734, y: y - 7, text: "March" },
    { x: 742, y: y - 7, text: "Till" },
  ];
}

function pageWithRows(...rows) {
  return [
    { x: 226, y: 561, text: "FY2425" },
    { x: 286, y: 561, text: "fy2425" },
    { x: 345, y: 561, text: "FY2526" },
    { x: 404, y: 561, text: "fy2526" },
    { x: 485, y: 561, text: "FY2627" },
    { x: 549, y: 561, text: "fy2627" },
    ...rows.flat(),
  ];
}

test("ignores an overlapping month label in the arrears amount column", () => {
  const [record] = parseFiscalPages([pageWithRows(statementRow())]);

  assert.equal(record.arrearsAmount, 0);
  assert.deepEqual(record.errors, []);
  assert.deepEqual(record.fiscalYearDues, {
    "FY24-25": 2,
    "FY25-26": 1,
    "FY26-27": 0,
  });
});

test("still flags duplicate villa numbers and invalid monthly amounts", () => {
  const first = statementRow();
  const duplicate = statementRow("a-001", 360);
  duplicate.find((item) => item.x === 654).text = "0";
  const records = parseFiscalPages([pageWithRows(first, duplicate)]);

  assert.equal(records.length, 2);
  assert.ok(records[1].errors.includes("duplicate unit number"));
  assert.ok(!records[0].errors.includes("duplicate unit number"));
  assert.ok(records[1].errors.includes("monthly charge invalid"));
});
