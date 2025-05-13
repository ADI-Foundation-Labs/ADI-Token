import { HardhatUserConfig } from "hardhat/types";

import "@nomicfoundation/hardhat-toolbox";
import "@openzeppelin/hardhat-upgrades";
import "solidity-coverage";

import * as dotenv from "dotenv";
dotenv.config();

const config: HardhatUserConfig = {
    defaultNetwork: "hardhat",
    networks: {
        adi: {
            chainId: Number((process.env.ADI_CHAIN_ID || "").trim()),
            url: (process.env.ADI_RPC || "").trim(),
            accounts: [(process.env.PRIVATE_KEY || "").trim()],
        },
    },
    solidity: {
        compilers: [
            {
                version: "0.8.28",
                settings: {
                    optimizer: {
                        enabled: true,
                        runs: 10_000
                        ,
                    },
                },
            },
        ],
    },
    etherscan: {
        apiKey: {
          adi: "", //no key
        },
        customChains: [
          {
            network: "adi",
            chainId: Number((process.env.ADI_CHAIN_ID || "").trim()),
            urls: {
              apiURL: (process.env.ADI_API_URL || "").trim(),
              browserURL: (process.env.ADI_BROWSER_URL || "").trim(),
            },
          },
        ],
    },
    paths: {
        sources: "./contracts",
        tests: "./test",
        cache: "./cache",
        artifacts: "./artifacts",
    },
};

export default config;
