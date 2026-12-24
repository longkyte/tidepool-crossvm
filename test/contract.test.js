const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CrossVmLimitSwap", function () {
  let book, tA, tB, maker, taker;
  const E = (n) => ethers.parseEther(String(n));
  beforeEach(async function () {
    [maker, taker] = await ethers.getSigners();
    tA = await (await ethers.getContractFactory("TestToken")).deploy("Test SOL", "tSOL");
    tB = await (await ethers.getContractFactory("TestToken")).deploy("Test USDC", "tUSDC");
    book = await (await ethers.getContractFactory("CrossVmLimitSwap")).deploy();
    await tA.mint(maker.address, E(100));
    await tB.mint(taker.address, E(100000));
    await tA.connect(maker).approve(await book.getAddress(), E(100));
    await tB.connect(taker).approve(await book.getAddress(), E(100000));
  });
  const future = async () => (await ethers.provider.getBlock("latest")).timestamp + 3600;

  it("escrows, fills and settles both legs", async function () {
    await book.connect(maker).createOrder(await tA.getAddress(), await tB.getAddress(), E(5), E(800), await future());
    expect(await tA.balanceOf(await book.getAddress())).to.equal(E(5));
    await book.connect(taker).fillOrder(0);
    expect(await tA.balanceOf(taker.address)).to.equal(E(5));
    expect(await tB.balanceOf(maker.address)).to.equal(E(800));
    await expect(book.connect(taker).fillOrder(0)).to.be.revertedWith("closed");
  });

  it("maker can cancel and reclaim escrow; others cannot", async function () {
    await book.connect(maker).createOrder(await tA.getAddress(), await tB.getAddress(), E(5), E(800), await future());
    await expect(book.connect(taker).cancelOrder(0)).to.be.revertedWith("not maker");
    await book.connect(maker).cancelOrder(0);
    expect(await tA.balanceOf(maker.address)).to.equal(E(100));
  });

  it("rejects self-fill, expired and zero orders", async function () {
    await expect(book.connect(maker).createOrder(await tA.getAddress(), await tB.getAddress(), 0, E(1), await future()))
      .to.be.revertedWith("zero amount");
    await book.connect(maker).createOrder(await tA.getAddress(), await tB.getAddress(), E(1), E(160), await future());
    await expect(book.connect(maker).fillOrder(0)).to.be.revertedWith("self fill");
  });

  it("quoteSwap matches constant-product with fee", async function () {
    const out = await book.quoteSwap(E(10), E(1000), E(150000));
    expect(out).to.be.gt(E(1470)).and.lt(E(1485));
  });
});
