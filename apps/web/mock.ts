import {
  CoalitionState,
  type AgentIdentity,
  type Coalition,
  type EvidenceItem,
  type GuardrailResult,
  type HcsMessage,
  type LedgerEntry,
  type LoadState,
  type Sku,
  type SupplierQuote,
  type SwapQuote,
  type TreasuryPolicy,
} from "@pact/core";

export const MOCK_SKU: Sku = {
  id: "MKT-DATA-1K",
  name: "Market-data API credits (1,000)",
  unitsPerLot: 1000,
};

export const MOCK_COALITION_ID =
  "0x7a9c4e1b2d8f05a3c6e91b4d7f2a5c8e0b3d6f9a1c4e7b0d2f5a8c1e4b7d0a3c" as const;

export const MOCK_DELIVERY_HASH =
  "0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08" as const;

export const MOCK_AGENTS: AgentIdentity[] = [
  {
    ensName: "buyer-a.pactdemo.eth",
    role: "buyer",
    hederaAccountId: "0.0.5104201",
    evmAddress: "0x1111111111111111111111111111111111110001",
    endpoint: "https://agents.pactdemo.eth/buyer-a",
    description: "Quant desk buyer agent A (1,000 credits)",
    resolvedFromEns: true,
  },
  {
    ensName: "buyer-b.pactdemo.eth",
    role: "buyer",
    hederaAccountId: "0.0.5104202",
    evmAddress: "0x1111111111111111111111111111111111110002",
    endpoint: "https://agents.pactdemo.eth/buyer-b",
    description: "Execution desk buyer agent B (1,000 credits)",
    resolvedFromEns: true,
  },
  {
    ensName: "buyer-c.pactdemo.eth",
    role: "buyer",
    hederaAccountId: "0.0.5104203",
    evmAddress: "0x1111111111111111111111111111111111110003",
    endpoint: "https://agents.pactdemo.eth/buyer-c",
    description: "Research desk buyer agent C (1,000 credits)",
    resolvedFromEns: true,
  },
  {
    ensName: "underwriter.pactdemo.eth",
    role: "underwriter",
    hederaAccountId: "0.0.5104204",
    evmAddress: "0x2222222222222222222222222222222222220004",
    endpoint: "https://agents.pactdemo.eth/underwriter",
    description: "Deterministic collateral underwriter (100% exposure cover)",
    resolvedFromEns: true,
  },
  {
    ensName: "treasury.pactdemo.eth",
    role: "treasury",
    hederaAccountId: "0.0.5104205",
    evmAddress: "0x3333333333333333333333333333333333330005",
    endpoint: "https://agents.pactdemo.eth/treasury",
    description: "SaucerSwap DeFi treasury & guardrail executor",
    resolvedFromEns: true,
  },
  {
    ensName: "supplier.pactdemo.eth",
    role: "supplier",
    hederaAccountId: "0.0.5104206",
    evmAddress: "0x4444444444444444444444444444444444440006",
    endpoint: "https://fixture.pactdemo.eth/supplier",
    description: "Market-data fixture supplier (USDC settlement)",
    resolvedFromEns: true,
  },
];

// Fixed deterministic UTC base timestamp: 2026-12-05T00:00:00.000Z
const T0 = 1796428800000;

export const MOCK_QUOTES: SupplierQuote[] = [
  {
    id: "q-base-a",
    kind: "baseline",
    supplier: "supplier.pactdemo.eth",
    skuId: MOCK_SKU.id,
    lots: 1,
    priceUsdc: 10_000_000n, // 10.00 USDC
    forBuyer: "buyer-a.pactdemo.eth",
    issuedAt: T0 + 10_000,
    expiresAt: T0 + 3_600_000,
    origin: "simulated",
  },
  {
    id: "q-base-b",
    kind: "baseline",
    supplier: "supplier.pactdemo.eth",
    skuId: MOCK_SKU.id,
    lots: 1,
    priceUsdc: 10_000_000n, // 10.00 USDC
    forBuyer: "buyer-b.pactdemo.eth",
    issuedAt: T0 + 11_000,
    expiresAt: T0 + 3_600_000,
    origin: "simulated",
  },
  {
    id: "q-base-c",
    kind: "baseline",
    supplier: "supplier.pactdemo.eth",
    skuId: MOCK_SKU.id,
    lots: 1,
    priceUsdc: 10_000_000n, // 10.00 USDC
    forBuyer: "buyer-c.pactdemo.eth",
    issuedAt: T0 + 12_000,
    expiresAt: T0 + 3_600_000,
    origin: "simulated",
  },
  {
    id: "q-coalition",
    kind: "coalition",
    supplier: "supplier.pactdemo.eth",
    skuId: MOCK_SKU.id,
    lots: 3,
    priceUsdc: 24_000_000n, // 24.00 USDC volume quote (vs 30.00 USDC sum of baselines)
    forBuyer: null,
    issuedAt: T0 + 15_000,
    expiresAt: T0 + 3_600_000,
    origin: "simulated",
  },
];

export const MOCK_MIN_SAVINGS_USDC = 2_000_000n; // 2.00 USDC minimum net savings

export const MOCK_COALITION_SETTLED: Coalition = {
  id: MOCK_COALITION_ID,
  skuId: MOCK_SKU.id,
  state: CoalitionState.Settled,
  members: [
    {
      ensName: "buyer-a.pactdemo.eth",
      evmAddress: "0x1111111111111111111111111111111111110001",
      shareTinybar: 8_400_000_000n, // 84.00 HBAR (~8.40 USDC eq)
      deposited: true,
      receiptConfirmed: true,
    },
    {
      ensName: "buyer-b.pactdemo.eth",
      evmAddress: "0x1111111111111111111111111111111111110002",
      shareTinybar: 8_400_000_000n,
      deposited: true,
      receiptConfirmed: true,
    },
    {
      ensName: "buyer-c.pactdemo.eth",
      evmAddress: "0x1111111111111111111111111111111111110003",
      shareTinybar: 8_400_000_000n,
      deposited: true,
      receiptConfirmed: true,
    },
  ],
  supplier: {
    ensName: "supplier.pactdemo.eth",
    evmAddress: "0x4444444444444444444444444444444444440006",
  },
  underwriter: {
    ensName: "underwriter.pactdemo.eth",
    evmAddress: "0x2222222222222222222222222222222222220004",
  },
  treasury: "0x3333333333333333333333333333333333330005",
  fundingDeadline: T0 + 1_800_000,
  deliveryDeadline: T0 + 3_600_000,
  minCollateralTinybar: 25_200_000_000n, // 252.00 HBAR
  collateralTinybar: 25_200_000_000n,
  underwriterFeeTinybar: 500_000_000n, // 5.00 HBAR (~0.50 USDC)
  deliveryHash: MOCK_DELIVERY_HASH,
  economics: {
    baselineTotalUsdc: 30_000_000n, // 30.00 USDC (3 x 10 USDC)
    coalitionCostUsdc: 25_200_000n, // 24.00 supplier + 0.50 uw + 0.45 swap + 0.25 chain
    netSavingsUsdc: 4_800_000n, // 4.80 USDC net savings
    pass: true,
  },
};

export const MOCK_COALITION_BREACHED: Coalition = {
  ...MOCK_COALITION_SETTLED,
  state: CoalitionState.Breached,
  deliveryHash: null,
  members: MOCK_COALITION_SETTLED.members.map((m) => ({
    ...m,
    receiptConfirmed: false,
  })),
};

export const MOCK_COALITION_EXPIRED: Coalition = {
  ...MOCK_COALITION_SETTLED,
  state: CoalitionState.Expired,
  deliveryHash: null,
  collateralTinybar: 0n,
  members: [
    { ...MOCK_COALITION_SETTLED.members[0], deposited: true, receiptConfirmed: false },
    { ...MOCK_COALITION_SETTLED.members[1], deposited: true, receiptConfirmed: false },
    { ...MOCK_COALITION_SETTLED.members[2], deposited: false, receiptConfirmed: false },
  ],
};

export interface HcsFeedItem {
  sequenceNumber: number;
  message: HcsMessage;
}

export const MOCK_HCS_FEED: HcsFeedItem[] = [
  {
    sequenceNumber: 101,
    message: {
      v: 1,
      type: "INTENT",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-001",
      actor: "buyer-a.pactdemo.eth",
      origin: "real",
      ts: T0 + 5_000,
      data: { skuId: MOCK_SKU.id, lots: 1, maxBudgetUsdc: 10_000_000n },
    },
  },
  {
    sequenceNumber: 102,
    message: {
      v: 1,
      type: "BASELINE_QUOTE",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-002",
      actor: "supplier.pactdemo.eth",
      origin: "simulated",
      ts: T0 + 10_000,
      data: {
        quoteId: "q-base-a",
        forBuyer: "buyer-a.pactdemo.eth",
        priceUsdc: 10_000_000n,
        expiresAt: T0 + 3_600_000,
      },
    },
  },
  {
    sequenceNumber: 103,
    message: {
      v: 1,
      type: "COALITION_QUOTE",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-003",
      actor: "supplier.pactdemo.eth",
      origin: "simulated",
      ts: T0 + 15_000,
      data: {
        quoteId: "q-coalition",
        lots: 3,
        priceUsdc: 24_000_000n,
        expiresAt: T0 + 3_600_000,
      },
    },
  },
  {
    sequenceNumber: 104,
    message: {
      v: 1,
      type: "ECON_CHECK",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-004",
      actor: "orchestrator.pactdemo.eth",
      origin: "real",
      ts: T0 + 20_000,
      data: {
        baselineTotalUsdc: 30_000_000n,
        coalitionCostUsdc: 25_200_000n,
        netSavingsUsdc: 4_800_000n,
        minSavingsUsdc: MOCK_MIN_SAVINGS_USDC,
        pass: true,
      },
    },
  },
  {
    sequenceNumber: 105,
    message: {
      v: 1,
      type: "DEPOSIT",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-005",
      actor: "buyer-a.pactdemo.eth",
      origin: "real",
      ts: T0 + 32_000,
      data: { amountTinybar: 8_400_000_000n, txId: "0.0.5104201@1796428832.0001" },
    },
  },
  {
    sequenceNumber: 106,
    message: {
      v: 1,
      type: "UNDERWRITE",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-006",
      actor: "underwriter.pactdemo.eth",
      origin: "real",
      ts: T0 + 48_000,
      data: {
        collateralTinybar: 25_200_000_000n,
        feeTinybar: 500_000_000n,
        txId: "0.0.5104204@1796428848.0002",
      },
    },
  },
  {
    sequenceNumber: 107,
    message: {
      v: 1,
      type: "SWAP_DECISION",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-007",
      actor: "treasury.pactdemo.eth",
      origin: "real",
      ts: T0 + 62_000,
      data: {
        approved: true,
        amountInTinybar: 1_236_000_000n,
        expectedOutUsdc: 24_000_000n,
        slippageBps: 38,
        quoteAgeMs: 4_200,
        failures: [],
      },
    },
  },
  {
    sequenceNumber: 108,
    message: {
      v: 1,
      type: "SWAP_RESULT",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-008",
      actor: "treasury.pactdemo.eth",
      origin: "real",
      ts: T0 + 70_000,
      data: {
        amountInTinybar: 1_236_000_000n,
        amountOutUsdc: 24_042_000n,
        txId: "0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f6a8b0c2d4e6f8a0b2c4d6e8f",
      },
    },
  },
  {
    sequenceNumber: 109,
    message: {
      v: 1,
      type: "DELIVERY_COMMIT",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-009",
      actor: "supplier.pactdemo.eth",
      origin: "simulated",
      ts: T0 + 90_000,
      data: { hash: MOCK_DELIVERY_HASH, txId: "0.0.5104206@1796428890.0003" },
    },
  },
  {
    sequenceNumber: 110,
    message: {
      v: 1,
      type: "RECEIPT",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-010",
      actor: "buyer-a.pactdemo.eth",
      origin: "real",
      ts: T0 + 105_000,
      data: { hashMatches: true, txId: "0.0.5104201@1796428905.0004" },
    },
  },
  {
    sequenceNumber: 111,
    message: {
      v: 1,
      type: "SETTLED",
      coalitionId: MOCK_COALITION_ID,
      correlationId: "corr-011",
      actor: "orchestrator.pactdemo.eth",
      origin: "real",
      ts: T0 + 120_000,
      data: { txId: "0x3c5d7e9f1a2b4c6d8e0f1a3b5c7d9e0f2a4b6c8d0e1f3a5b7c9d0e2f4a6b8c0d" },
    },
  },
];

// ───────────────────────── Treasury mock data ─────────────────────────

export interface TreasuryBalances {
  hbarTinybar: bigint;
  usdcMicro: bigint;
  reserveFloorTinybar: bigint;
}

export const MOCK_TREASURY_BALANCES: TreasuryBalances = {
  hbarTinybar: 125_500_000_000n, // 1,255.00 HBAR
  usdcMicro: 42_000n, // 0.04 USDC dust left after paying supplier
  reserveFloorTinybar: 20_000_000_000n, // 200.00 HBAR reserve floor
};

export const MOCK_SWAP_QUOTE: SwapQuote = {
  dex: "saucerswap",
  route: ["WHBAR (0.0.15058)", "USDC (0.0.429274)"],
  amountInTinybar: 1_236_000_000n, // 12.36 HBAR (12.24 quote + 1% headroom)
  amountOutUsdc: 24_042_000n, // 24.04 USDC
  minAmountOutUsdc: 23_800_000n, // 23.80 USDC
  expectedSlippageBps: 38,
  fetchedAt: T0 + 57_800,
};

export const MOCK_TREASURY_POLICY: TreasuryPolicy = {
  maxSlippageBps: 100,
  maxQuoteAgeMs: 30_000,
  minSavingsUsdc: MOCK_MIN_SAVINGS_USDC,
  reserveFloorTinybar: 20_000_000_000n,
  maxAmountInTinybar: 50_000_000_000n,
};

export const MOCK_GUARDRAILS_PASS: GuardrailResult = {
  ok: true,
  failures: [],
  checks: [
    { name: "slippage", ok: true, detail: "38 bps <= 100 bps max" },
    { name: "quoteAge", ok: true, detail: "4.2 s <= 30.0 s max" },
    { name: "minSavings", ok: true, detail: "4.80 USDC >= 2.00 USDC min" },
    { name: "reserve", ok: true, detail: "1,008.00 HBAR post-swap >= 200.00 HBAR floor" },
    { name: "amountLimit", ok: true, detail: "12.36 HBAR <= 50.00 HBAR limit" },
  ],
};

export const MOCK_GUARDRAILS_REJECT: GuardrailResult = {
  ok: false,
  failures: ["slippage", "quoteAge"],
  checks: [
    { name: "slippage", ok: false, detail: "164 bps > 100 bps max (pool depth thin)" },
    { name: "quoteAge", ok: false, detail: "41.5 s > 30.0 s max (stale quote)" },
    { name: "minSavings", ok: true, detail: "4.80 USDC >= 2.00 USDC min" },
    { name: "reserve", ok: true, detail: "1,008.00 HBAR post-swap >= 200.00 HBAR floor" },
    { name: "amountLimit", ok: true, detail: "12.36 HBAR <= 50.00 HBAR limit" },
  ],
};

export const MOCK_LEDGER: LedgerEntry[] = [
  {
    id: "led-01",
    ts: T0 + 32_000,
    coalitionId: MOCK_COALITION_ID,
    account: "treasury.pactdemo.eth",
    direction: "in",
    amount: 25_200_000_000n,
    unit: "tinybar",
    counterparty: "PactEscrow (3 buyers)",
    memo: "Pooled buyer HBAR deposits released for execution",
    origin: "real",
    txId: "0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b",
  },
  {
    id: "led-02",
    ts: T0 + 70_000,
    coalitionId: MOCK_COALITION_ID,
    account: "treasury.pactdemo.eth",
    direction: "out",
    amount: 1_236_000_000n,
    unit: "tinybar",
    counterparty: "SaucerSwap V2 Router",
    memo: "HBAR -> USDC swap input (guardrails passed)",
    origin: "real",
    txId: "0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f6a8b0c2d4e6f8a0b2c4d6e8f",
  },
  {
    id: "led-03",
    ts: T0 + 70_000,
    coalitionId: MOCK_COALITION_ID,
    account: "treasury.pactdemo.eth",
    direction: "in",
    amount: 24_042_000n,
    unit: "usdc",
    counterparty: "SaucerSwap V2 Router",
    memo: "HBAR -> USDC swap output",
    origin: "real",
    txId: "0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f6a8b0c2d4e6f8a0b2c4d6e8f",
  },
  {
    id: "led-04",
    ts: T0 + 78_000,
    coalitionId: MOCK_COALITION_ID,
    account: "treasury.pactdemo.eth",
    direction: "out",
    amount: 24_000_000n,
    unit: "usdc",
    counterparty: "supplier.pactdemo.eth",
    memo: "Coalition volume invoice settlement (MKT-DATA-1K x 3)",
    origin: "simulated",
    txId: "0.0.5104205@1796428878.0001",
  },
  {
    id: "led-05",
    ts: T0 + 120_000,
    coalitionId: MOCK_COALITION_ID,
    account: "underwriter.pactdemo.eth",
    direction: "in",
    amount: 500_000_000n,
    unit: "tinybar",
    counterparty: "PactEscrow",
    memo: "Underwriter fee released on Settled",
    origin: "real",
    txId: "0x3c5d7e9f1a2b4c6d8e0f1a3b5c7d9e0f2a4b6c8d0e1f3a5b7c9d0e2f4a6b8c0d",
  },
];

// ───────────────────────── Evidence mock data ─────────────────────────

export const MOCK_EVIDENCE: EvidenceItem[] = [
  {
    kind: "contract",
    label: "PactEscrow.sol (Hedera Testnet)",
    value: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    href: "https://hashscan.io/testnet/contract/0x5FbDB2315678afecb367f032d93F642f64180aa3",
    origin: "real",
  },
  {
    kind: "hcs",
    label: "HCS Evidence Topic (seqs 101–111)",
    value: "0.0.5104999 (seq 101..111)",
    href: "https://hashscan.io/testnet/topic/0.0.5104999",
    origin: "real",
  },
  {
    kind: "swap",
    label: "SaucerSwap HBAR -> USDC Swap Tx",
    value: "0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f6a8b0c2d4e6f8a0b2c4d6e8f",
    href: "https://hashscan.io/testnet/transaction/0x8b4e2f19a3c70d5e6b1a9f4c8d2e7a3b5c9d1e4f6a8b0c2d4e6f8a0b2c4d6e8f",
    origin: "real",
  },
  {
    kind: "tx",
    label: "Coalition Settled Tx",
    value: "0x3c5d7e9f1a2b4c6d8e0f1a3b5c7d9e0f2a4b6c8d0e1f3a5b7c9d0e2f4a6b8c0d",
    href: "https://hashscan.io/testnet/transaction/0x3c5d7e9f1a2b4c6d8e0f1a3b5c7d9e0f2a4b6c8d0e1f3a5b7c9d0e2f4a6b8c0d",
    origin: "real",
  },
  {
    kind: "tx",
    label: "Underwrite Collateral Tx",
    value: "0.0.5104204@1796428848.0002",
    href: "https://hashscan.io/testnet/transaction/0.0.5104204@1796428848.0002",
    origin: "real",
  },
  {
    kind: "ens",
    label: "ENS Identity: buyer-a.pactdemo.eth (Sepolia)",
    value: "buyer-a.pactdemo.eth",
    href: "https://sepolia.app.ens.domains/buyer-a.pactdemo.eth",
    origin: "real",
  },
  {
    kind: "ens",
    label: "ENS Identity: underwriter.pactdemo.eth (Sepolia)",
    value: "underwriter.pactdemo.eth",
    href: "https://sepolia.app.ens.domains/underwriter.pactdemo.eth",
    origin: "real",
  },
  {
    kind: "ens",
    label: "ENS Identity: treasury.pactdemo.eth (Sepolia)",
    value: "treasury.pactdemo.eth",
    href: "https://sepolia.app.ens.domains/treasury.pactdemo.eth",
    origin: "real",
  },
  {
    kind: "tx",
    label: "Supplier Fixture Delivery Commit",
    value: "0.0.5104206@1796428890.0003",
    href: "https://hashscan.io/testnet/transaction/0.0.5104206@1796428890.0003",
    origin: "simulated",
  },
];

export const MOCK_READY_STATE: LoadState = { status: "ready" };
