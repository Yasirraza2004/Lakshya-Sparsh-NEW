import test from "node:test";
import assert from "node:assert/strict";
import { normalizeManualProduct } from "../src/services/manualProductValidation.js";

const market = { category:"Mutual Fund", productName:"Example balanced fund", purchaseDate:"2025-01-01", investedAmount:10000, quantity:100 };
const fixed = { category:"Fixed Deposit", productName:"Bank FD", purchaseDate:"2025-01-01", maturityDate:"2027-01-01", investedAmount:50000, interestRate:7, compounding:"Quarterly" };

test("derives market product unit price from any two amounts", () => {
  const product=normalizeManualProduct(market);
  assert.equal(product.investedAmount,10000);
  assert.equal(product.unitPrice,100);
  assert.equal(product.quantity,100);
});
test("derives market amount from quantity and NAV", () => {
  const product=normalizeManualProduct({ ...market, investedAmount:"", quantity:100, unitPrice:75 });
  assert.equal(product.investedAmount,7500);
});
test("rejects inconsistent amounts and units", () => {
  assert.throws(() => normalizeManualProduct({...market,unitPrice:999}), /does not match/);
});
test("accepts FD dates and optional interest terms", () => {
  const product=normalizeManualProduct(fixed);
  assert.equal(product.category,"Fixed Deposit");
  assert.equal(product.interestRate,7);
});
test("rejects missing amount on deposits", () => {
  assert.throws(() => normalizeManualProduct({...fixed, investedAmount:""}), /invested amount/i);
});
test("rejects invalid date or maturity before start", () => {
  assert.throws(() => normalizeManualProduct({...fixed,purchaseDate:"2025-02-31"}), /calendar date/);
  assert.throws(() => normalizeManualProduct({...fixed,maturityDate:"2024-02-01"}), /later than purchase/);
});
test("rejects injected categories and negative cost", () => {
  assert.throws(() => normalizeManualProduct({...fixed,category:"Admin"}), /supported product/);
  assert.throws(() => normalizeManualProduct({...fixed,investedAmount:-1}), /Investment amount/);
});
