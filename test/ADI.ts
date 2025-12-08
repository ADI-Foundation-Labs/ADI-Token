import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { ethers, upgrades, network } from "hardhat";
import { MockERC20, ADI, ADI_v1 } from "../typechain-types";
import { expect } from "chai";

const IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

async function upgradeToV2ViaCalldata(
  proxyAddress: string,
  newImplementationAddress: string,
  signer: any
): Promise<{ calldata: string; txHash: string }> {
  const iface = new ethers.Interface([
    "function upgradeToAndCall(address newImplementation, bytes memory data)"
  ]);

  const calldata = iface.encodeFunctionData("upgradeToAndCall", [
    newImplementationAddress,
    "0x"
  ]);

  const tx = await signer.sendTransaction({
    to: proxyAddress,
    data: calldata,
  });
  await tx.wait();

  return { calldata, txHash: tx.hash };
}

async function getImplementationAddress(proxyAddress: string): Promise<string> {
  const impl = await ethers.provider.getStorage(proxyAddress, IMPLEMENTATION_SLOT);
  return "0x" + impl.slice(26).toLowerCase();
}

describe("ADI (V2)", function () {
  async function preparing() {
    const [service, user1, user2, ...users] = await ethers.getSigners();
    const signersMain = [user1, user2];

    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    const mockERC20 = (await MockERC20Factory.deploy("Mock USDC", "mUSDC")) as any as MockERC20;
    await mockERC20.waitForDeployment();
    await mockERC20.mint(user1.address, BigInt("1000"));
    const erc20List: { USDC: MockERC20 } = { USDC: mockERC20 };

    const ADIFactory = await ethers.getContractFactory("ADI");
    const ADI = (await upgrades.deployProxy(ADIFactory)) as any as ADI;

    return { service, users, signersMain, erc20List, ADI };
  }

  async function preparingWithV1() {
    const [service, user1, user2, ...users] = await ethers.getSigners();
    const signersMain = [user1, user2];

    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    const mockERC20 = (await MockERC20Factory.deploy("Mock USDC", "mUSDC")) as any as MockERC20;
    await mockERC20.waitForDeployment();
    await mockERC20.mint(user1.address, BigInt("1000"));
    const erc20List: { USDC: MockERC20 } = { USDC: mockERC20 };

    const ADI_v1Factory = await ethers.getContractFactory("ADI_v1");
    const ADI_v1_proxy = (await upgrades.deployProxy(ADI_v1Factory)) as any as ADI_v1;

    return { service, users, signersMain, erc20List, ADI_v1_proxy };
  }

  async function deployV2Implementation(): Promise<string> {
    const ADIv2Factory = await ethers.getContractFactory("ADI");
    const newImplementation = await ADIv2Factory.deploy();
    await newImplementation.waitForDeployment();
    return newImplementation.target as string;
  }

  describe("initialize", () => {
    it("Should fail if a contract is already initialized", async () => {
      const { ADI } = await loadFixture(preparing);
      await expect(ADI.initialize()).to.be.revertedWithCustomError(ADI, "InvalidInitialization");
    });
  });

  describe("rescueNativeToken", function () {
    it("Should correctly rescue native token", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const valueToIncrease = "0x1000000000000000000000000000000";
      const valueToWithdraw = "1000000000000000000";
      await network.provider.send("hardhat_setBalance", [ADI.target, valueToIncrease]);

      const userBalancePrev = await ethers.provider.getBalance(users[0].address);
      const ADIBalancePrev = await ethers.provider.getBalance(ADI.target);

      await ADI.rescueNativeToken(users[0].address, BigInt(valueToWithdraw));

      const userBalanceNow = await ethers.provider.getBalance(users[0].address);
      const ADIBalanceNow = await ethers.provider.getBalance(ADI.target);

      expect(userBalanceNow - userBalancePrev).to.equal(BigInt(valueToWithdraw));
      expect(ADIBalancePrev - ADIBalanceNow).to.equal(BigInt(valueToWithdraw));
    });

    it("Should fail if not an owner tries to rescue native tokens", async function () {
      const { users, ADI } = await loadFixture(preparing);
      await expect(
        ADI.connect(users[0]).rescueNativeToken(users[0].address, BigInt("1")),
      ).to.be.revertedWithCustomError(ADI, "AccessControlUnauthorizedAccount");
    });
  });

  describe("rescueERC20Token", function () {
    it("Should correctly rescue ERC20 tokens", async function () {
      const { ADI, signersMain, erc20List } = await loadFixture(preparing);
      const { USDC } = erc20List;
      const amount = "100";

      await USDC.connect(signersMain[0]).transfer(ADI.target, BigInt(amount));
      const userBalancePrev = await USDC.balanceOf(signersMain[0].address);
      await ADI.rescueERC20Token(USDC.target, signersMain[0].address, BigInt(amount));
      const userBalanceNow = await USDC.balanceOf(signersMain[0].address);

      expect(userBalanceNow - userBalancePrev).to.equal(BigInt(amount));
    });

    it("Should fail if not an owner tries to rescue ERC20 tokens", async function () {
      const { ADI, signersMain, erc20List } = await loadFixture(preparing);
      const { USDC } = erc20List;
      const amount = "100";

      await expect(
        ADI.connect(signersMain[0]).rescueERC20Token(USDC.target, signersMain[0].address, BigInt(amount)),
      ).to.be.revertedWithCustomError(ADI, "AccessControlUnauthorizedAccount");
    });
  });

  describe("role management", function () {
    it("Admin should successfully grant BURNER_ROLE", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const burnerRole = await ADI.BURNER_ROLE();
      await ADI.grantRole(burnerRole, users[0].address);
      expect(await ADI.hasRole(burnerRole, users[0].address)).to.be.true;
    });

    it("Admin should successfully revoke BURNER_ROLE", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const burnerRole = await ADI.BURNER_ROLE();
      await ADI.grantRole(burnerRole, users[0].address);
      await ADI.revokeRole(burnerRole, users[0].address);
      expect(await ADI.hasRole(burnerRole, users[0].address)).to.be.false;
    });

    it("Non-admin should not grant role", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const burnerRole = await ADI.BURNER_ROLE();
      await expect(ADI.connect(users[0]).grantRole(burnerRole, users[1].address)).to.be.revertedWithCustomError(
        ADI,
        "AccessControlUnauthorizedAccount",
      );
    });

    it("Should have BURNER_ROLE constant defined", async function () {
      const { ADI } = await loadFixture(preparing);
      const burnerRole = await ADI.BURNER_ROLE();
      expect(burnerRole).to.equal(ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE")));
    });
  });

  describe("zero address checks", function () {
    it("Should not rescue native tokens to zero address", async function () {
      const { ADI } = await loadFixture(preparing);
      await expect(ADI.rescueNativeToken(ethers.ZeroAddress, BigInt("1"))).to.be.revertedWithCustomError(
        ADI,
        "OnlyNonZeroAddress",
      );
    });

    it("Should not rescue ERC20 tokens to zero address", async function () {
      const { ADI, erc20List } = await loadFixture(preparing);
      const { USDC } = erc20List;
      await expect(ADI.rescueERC20Token(USDC.target, ethers.ZeroAddress, BigInt("1"))).to.be.revertedWithCustomError(
        ADI,
        "OnlyNonZeroAddress",
      );
    });

    it("Should not rescue ERC20 tokens with zero token address", async function () {
      const { ADI, users } = await loadFixture(preparing);
      await expect(
        ADI.rescueERC20Token(ethers.ZeroAddress, users[0].address, BigInt("1")),
      ).to.be.revertedWithCustomError(ADI, "OnlyNonZeroAddress");
    });
  });

  describe("events", function () {
    it("Should emit NativeTokenRescue event", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const valueToWithdraw = "1000000000000000000";
      await network.provider.send("hardhat_setBalance", [ADI.target, "0x1000000000000000000000000000000"]);
      await expect(ADI.rescueNativeToken(users[0].address, BigInt(valueToWithdraw)))
        .to.emit(ADI, "NativeTokenRescue")
        .withArgs(users[0].address, BigInt(valueToWithdraw));
    });

    it("Should emit ERC20TokenRescue event", async function () {
      const { ADI, signersMain, erc20List } = await loadFixture(preparing);
      const { USDC } = erc20List;
      const amount = "100";
      await USDC.connect(signersMain[0]).transfer(ADI.target, BigInt(amount));
      await expect(ADI.rescueERC20Token(USDC.target, signersMain[0].address, BigInt(amount)))
        .to.emit(ADI, "ERC20TokenRescue")
        .withArgs(USDC.target, signersMain[0].address, BigInt(amount));
    });
  });

  describe("UUPS Upgrade", function () {
    it("Should have UPGRADER_ROLE constant defined", async function () {
      const { ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      expect(upgraderRole).to.not.be.undefined;
      expect(upgraderRole).to.equal(ethers.keccak256(ethers.toUtf8Bytes("UPGRADER_ROLE")));
    });

    it("Should not grant UPGRADER_ROLE to anyone by default", async function () {
      const { service, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      expect(await ADI.hasRole(upgraderRole, service.address)).to.be.false;
    });

    it("Admin should successfully grant UPGRADER_ROLE", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, users[0].address);
      expect(await ADI.hasRole(upgraderRole, users[0].address)).to.be.true;
    });

    it("Admin should successfully revoke UPGRADER_ROLE", async function () {
      const { service, users, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, users[0].address);
      await ADI.revokeRole(upgraderRole, users[0].address);
      expect(await ADI.hasRole(upgraderRole, users[0].address)).to.be.false;
    });

    it("Non-admin should not grant UPGRADER_ROLE", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await expect(ADI.connect(users[0]).grantRole(upgraderRole, users[1].address))
        .to.be.revertedWithCustomError(ADI, "AccessControlUnauthorizedAccount");
    });

    it("Should have implementation slot set correctly", async function () {
      const { ADI } = await loadFixture(preparing);
      const implementation = await ethers.provider.getStorage(ADI.target, IMPLEMENTATION_SLOT);
      expect(implementation).to.not.equal(ethers.ZeroHash);
    });

    it("Should be UUPS upgradeable proxy", async function () {
      const { ADI } = await loadFixture(preparing);
      expect(typeof ADI.upgradeToAndCall).to.equal('function');
      const storedImplementation = await ethers.provider.getStorage(ADI.target, IMPLEMENTATION_SLOT);
      expect(storedImplementation).to.not.equal(ethers.ZeroHash);
    });

    it("Should prevent upgrade without UPGRADER_ROLE", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const mockImplementation = users[0].address;
      const callData = "0x";
      await expect(ADI.connect(users[0]).upgradeToAndCall(mockImplementation, callData))
        .to.be.revertedWithCustomError(ADI, "AccessControlUnauthorizedAccount");
    });

    it("Should allow upgrade with UPGRADER_ROLE", async function () {
      const { service, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, service.address);
      const implBefore = await getImplementationAddress(ADI.target as string);
      const newImplAddress = await deployV2Implementation();
      const { calldata } = await upgradeToV2ViaCalldata(ADI.target as string, newImplAddress, service);
      const implAfter = await getImplementationAddress(ADI.target as string);
      expect(implAfter).to.not.equal(implBefore);
      expect(implAfter).to.equal(newImplAddress.toLowerCase());
      console.log("Upgrade calldata:", calldata);
    });

    it("Should emit Upgraded event on successful upgrade", async function () {
      const { service, ADI } = await loadFixture(preparing);
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      const iface = new ethers.Interface([
        "function upgradeToAndCall(address newImplementation, bytes memory data)"
      ]);
      const calldata = iface.encodeFunctionData("upgradeToAndCall", [newImplAddress, "0x"]);
      await expect(service.sendTransaction({ to: ADI.target, data: calldata }))
        .to.emit(ADI, "Upgraded")
        .withArgs(newImplAddress);
    });
  });

  describe("Upgrade from V1 to V2", function () {
    it("Should successfully upgrade from V1 to V2", async function () {
      const { service, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const implBefore = await getImplementationAddress(ADI_v1_proxy.target as string);
      const newImplAddress = await deployV2Implementation();
      const { calldata } = await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const implAfter = await getImplementationAddress(ADI_v1_proxy.target as string);
      expect(implAfter).to.not.equal(implBefore);
      expect(implAfter).to.equal(newImplAddress.toLowerCase());
      console.log("V1->V2 upgrade calldata:", calldata);
    });

    it("Should preserve token balances after upgrade from V1 to V2", async function () {
      const { service, users, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const mintAmount = BigInt("1000000000000000000000");
      await ADI_v1_proxy.mint(users[0].address, mintAmount);
      await ADI_v1_proxy.mint(users[1].address, mintAmount * BigInt(2));
      const balanceUser0Before = await ADI_v1_proxy.balanceOf(users[0].address);
      const balanceUser1Before = await ADI_v1_proxy.balanceOf(users[1].address);
      const totalSupplyBefore = await ADI_v1_proxy.totalSupply();
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      const balanceUser0After = await ADI_v2_proxy.balanceOf(users[0].address);
      const balanceUser1After = await ADI_v2_proxy.balanceOf(users[1].address);
      const totalSupplyAfter = await ADI_v2_proxy.totalSupply();
      expect(balanceUser0After).to.equal(balanceUser0Before);
      expect(balanceUser1After).to.equal(balanceUser1Before);
      expect(totalSupplyAfter).to.equal(totalSupplyBefore);
    });

    it("Should preserve roles after upgrade from V1 to V2", async function () {
      const { service, users, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const burnerRole = await ADI_v1_proxy.BURNER_ROLE();
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      const adminRole = await ADI_v1_proxy.DEFAULT_ADMIN_ROLE();
      await ADI_v1_proxy.grantRole(burnerRole, users[0].address);
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      expect(await ADI_v2_proxy.hasRole(adminRole, service.address)).to.be.true;
      expect(await ADI_v2_proxy.hasRole(burnerRole, users[0].address)).to.be.true;
      expect(await ADI_v2_proxy.hasRole(upgraderRole, service.address)).to.be.true;
    });

    it("Should preserve token name and symbol after upgrade from V1 to V2", async function () {
      const { service, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const nameBefore = await ADI_v1_proxy.name();
      const symbolBefore = await ADI_v1_proxy.symbol();
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      expect(await ADI_v2_proxy.name()).to.equal(nameBefore);
      expect(await ADI_v2_proxy.symbol()).to.equal(symbolBefore);
    });

    it("Should not have mint function after upgrade to V2", async function () {
      const { service, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      expect((ADI_v2_proxy as any).mint).to.be.undefined;
    });

    it("Should not have burn function after upgrade to V2", async function () {
      const { service, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      expect((ADI_v2_proxy as any).burn).to.be.undefined;
    });

    it("Should allow transfers after upgrade from V1 to V2", async function () {
      const { service, users, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const mintAmount = BigInt("1000000000000000000000");
      await ADI_v1_proxy.mint(users[0].address, mintAmount);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      const transferAmount = BigInt("100000000000000000000");
      await ADI_v2_proxy.connect(users[0]).transfer(users[1].address, transferAmount);
      expect(await ADI_v2_proxy.balanceOf(users[1].address)).to.equal(transferAmount);
      expect(await ADI_v2_proxy.balanceOf(users[0].address)).to.equal(mintAmount - transferAmount);
    });

    it("Should allow approve and transferFrom after upgrade from V1 to V2", async function () {
      const { service, users, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const mintAmount = BigInt("1000000000000000000000");
      await ADI_v1_proxy.mint(users[0].address, mintAmount);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      const approveAmount = BigInt("500000000000000000000");
      await ADI_v2_proxy.connect(users[0]).approve(users[1].address, approveAmount);
      const transferAmount = BigInt("100000000000000000000");
      await ADI_v2_proxy.connect(users[1]).transferFrom(users[0].address, users[2].address, transferAmount);
      expect(await ADI_v2_proxy.balanceOf(users[2].address)).to.equal(transferAmount);
      expect(await ADI_v2_proxy.allowance(users[0].address, users[1].address)).to.equal(approveAmount - transferAmount);
    });

    it("Should preserve allowances after upgrade from V1 to V2", async function () {
      const { service, users, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const mintAmount = BigInt("1000000000000000000000");
      await ADI_v1_proxy.mint(users[0].address, mintAmount);
      const approveAmount = BigInt("500000000000000000000");
      await ADI_v1_proxy.connect(users[0]).approve(users[1].address, approveAmount);
      const allowanceBefore = await ADI_v1_proxy.allowance(users[0].address, users[1].address);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      expect(await ADI_v2_proxy.allowance(users[0].address, users[1].address)).to.equal(allowanceBefore);
    });

    it("Rescue functions should work after upgrade from V1 to V2", async function () {
      const { service, users, signersMain, erc20List, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const { USDC } = erc20List;
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const newImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, newImplAddress, service);
      const ADI_v2_proxy = await ethers.getContractAt("ADI", ADI_v1_proxy.target);
      const amount = BigInt("100");
      await USDC.connect(signersMain[0]).transfer(ADI_v2_proxy.target, amount);
      const userBalancePrev = await USDC.balanceOf(users[1].address);
      await ADI_v2_proxy.rescueERC20Token(USDC.target, users[1].address, amount);
      const userBalanceNow = await USDC.balanceOf(users[1].address);
      expect(userBalanceNow - userBalancePrev).to.equal(amount);
      const valueToWithdraw = BigInt("1000000000000000000");
      await network.provider.send("hardhat_setBalance", [ADI_v2_proxy.target, "0x1000000000000000000000000000000"]);
      const nativeBalancePrev = await ethers.provider.getBalance(users[2].address);
      await ADI_v2_proxy.rescueNativeToken(users[2].address, valueToWithdraw);
      const nativeBalanceNow = await ethers.provider.getBalance(users[2].address);
      expect(nativeBalanceNow - nativeBalancePrev).to.equal(valueToWithdraw);
    });

    it("Should allow further upgrades after upgrading from V1 to V2", async function () {
      const { service, ADI_v1_proxy } = await loadFixture(preparingWithV1);
      const upgraderRole = await ADI_v1_proxy.UPGRADER_ROLE();
      await ADI_v1_proxy.grantRole(upgraderRole, service.address);
      const v2ImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, v2ImplAddress, service);
      const implAfterFirstUpgrade = await getImplementationAddress(ADI_v1_proxy.target as string);
      expect(implAfterFirstUpgrade).to.equal(v2ImplAddress.toLowerCase());
      const anotherV2ImplAddress = await deployV2Implementation();
      await upgradeToV2ViaCalldata(ADI_v1_proxy.target as string, anotherV2ImplAddress, service);
      const implAfterSecondUpgrade = await getImplementationAddress(ADI_v1_proxy.target as string);
      expect(implAfterSecondUpgrade).to.equal(anotherV2ImplAddress.toLowerCase());
      expect(implAfterSecondUpgrade).to.not.equal(implAfterFirstUpgrade);
    });
  });
});
