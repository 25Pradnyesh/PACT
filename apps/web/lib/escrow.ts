import { CoalitionState } from "@pact/core";
import { createPublicClient, defineChain, http, type Hex } from "viem";

// Hedera testnet EVM through the public Hashio JSON-RPC relay (read only, no key).
const hederaTestnet = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_HEDERA_RPC_URL || "https://testnet.hashio.io/api"] } },
});

const client = createPublicClient({ chain: hederaTestnet, transport: http() });

// Only the getCoalition view of PactEscrow.sol, copied from agents/src/lib/escrowAbi.ts.
const abi = [
  {
    type: "function",
    name: "getCoalition",
    stateMutability: "view",
    inputs: [{ name: "id", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "state", type: "uint8" },
          { name: "orchestrator", type: "address" },
          { name: "supplier", type: "address" },
          { name: "underwriter", type: "address" },
          { name: "treasury", type: "address" },
          { name: "fundingDeadline", type: "uint64" },
          { name: "deliveryDeadline", type: "uint64" },
          { name: "minCollateral", type: "uint256" },
          { name: "maxFee", type: "uint256" },
          { name: "collateral", type: "uint256" },
          { name: "fee", type: "uint256" },
          { name: "deliveryHash", type: "bytes32" },
          { name: "buyers", type: "address[3]" },
          { name: "shares", type: "uint256[3]" },
          { name: "deposited", type: "bool[3]" },
          { name: "confirmed", type: "bool[3]" },
          { name: "depositCount", type: "uint8" },
          { name: "receiptCount", type: "uint8" },
          { name: "supplierPaid", type: "bool" },
        ],
      },
    ],
  },
] as const;

export type EscrowSnapshot = {
  state: CoalitionState;
  /** Tinybars: inside Hedera's EVM msg.value is in tinybars (see PactEscrow.sol). */
  collateralTinybar: bigint;
  depositCount: number;
  receiptCount: number;
  supplierPaid: boolean;
  deliveryCommitted: boolean;
};

const ZERO_HASH = `0x${"0".repeat(64)}`;

export async function readEscrow(escrow: Hex, coalitionId: Hex): Promise<EscrowSnapshot> {
  const c = await client.readContract({ address: escrow, abi, functionName: "getCoalition", args: [coalitionId] });
  return {
    state: c.state as CoalitionState,
    collateralTinybar: c.collateral,
    depositCount: c.depositCount,
    receiptCount: c.receiptCount,
    supplierPaid: c.supplierPaid,
    deliveryCommitted: c.deliveryHash !== ZERO_HASH,
  };
}
