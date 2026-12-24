import { test } from "node:test";
import assert from "node:assert/strict";
import { admitBody } from "./admit";
import { parseAdmitInput } from "./patients";

const form: Record<string, string> = {
  name: "  Test Synthetic ", age: "61", gender: "Female", bloodType: "Unknown",
  chronicConditions: "COPD, , CKD", findings: "ST elevation\n\n", lactate: "4.5", hr: " ",
};
const get = (k: string) => form[k] ?? "";

test("blank vitals are omitted and lists are split", () => {
  const body = admitBody(get);
  assert.deepEqual(body.vitals, { lactate: 4.5 });
  assert.deepEqual(body.chronicConditions, ["COPD", "CKD"]);
  assert.deepEqual(body.findings, ["ST elevation"]);
});

test("form body passes the API schema", () => {
  assert.equal(parseAdmitInput(admitBody(get)).name, "Test Synthetic");
});
