import {ethers, upgrades} from "hardhat";
import * as dotenv from "dotenv";

import {ADI} from "../typechain-types";

dotenv.config();

async function main() {
    const ADIFactory = await ethers.getContractFactory("ADI");
    const ADI: ADI = await upgrades.deployProxy(ADIFactory, [], {
        initializer: "__ADI_init",
    }) as any as ADI;

    await ADI.waitForDeployment();

    console.log("ADI Proxy: ", ADI.target);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
