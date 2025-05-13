import {ContractTransactionResponse} from "ethers";
import hre from "hardhat";

import * as dotenv from "dotenv";
dotenv.config();

import {ADI} from "../typechain-types";

async function main() {
    const ADITokenAddress = "";
    const mintToAddress = "";
    const amount = 0n;

    const tokenProxy: ADI = await hre.ethers.getContractAt("ADI", ADITokenAddress) as any as ADI;

    let tx: ContractTransactionResponse = await tokenProxy.mint(mintToAddress, amount);

    await tx.wait();
}

main().catch((error) => {
    console.error(error);

    process.exitCode = 1;
});
