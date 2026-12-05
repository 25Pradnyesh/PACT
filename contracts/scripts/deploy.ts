import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { network } from "hardhat";

/** Deploys PactEscrow to the selected network and records the address in ../.env (git-ignored). */
const { viem, networkName } = await network.create();
const escrow = await viem.deployContract("PactEscrow");
console.log(`PactEscrow deployed on ${networkName}: ${escrow.address}`);

if (networkName === "hederaTestnet") {
  const path = "../.env";
  let text = existsSync(path) ? readFileSync(path, "utf8") : "";
  for (const key of ["PACT_ESCROW_ADDRESS", "NEXT_PUBLIC_PACT_ESCROW_ADDRESS"]) {
    const re = new RegExp(`^${key}=.*$`, "m");
    const line = `${key}=${escrow.address}`;
    text = re.test(text) ? text.replace(re, line) : `${text.replace(/\n?$/, "\n")}${line}\n`;
  }
  writeFileSync(path, text);
  console.log(`HashScan: https://hashscan.io/testnet/contract/${escrow.address}`);
}
