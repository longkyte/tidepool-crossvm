const { ethers } = require("hardhat");

// Deploys CrossVmLimitSwap + two freely-mintable test tokens to Rome Hadrian.
// Signer needs test USDC for gas (bridge from Sepolia / Solana Devnet).
async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("Set PRIVATE_KEY (throwaway testnet key) first.");
  console.log("Deployer:", deployer.address);
  const book = await (await ethers.getContractFactory("CrossVmLimitSwap")).deploy();
  await book.waitForDeployment();
  const tA = await (await ethers.getContractFactory("TestToken")).deploy("Test SOL", "tSOL");
  await tA.waitForDeployment();
  const tB = await (await ethers.getContractFactory("TestToken")).deploy("Test USDC", "tUSDC");
  await tB.waitForDeployment();
  console.log(JSON.stringify({
    network: "rome-hadrian", chainId: 200010,
    contractAddress: await book.getAddress(),
    tokenA: await tA.getAddress(), tokenB: await tB.getAddress()
  }, null, 2));
  console.log("Paste these into app/config.js, then link the contract in Rome Arena.");
}
main().catch((e) => { console.error(e); process.exit(1); });
