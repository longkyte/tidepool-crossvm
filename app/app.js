(function () {
  "use strict";
  const Q = window.TidepoolQuote;
  const cfg = window.TIDEPOOL_CONFIG;
  const $ = (id) => document.getElementById(id);
  const RESERVE_IN = 1000, RESERVE_OUT = 150000;
  const ABI = [
    "function orderCount() view returns (uint256)",
    "function getOrder(uint256) view returns (tuple(address maker,address tokenIn,address tokenOut,uint256 amountIn,uint256 amountOut,uint64 expiry,bool filled,bool cancelled))",
    "function createOrder(address,address,uint256,uint256,uint64) returns (uint256)",
    "function fillOrder(uint256)",
    "function cancelOrder(uint256)"
  ];
  const ERC20 = ["function approve(address,uint256) returns (bool)", "function allowance(address,address) view returns (uint256)", "function mint(address,uint256)"];
  let account = null;
  const now = () => Math.floor(Date.now() / 1000);
  let demoOrders = [
    { id: 0, maker: "0x7a3f…91c2", amountIn: 5, amountOut: 790, expiry: now() + 20 * 3600, filled: false, cancelled: false },
    { id: 1, maker: "Solana lane · 9xQe…m4Rt", amountIn: 12, amountOut: 1860, expiry: now() + 8 * 3600, filled: false, cancelled: false },
    { id: 2, maker: "0x41bd…07aa", amountIn: 2.5, amountOut: 402, expiry: now() + 40 * 3600, filled: false, cancelled: false }
  ];
  const live = () => Boolean(cfg.contractAddress && window.ethers);

  function setStatus(msg) { $("status").textContent = msg; }
  function fmt(n, d = 2) { return Number(n).toLocaleString("en-US", { maximumFractionDigits: d }); }

  function renderQuote() {
    const amount = parseFloat($("swapIn").value) || 0;
    if (amount > 0) {
      $("swapOut").textContent = fmt(Q.quoteSwap(amount, RESERVE_IN, RESERVE_OUT)) + " tUSDC";
      $("impact").textContent = Q.priceImpact(amount, RESERVE_IN, RESERVE_OUT).toFixed(2) + "%";
    } else { $("swapOut").textContent = "— tUSDC"; $("impact").textContent = "—"; }
    const a = parseFloat($("ordIn").value) || 0, b = parseFloat($("ordOut").value) || 0;
    $("limitPrice").textContent = a > 0 ? fmt(Q.limitPrice(a, b)) + " tUSDC / tSOL" : "—";
    drawChart();
  }
  function drawChart() {
    const c = $("chart"), ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#4fd1c5"; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = 0; x <= c.width; x += 8) {
      const amt = 1 + (x / c.width) * 99;
      const px = Q.quoteSwap(amt, RESERVE_IN, RESERVE_OUT) / amt; // exec price 150→~137
      const y = c.height - ((px - 130) / 25) * c.height;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#9aa6d6"; ctx.font = "12px system-ui";
    ctx.fillText("execution price vs size (1–100 tSOL)", 10, 16);
  }

  function renderOrders(orders) {
    const open = Q.sortOrders(orders.filter((o) => Q.isFillable(o, now())));
    $("statOrders").textContent = open.length;
    $("statBest").textContent = open.length ? fmt(Q.limitPrice(open[0].amountIn, open[0].amountOut)) : "—";
    $("ordersBody").innerHTML = open.map((o) => `
      <tr><td>${o.id}</td><td>${o.maker}</td><td>${fmt(o.amountIn, 4)} tSOL</td>
      <td>${fmt(o.amountOut)} tUSDC</td><td>${fmt(Q.limitPrice(o.amountIn, o.amountOut))}</td>
      <td>${new Date(o.expiry * 1000).toLocaleString()}</td>
      <td><button data-fill="${o.id}">Fill</button></td></tr>`).join("") ||
      '<tr><td colspan="7" class="muted">No open orders.</td></tr>';
    document.querySelectorAll("[data-fill]").forEach((b) =>
      b.addEventListener("click", () => fillOrder(Number(b.dataset.fill))));
  }

  async function loadOrders() {
    if (!live()) { $("netBadge").textContent = "Demo order book"; renderOrders(demoOrders); return; }
    $("netBadge").textContent = "Hadrian live · " + cfg.contractAddress.slice(0, 8) + "…";
    const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);
    const c = new ethers.Contract(cfg.contractAddress, ABI, provider);
    const count = Number(await c.orderCount());
    const orders = [];
    for (let i = Math.max(0, count - 50); i < count; i++) {
      const o = await c.getOrder(i);
      orders.push({ id: i, maker: o.maker.slice(0, 6) + "…" + o.maker.slice(-4),
        amountIn: Number(ethers.formatEther(o.amountIn)), amountOut: Number(ethers.formatEther(o.amountOut)),
        expiry: Number(o.expiry), filled: o.filled, cancelled: o.cancelled });
    }
    renderOrders(orders);
  }

  // Mirror deploy.html: prefer OKX explicitly (window.ethereum may point at
  // another wallet/shim), request accounts BEFORE switching chain, and skip
  // the switch entirely when already on Hadrian. The old flow switched first
  // via window.ethereum on every action; that request can hang silently in
  // OKX with no popup, so Mint never reached eth_sendTransaction.
  function walletProvider() {
    const injected = window.okxwallet;
    const wallet = (injected && injected.ethereum) || injected || window.ethereum;
    if (!wallet || typeof wallet.request !== "function")
      throw new Error("No OKX/EVM wallet found. Install or unlock OKX Wallet, then reload.");
    return wallet;
  }
  function withTimeout(promise, ms, label) {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label + " timed out after " + ms / 1000 +
        "s — check the OKX popup/pending requests, then retry.")), ms);
    })]).finally(() => clearTimeout(timer));
  }
  async function signerContract() {
    const wallet = walletProvider();
    setStatus("Connecting wallet — approve in the OKX popup if asked…");
    const accounts = await withTimeout(
      wallet.request({ method: "eth_requestAccounts" }), 120000, "Wallet connect");
    if (!accounts || !accounts.length) throw new Error("No account returned by wallet.");
    account = accounts[0];
    let chainId = parseInt(await wallet.request({ method: "eth_chainId" }), 16);
    if (chainId !== cfg.chainId) {
      setStatus("Switching to Rome Hadrian — approve in OKX if asked…");
      try {
        await withTimeout(wallet.request({ method: "wallet_switchEthereumChain",
          params: [{ chainId: cfg.chainIdHex }] }), 120000, "Switch to Hadrian");
      } catch (e) {
        if (e.code !== 4902 && !/unrecognized|not added|unknown chain/i.test(e.message || "")) throw e;
        await withTimeout(wallet.request({ method: "wallet_addEthereumChain", params: [{
          chainId: cfg.chainIdHex, chainName: "Rome Hadrian", rpcUrls: [cfg.rpcUrl],
          nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
          blockExplorerUrls: [cfg.explorerUrl] }] }), 120000, "Add Hadrian network");
        await withTimeout(wallet.request({ method: "wallet_switchEthereumChain",
          params: [{ chainId: cfg.chainIdHex }] }), 120000, "Switch to Hadrian");
      }
      chainId = parseInt(await wallet.request({ method: "eth_chainId" }), 16);
      if (chainId !== cfg.chainId)
        throw new Error("Wallet is on chain " + chainId + ", expected Rome Hadrian " +
          cfg.chainId + ". Switch network in OKX and retry.");
    }
    const signer = await new ethers.BrowserProvider(wallet).getSigner();
    account = await signer.getAddress();
    $("connectBtn").textContent = account.slice(0, 6) + "…" + account.slice(-4);
    return { signer, contract: new ethers.Contract(cfg.contractAddress, ABI, signer) };
  }

  async function createOrder() {
    const a = parseFloat($("ordIn").value), b = parseFloat($("ordOut").value), h = parseFloat($("ordHours").value);
    if (!(a > 0 && b > 0 && h > 0)) return setStatus("Enter positive amounts and expiry.");
    if (!live()) {
      demoOrders.push({ id: demoOrders.length, maker: account ? account.slice(0, 6) + "…" + account.slice(-4) : "you (demo)",
        amountIn: a, amountOut: b, expiry: now() + h * 3600, filled: false, cancelled: false });
      renderOrders(demoOrders);
      return setStatus("Demo order added. Deploy to Hadrian + set config.js for live escrow.");
    }
    try {
      setStatus("Waiting for your wallet signature…");
      const { signer, contract } = await signerContract();
      const token = new ethers.Contract(cfg.tokenA, ERC20, signer);
      const amountIn = ethers.parseEther(String(a));
      if ((await token.allowance(account, cfg.contractAddress)) < amountIn)
        await (await token.approve(cfg.contractAddress, amountIn)).wait();
      const tx = await contract.createOrder(cfg.tokenA, cfg.tokenB, amountIn,
        ethers.parseEther(String(b)), now() + Math.round(h * 3600));
      await tx.wait();
      setStatus("Order created on Hadrian: " + tx.hash.slice(0, 14) + "…");
      loadOrders();
    } catch (e) { setStatus("Failed: " + (e.shortMessage || e.message)); }
  }

  async function fillOrder(id) {
    if (!live()) {
      const o = demoOrders.find((x) => x.id === id);
      if (o) { o.filled = true; renderOrders(demoOrders); setStatus("Demo order #" + id + " filled."); }
      return;
    }
    try {
      setStatus("Waiting for your wallet signature…");
      const { signer, contract } = await signerContract();
      const o = await contract.getOrder(id);
      const token = new ethers.Contract(cfg.tokenB, ERC20, signer);
      if ((await token.allowance(account, cfg.contractAddress)) < o.amountOut)
        await (await token.approve(cfg.contractAddress, o.amountOut)).wait();
      const tx = await contract.fillOrder(id);
      await tx.wait();
      setStatus("Filled on Hadrian: " + tx.hash.slice(0, 14) + "…");
      loadOrders();
    } catch (e) { setStatus("Failed: " + (e.shortMessage || e.message)); }
  }

  $("connectBtn").addEventListener("click", async () => {
    try { await signerContract(); setStatus("Connected on Rome Hadrian."); }
    catch (e) { setStatus(e.message); }
  });
  let minting = false;
  async function mintTestTokens() {
    if (minting) return setStatus("Mint already in progress — check the OKX popup.");
    minting = true;
    $("mintBtn").disabled = true;
    try {
      const { signer } = await signerContract();
      // Explicit gasLimit skips a wallet-side eth_estimateGas round-trip
      // (Hadrian estimate for mint is ~624k; 900k is a safe ceiling).
      setStatus("Mint 1/2: sign 10 tSOL in OKX…");
      const txA = await new ethers.Contract(cfg.tokenA, ERC20, signer)
        .mint(account, ethers.parseEther("10"), { gasLimit: 900000 });
      setStatus("Mint 1/2 sent " + txA.hash.slice(0, 14) + "… waiting for confirmation…");
      await txA.wait();
      setStatus("Mint 2/2: sign 1,000 tUSDC in OKX…");
      const txB = await new ethers.Contract(cfg.tokenB, ERC20, signer)
        .mint(account, ethers.parseEther("1000"), { gasLimit: 900000 });
      setStatus("Mint 2/2 sent " + txB.hash.slice(0, 14) + "… waiting for confirmation…");
      await txB.wait();
      setStatus("Minted 10 tSOL + 1,000 tUSDC. Now create a small order.");
    } catch (e) {
      console.error("Mint failed", e);
      setStatus("Mint failed: " + (e.shortMessage || e.message));
    } finally { minting = false; $("mintBtn").disabled = false; }
  }
  $("mintBtn").addEventListener("click", mintTestTokens);
  $("createBtn").addEventListener("click", createOrder);
  $("refreshBtn").addEventListener("click", loadOrders);
  ["swapIn", "ordIn", "ordOut"].forEach((id) => $(id).addEventListener("input", renderQuote));
  renderQuote();
  loadOrders().catch((e) => setStatus("Load failed: " + e.message));
})();
