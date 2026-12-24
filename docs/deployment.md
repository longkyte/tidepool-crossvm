# Deployment + Rome Arena registration checklist

Status: code complete, tests green, **not yet deployed** — deployment needs the owner's wallet
signature and test USDC gas on Hadrian. No real money is involved at any step below.

## 1. Fund a throwaway wallet with test USDC
- Circle faucet: test USDC on Ethereum Sepolia or Solana Devnet.
- Rome Bridge → destination Hadrian (chain 200010). ~0.5 test USDC is plenty for gas.
- Solana-lane testing also needs a little devnet SOL.

## 2. Deploy (owner signs)
```bash
npm install
PRIVATE_KEY=<throwaway testnet key> npm run deploy:hadrian
```
Record: CrossVmLimitSwap address, tSOL, tUSDC, deploy tx hashes.
Then set `contractAddress`, `tokenA`, `tokenB` in `app/config.js` and push.

## 3. Smoke test on Hadrian
- Mint tSOL/tUSDC to two wallets, approve, create one order, fill it from the second wallet,
  cancel another. Verify balances + explorer links.
- If possible, repeat one call from a Solana wallet (synthetic address lane).

## 4. Register in Rome Arena
https://arena.mainnet.romeprotocol.xyz/apps/new
- Name: Tidepool — Cross-VM Limit Swap
- One-liner: "Escrowed limit orders on Rome where EVM and Solana wallets trade against one shared order book."
- Type: Both (EVM + Solana). Website/GitHub: this repo. X: @LongP9981.
- Link the deployed Hadrian contract (by address/tx hash) so activity is tracked.
- Then: get real testnet users + feedback. Grants are case-by-case, never automatic.
