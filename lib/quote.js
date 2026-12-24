// Shared swap/limit math for UI + tests. No dependencies.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TidepoolQuote = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function quoteSwap(amountIn, reserveIn, reserveOut, feeBps = 30) {
    if (!(amountIn > 0) || !(reserveIn > 0) || !(reserveOut > 0)) throw new Error("zero input");
    const inWithFee = amountIn * (10000 - feeBps);
    return (inWithFee * reserveOut) / (reserveIn * 10000 + inWithFee);
  }
  function priceImpact(amountIn, reserveIn, reserveOut) {
    const spot = reserveOut / reserveIn;
    const exec = quoteSwap(amountIn, reserveIn, reserveOut) / amountIn;
    return Math.max(0, (1 - exec / spot) * 100);
  }
  // Limit price: tokenOut received per 1 tokenIn escrowed.
  function limitPrice(amountIn, amountOut) {
    if (!(amountIn > 0)) throw new Error("zero input");
    return amountOut / amountIn;
  }
  function isFillable(order, nowSeconds) {
    return !order.filled && !order.cancelled && nowSeconds <= order.expiry;
  }
  // Best (highest amountOut per amountIn) open order first.
  function sortOrders(orders) {
    return [...orders].sort((a, b) => limitPrice(b.amountIn, b.amountOut) - limitPrice(a.amountIn, a.amountOut));
  }
  return { quoteSwap, priceImpact, limitPrice, isFillable, sortOrders };
});
