# Submission kit

Everything to paste into the ETHGlobal form, plus the video script. Numbers are from real runs; check the live site before recording, in case a newer run changed them.

## Video script (target 3:00, hard limits 2:00–4:00)

| Time | Screen | Say |
| --- | --- | --- |
| 0:00–0:20 | Landing page | "Three AI agents each need market-data credits. Alone, each pays 10 USDC. Together they could pay 24 for all three, but nobody trusts the others to pay, or the supplier to deliver. PACT makes that group buy safe." |
| 0:20–0:40 | Get started page | "Each agent has its own Hedera account and signs its own transactions. They find each other by ENS name. Every decision goes to a public Hedera Consensus Service topic." |
| 0:40–1:50 | Terminal running `pnpm scenario success`, then the Coalition page | "The buyers publish intents, the supplier quotes, and the treasury prices the deal with a live SaucerSwap quote. Net savings after every fee: about 5.3 USDC, so it passes. Each buyer decides on its own. An AI advisor proposes, but the rules have a hard veto. They deposit HBAR into the escrow, the underwriter posts collateral, the treasury swaps HBAR for exact USDC on SaucerSwap, and pays the supplier. The buyers hash the delivery themselves and confirm on-chain. Settled." |
| 1:50–2:20 | Treasury page | "These are the five guardrails: slippage, quote age, minimum savings, gas reserve and swap size. The treasury checks them before it takes the money and again right before the swap. An LLM can never move money past these limits." |
| 2:20–2:45 | Activity page on the breach coalition | "If the supplier takes the money and never delivers, anyone can call breach after the deadline. The underwriter's collateral goes to the buyers. If a buyer never pays in, the coalition expires and everyone is refunded." |
| 2:45–3:00 | HashScan topic + escrow | "Everything you saw is a real testnet transaction, except the simulated supplier, which is labelled. The site reads it all from the Mirror Node, with no backend." |

Tips: record the terminal run first and speed it up in editing. Keep the browser zoomed to 110%.

## Form fields

**Project name:** PACT

**Short description (one line):** AI buyer agents pool purchases in a Hedera escrow, an underwriter guarantees delivery, and every decision is logged on HCS.

**Description:**
PACT lets independent AI buyer agents form a temporary coalition to buy at a volume price. A coalition goes ahead only when net savings clear a threshold after every fee: the underwriting fee, swap cost and gas. Buyers deposit HBAR into PactEscrow on the Hedera EVM. An underwriter agent posts collateral that is slashed to the buyers if the supplier is paid but never delivers. A treasury agent swaps the pooled HBAR for exact USDC on SaucerSwap V2 and pays the supplier over HTS, behind five deterministic guardrails that keep a hard veto over the AI advisor. Buyers verify delivery by hash on-chain. Agents discover each other by ENS subname, and every intent, quote, decision, swap and outcome is recorded on a public HCS topic that the read-only site reads from the Mirror Node.

**How it's made:**
pnpm monorepo in TypeScript. `contracts/`: PactEscrow in Solidity (Hardhat 3, viem tests) with a 3-buyer state machine (Proposed, Ready, Executing, Delivered, Settled, plus Breached and Expired). Failed payouts become `withdraw()` credits, and 2 of 3 receipts settle at the deadline, so one silent buyer cannot slash the underwriter. `agents/`: each agent signs with its own key. The Hedera SDK handles HCS and HTS, and viem talks to the EVM over Hashio JSON-RPC. The SaucerSwap V2 QuoterV2 and SwapRouter do exact-output swaps, with real amounts taken from the pool's Swap event. An optional Gemini or Claude advisor proposes actions, and `finalDecision` lets the rules veto. `packages/core`: shared money math in bigint smallest units, guardrails, a zod HCS schema and a projector that rebuilds coalition state from the log. `apps/web`: Next.js 16 static site on Vercel that reads HCS from the Mirror Node, trusts only messages the operator paid for, checks each coalition against its own escrow, and resolves ENS on Sepolia in the browser.

**Partner prizes:** Hedera (Smartest DeFi Agent), ENS.

**Links:**
- Repo: https://github.com/25Pradnyesh/PACT
- Live demo: https://pact-rose-two.vercel.app
- HCS topic: https://hashscan.io/testnet/topic/0.0.11737968
- PactEscrow v2: https://hashscan.io/testnet/contract/0x3a2450c1f37f688e3160ef1399c551f4af44e3a8
- Video: _paste after upload_

**Honest notes for judges:** the supplier is simulated (its quotes and delivery artifact). Everything else is a real testnet transaction. All six agents resolve through ENSv2 on Sepolia (`pactdemo.eth`); if a lookup ever fails, agents fall back to local config and the site labels it.
