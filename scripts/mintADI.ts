import {ContractTransactionResponse} from "ethers";
import {ADI} from "../typechain-types";
import * as dotenv from "dotenv";
import hre from "hardhat";

dotenv.config();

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
