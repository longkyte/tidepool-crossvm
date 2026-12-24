require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");

// Rome Hadrian testnet: chain 200010, gas = test USDC (no real value).
// PRIVATE_KEY must be a throwaway testnet key funded with test USDC via the
// Rome Bridge. Never put a mainnet key here.
const key = process.env.PRIVATE_KEY;
module.exports = {
  solidity: { version: "0.8.24", settings: { optimizer: { enabled: true, runs: 200 } } },
  networks: {
    hadrian: {
      url: process.env.HADRIAN_RPC || "https://hadrian.testnet.romeprotocol.xyz/",
      chainId: 200010,
      accounts: key ? [key] : []
    }
  }
};
