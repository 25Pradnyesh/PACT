import { config as loadEnv } from "dotenv";
loadEnv({ path: "../.env", quiet: true });
import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
        settings: { evmVersion: "shanghai", optimizer: { enabled: true, runs: 200 } },
      },
    },
  },
  networks: {
    hederaTestnet: {
      type: "http",
      chainType: "l1",
      chainId: 296,
      url: configVariable("HEDERA_RPC_URL"),
      accounts: [configVariable("HEDERA_OPERATOR_KEY")],
    },
  },
});
