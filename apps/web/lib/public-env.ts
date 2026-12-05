import type { PublicAgents } from "@/lib/live";

// NEXT_PUBLIC_* values are inlined at build time only when read as literal property accesses,
// so each one is spelled out. next.config.ts copies them from the root .env (public IDs only).
export const PUBLIC_ENV = {
  topicId: process.env.NEXT_PUBLIC_HCS_TOPIC_ID || null,
  escrowAddress: process.env.NEXT_PUBLIC_PACT_ESCROW_ADDRESS || undefined,
  mirrorUrl: (process.env.NEXT_PUBLIC_HEDERA_MIRROR_URL || "https://testnet.mirrornode.hedera.com/api/v1").replace(/\/+$/, ""),
  treasuryId: process.env.NEXT_PUBLIC_TREASURY_ID || null,
};

export const PUBLIC_AGENTS: PublicAgents = {
  "buyer-a": { id: process.env.NEXT_PUBLIC_BUYER_A_ID, evm: process.env.NEXT_PUBLIC_BUYER_A_EVM },
  "buyer-b": { id: process.env.NEXT_PUBLIC_BUYER_B_ID, evm: process.env.NEXT_PUBLIC_BUYER_B_EVM },
  "buyer-c": { id: process.env.NEXT_PUBLIC_BUYER_C_ID, evm: process.env.NEXT_PUBLIC_BUYER_C_EVM },
  supplier: { id: process.env.NEXT_PUBLIC_SUPPLIER_ID, evm: process.env.NEXT_PUBLIC_SUPPLIER_EVM },
  underwriter: { id: process.env.NEXT_PUBLIC_UNDERWRITER_ID, evm: process.env.NEXT_PUBLIC_UNDERWRITER_EVM },
  treasury: { id: process.env.NEXT_PUBLIC_TREASURY_ID, evm: process.env.NEXT_PUBLIC_TREASURY_EVM },
};
