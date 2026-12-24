// Fill after deploying to Rome Hadrian testnet (chain 200010).
// Leave empty to run the built-in demo order book.
window.TIDEPOOL_CONFIG = {
  chainId: 200010,
  chainIdHex: "0x30d4a",
  rpcUrl: "https://hadrian.testnet.romeprotocol.xyz/",
  explorerUrl: "https://explorer.hadrian.testnet.romeprotocol.xyz",
  contractAddress: "0x971d70dA9A043F010DF53301fee49011e6ed7496",
  tokenA: "0xC006F6FEB24efDF5F37290bD2E9E8eF9614f38cE", // e.g. deployed TestToken "tSOL" or canonical wSOL wrapper
  tokenB: "0x648bF8792a20511968c784882F881782834682c5"  // e.g. deployed TestToken "tUSDC" or canonical wUSDC wrapper
};
