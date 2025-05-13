import hre from "hardhat";

import * as dotenv from "dotenv";
dotenv.config();


async function main() {
    const ADITokenAddress = "";

    if (["ethereum", "testnet"].includes((process.env.HARDHAT_NETWORK || "").trim())) {
        try {
            await hre.run("verify:verify", {
                address: await hre.upgrades.erc1967.getImplementationAddress(ADITokenAddress),
                constructorArguments: [],
            });
        } catch (err: any) {
            console.error(err.message);
        }

        console.log("\n*********************************************************\n");

        try {
            await hre.run("verify:verify", {
                address: ADITokenAddress,
                constructorArguments: [],
            });
        } catch (err: any) {
            console.error(err.message);
        }
    }
}

main().catch((error) => {
    console.error(error);

    process.exitCode = 1;
});
