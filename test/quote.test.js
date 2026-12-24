const { test } = require("node:test");
const assert = require("node:assert");
const Q = require("../lib/quote.js");

test("quoteSwap applies 0.30% fee constant-product", () => {
  const out = Q.quoteSwap(10, 1000, 150000);
  assert.ok(out > 1470 && out < 1485, `got ${out}`);
});
test("quoteSwap rejects zero", () => assert.throws(() => Q.quoteSwap(0, 1, 1)));
test("price impact grows with size", () => {
  assert.ok(Q.priceImpact(100, 1000, 150000) > Q.priceImpact(1, 1000, 150000));
});
test("limitPrice and sorting best first", () => {
  const orders = [
    { amountIn: 5, amountOut: 790 }, { amountIn: 2, amountOut: 330 }, { amountIn: 10, amountOut: 1500 }
  ];
  assert.strictEqual(Q.limitPrice(2, 330), 165);
  assert.strictEqual(Q.sortOrders(orders)[0].amountOut, 330);
});
test("isFillable respects expiry/closed", () => {
  assert.strictEqual(Q.isFillable({ expiry: 200, filled: false, cancelled: false }, 100), true);
  assert.strictEqual(Q.isFillable({ expiry: 50, filled: false, cancelled: false }, 100), false);
  assert.strictEqual(Q.isFillable({ expiry: 200, filled: true, cancelled: false }, 100), false);
});
