# Tidepool — Cross-VM Limit Swap on Rome

**One escrowed limit-order book on Rome Hadrian testnet, reachable from both EVM and Solana wallets.**

Rome runs an EVM inside a Solana program, so one Solidity deployment is shared state for two
wallet worlds: MetaMask/OKX users call it with their EVM key, and Solana wallet users call the
same contract through their synthetic EVM address (`keccak256(solana_pubkey)[12:]`). Tidepool is
built for that: value is taken as ERC-20 (on Rome, canonical SPL wrappers such as wUSDC/wSOL),
never `msg.value`, so both lanes settle against the same orders with no bridge between them.

> Testnet only. Not audited. No real funds. Rome grants are case-by-case and never automatic —
> nothing here promises a grant, Laurels, or a token.

## What it does

- **Limit orders with escrow** — maker escrows `tokenIn`; any taker fills by paying at least the
  limit `amountOut`; maker can cancel and reclaim. Expiry, self-fill and reentrancy guards included.
- **Swap quote panel** — constant-product quote (0.30% fee), price impact, execution-price chart.
- **Order book UI** — best limit price first, demo book out of the box, live Hadrian reads/writes
  once `app/config.js` points at a deployed contract. Wallet flow adds/switches to Hadrian
  (chain `200010`, gas = test USDC) and asks the user to sign every transaction themselves.

## Quick start

```bash
npm install
npm test          # 5 quote-math unit tests + 4 Hardhat contract tests
npm run demo      # http://localhost:8080  (demo order book, no wallet needed)
```

## Deploy to Rome Hadrian (testnet)

1. Get test USDC (Circle faucet on Ethereum Sepolia or Solana Devnet) and bridge it to Hadrian
   with the Rome Bridge — Hadrian gas is test USDC and Rome runs no faucet of its own.
2. Use a **throwaway testnet key** funded with that test USDC:

   ```bash
   PRIVATE_KEY=0x... npm run deploy:hadrian
   ```

   This deploys `CrossVmLimitSwap` plus two freely-mintable test tokens (tSOL/tUSDC) and prints
   the addresses.
3. Paste the addresses into `app/config.js`. The UI then reads/writes the live book; users sign
   approve/create/fill themselves.
4. Register the app in [Rome Arena](https://arena.mainnet.romeprotocol.xyz/apps/new) and link the
   contract so Rome can see testnet activity. Real users + feedback matter more than the form.

Network: Rome Hadrian · chain ID `200010` · RPC `https://hadrian.testnet.romeprotocol.xyz/` ·
explorer `https://explorer.hadrian.testnet.romeprotocol.xyz` · settles on Solana Devnet.

## Layout

```
contracts/CrossVmLimitSwap.sol   escrowed limit orders + quote helper
contracts/TestToken.sol          mintable test ERC-20 (no value)
app/                             static UI (demo + live modes)
lib/quote.js                     shared swap/limit math (UI + tests)
test/                            node:test unit tests + Hardhat contract tests
scripts/deploy.js                Hadrian deployment
docs/deployment.md               deployment + Arena registration checklist
```

## Security notes

Escrow is released only on fill/cancel by the contract itself; fills are full-amount only in this
MVP. This is unaudited testnet software — do not deploy to Rubicon/mainnet or hold real funds
without an audit Rome accepts.

MIT licensed.
