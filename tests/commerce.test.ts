import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateTotals, istDateTime, pinPattern } from "../lib/commerce.ts";
test("quotes shipping at the threshold and applies the coupon on subtotal",()=>{
  assert.deepEqual(calculateTotals(998,"radiance10"),{subtotal:998,discount:99,shipping:79,total:978});
  assert.deepEqual(calculateTotals(999,""),{subtotal:999,discount:0,shipping:0,total:999});
});
test("validates PIN syntax",()=>{
  assert.equal(pinPattern.test("560001"),true);
  assert.equal(pinPattern.test("060001"),false);
  assert.equal(pinPattern.test("50001"),false);
});
test("booking time passes midnight in India independently of host timezone",()=>{
  assert.deepEqual(istDateTime(new Date("2026-01-01T19:00:00Z")),{date:"2026-01-02",time:"00:30"});
});