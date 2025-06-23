import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";
import { ethers, upgrades, network } from "hardhat";
import { MockERC20, ADI } from "../typechain-types";
import { expect } from "chai";

describe("ADI", function () {
  async function preparing() {
    const [service, user1, user2, ...users] = await ethers.getSigners();
    const signersMain = [user1, user2];

    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    const mockERC20 = (await MockERC20Factory.deploy("Mock USDC", "mUSDC")) as any as MockERC20;
    await mockERC20.waitForDeployment();
    await mockERC20.mint(user1.address, BigInt("1000"));
    const erc20List: { USDC: MockERC20 } = { USDC: mockERC20 };

    const ADIFactory = await ethers.getContractFactory("ADI");
    const ADI = (await upgrades.deployProxy(ADIFactory, [], { initializer: "__ADI_init" })) as any as ADI;

    return { service, users, signersMain, erc20List, ADI };
  }

  describe("__ADI_init_", () => {
    it("Should fail if a contract is already initialized", async () => {
      const { ADI } = await loadFixture(preparing);
      await expect(ADI.__ADI_init()).to.be.revertedWithCustomError(ADI, "InvalidInitialization");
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

  describe("mint", function () {
    it("Should correctly mint tokens", async function () {
      const { service, ADI } = await loadFixture(preparing);
      const amountToMint = "100";
      await ADI.mint(service.address, BigInt(amountToMint));
      expect((await ADI.balanceOf(service.address)).toString()).to.equal(amountToMint);
    });
  });

  describe("burn", function () {
    it("Should fail if not a burner tries to burn tokens", async function () {
      const { users, ADI } = await loadFixture(preparing);
      await expect(ADI.connect(users[0]).burn(BigInt("0"))).to.be.revertedWithCustomError(
        ADI,
        "AccessControlUnauthorizedAccount",
      );
    });

    it("Should correctly burn tokens", async function () {
      const { service, ADI } = await loadFixture(preparing);
      const amountToMint = "100";
      await ADI.mint(service.address, BigInt(amountToMint));
      const burnerRole = await ADI.BURNER_ROLE();
      await ADI.grantRole(burnerRole, service.address);
      await ADI.burn(BigInt(amountToMint));
      expect((await ADI.balanceOf(service.address)).toString()).to.equal("0");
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

  describe("additional mint and burn tests", function () {
    it("Non-admin should not mint tokens", async function () {
      const { users, ADI } = await loadFixture(preparing);
      await expect(ADI.connect(users[0]).mint(users[0].address, BigInt("100"))).to.be.revertedWithCustomError(
        ADI,
        "AccessControlUnauthorizedAccount",
      );
    });

    it("Should not burn more tokens than balance", async function () {
      const { users, ADI } = await loadFixture(preparing);
      const amountToMint = "100";
      await ADI.mint(users[0].address, BigInt(amountToMint));
      const burnerRole = await ADI.BURNER_ROLE();
      await ADI.grantRole(burnerRole, users[0].address);
      await expect(ADI.connect(users[0]).burn(BigInt("101"))).to.be.revertedWithCustomError(
        ADI,
        "ERC20InsufficientBalance",
      );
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
      
      const implementationSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
      const implementation = await ethers.provider.getStorage(ADI.target, implementationSlot);
      expect(implementation).to.not.equal(ethers.ZeroHash);
    });

    it("Should be UUPS upgradeable proxy", async function () {
      const { ADI } = await loadFixture(preparing);
      
      expect(typeof ADI.upgradeToAndCall).to.equal('function');

      const implementationSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
      const storedImplementation = await ethers.provider.getStorage(ADI.target, implementationSlot);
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
      const { service, users, ADI } = await loadFixture(preparing);
      
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, service.address);
      
      const implementationSlot = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
      const currentImplementation = await ethers.provider.getStorage(ADI.target, implementationSlot);
      
      const ADIFactory = await ethers.getContractFactory("ADI");
      const newImplementation = await ADIFactory.deploy();
      await newImplementation.waitForDeployment();
      
      expect(await ADI.hasRole(upgraderRole, service.address)).to.be.true;
      
      await expect(ADI.upgradeToAndCall(newImplementation.target, "0x"))
        .to.not.be.reverted;
        
      const newImplementationStored = await ethers.provider.getStorage(ADI.target, implementationSlot);
      expect(newImplementationStored).to.not.equal(currentImplementation);
    });

    it("Should preserve state after upgrade", async function () {
      const { service, users, ADI } = await loadFixture(preparing);
    
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, service.address);
      
      const mintAmount = BigInt("1000");
      await ADI.mint(users[0].address, mintAmount);
      const balanceBefore = await ADI.balanceOf(users[0].address);
      const nameBefore = await ADI.name();
      
      const ADIFactory = await ethers.getContractFactory("ADI");
      const newImplementation = await ADIFactory.deploy();
      await newImplementation.waitForDeployment();
      
      await ADI.upgradeToAndCall(newImplementation.target, "0x");
      
      const balanceAfter = await ADI.balanceOf(users[0].address);
      const nameAfter = await ADI.name();
      
      expect(balanceAfter).to.equal(balanceBefore);
      expect(nameAfter).to.equal(nameBefore);
      expect(balanceAfter).to.equal(mintAmount);
    });

    it("Should emit Upgraded event on successful upgrade", async function () {
      const { service, ADI } = await loadFixture(preparing);
      
      const upgraderRole = await ADI.UPGRADER_ROLE();
      await ADI.grantRole(upgraderRole, service.address);
      
      const ADIFactory = await ethers.getContractFactory("ADI");
      const newImplementation = await ADIFactory.deploy();
      await newImplementation.waitForDeployment();
      
      await expect(ADI.upgradeToAndCall(newImplementation.target, "0x"))
        .to.emit(ADI, "Upgraded")
        .withArgs(newImplementation.target);
    });
  });
});
