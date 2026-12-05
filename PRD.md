# PACT: Hackathon Build PRD (v1.1, solo cut)

**Event:** ETHGlobal Agentic Markets · **Tagline:** Buy together. Spend less. Guarantee execution.
**Based on:** "PACT — Definitive PRD & Developer Handoff v1.0". This version cuts that spec down to what **one builder can ship in about 24 working hours**. Where they conflict, follow this file.

**Deadlines (IST):**
- ⚠️ **The official deadline is not confirmed. Sources conflict.** The original PRD says 12:00 PM EST (22:30 IST); Gemini's research says **09:00 AM EST = 19:30 IST**. Assume the earlier one until you see the countdown on your ETHGlobal Hacker Dashboard.
- Our target: **submit by 18:30 IST Sun 06-12**, an hour before the earliest possible deadline.
- **Video:** 2–4 min. ETHGlobal rejects anything outside that range.

**Verified live on 2026-12-05:**
- **SaucerSwap V2 testnet:** pool #91, WHBAR `0.0.15058` / USDC `0.0.5449`, fee 0.3%, about 27k USDC / 8.7k HBAR liquidity. QuoterV2 `0.0.1390002` gives 24 USDC ← ~12.24 HBAR. The router is `0.0.1414040` (`multicall[exactInput, refundETH]`).
- **ENSv2 on Sepolia:** resolves with viem 2.58 (Universal Resolver `0xeEeE…EeEe`). Registering `.eth` names on Sepolia now costs testnet USDC/DAI.
- **Hedera prizes:** Smartest DeFi Agent ($7k) is our target. Its requirements: an agent makes a real DeFi action, a README explains the decision logic, and the video shows a live decision plus execution. x402 ($6.5k) is not targeted.
- **ENS prize** ($5k, "Best Integration of AI Agents with ENSv2"): needs meaningful ENSv2 use, names that resolve on Sepolia or mainnet, and **no hard-coded values** in the demo.

---

## 0. What changed from v1.0 and why

| v1.0 (team spec) | v1.1 (solo cut) | Reason |
|---|---|---|
| Monorepo with REST API, SSE, auth, idempotency, DB tables | **No backend server and no database.** HCS topic + escrow contract hold all the state. The frontend reads the Hedera Mirror Node and contract directly. | The backend is your weakest area. HCS already gives an ordered, public, timestamped log for free. |
| 5 separate state machines | **1 coalition state machine** in the contract (section 4) | The other four are sub-steps of this one |
| Buyer/underwriter signatures checked off-chain | Each agent sends **its own transaction from its own Hedera account** (deposit, underwrite, confirm receipt) | On-chain `msg.sender` replaces custom signature code |
| 6 screens | **3 screens:** Coalition Live, Agent Treasury, Sponsor Evidence | Same evidence, half the UI work |
| LLM optional in narrative | LLM **cut to stretch goal** (an "Explain this coalition" button) | Agents stay deterministic, which the PRD requires anyway |
| Most Profitable Agent, ParticleCS, x402, multi-underwriter | **Cut** | Not achievable honestly in the time available |
| Breach + expiry + success flows | **Kept** (success, breach and expiry are all required) | Part of the definition of done |

**Prize targets (max 3 partners):**
1. **Hedera, Smartest DeFi Agent** (primary)
2. **ENS**
3. *(third slot left empty, or a general Hedera track if it exists)*

---

## 1. The one demo (what judges see)

Three buyer agents (`buyer-a`, `buyer-b`, `buyer-c`) each need **1,000 market-data API credits** (SKU `MKT-DATA-1K`).

1. **Discover.** The app resolves `buyer-a.pactdemo.eth`, `supplier.pactdemo.eth` and `underwriter.pactdemo.eth` on **Sepolia ENS**. Text records give each one's role, Hedera account, endpoint and policy. This is real discovery, not decoration.
2. **Baselines.** Each buyer gets an individual quote from the supplier: 1,000 credits = **10 USDC each**, so 30 USDC in total.
3. **Coalition quote.** The supplier quotes 3,000 credits at the volume price: **24 USDC**.
4. **Economics check** (deterministic, in integers):
   `NetSavings = Σbaselines − (supplierPrice + underwriterFee + swapCost + chainFees)`.
   Execution happens only if `NetSavings ≥ minSavings`. Every input is published to HCS.
5. **Fund.** Each buyer deposits its share in **HBAR** into `PactEscrow` (on Hedera EVM testnet).
6. **Underwrite.** The underwriter agent checks the risk rules, posts **collateral** in HBAR and sets its fee.
7. **Treasury DeFi action (the Smartest DeFi evidence).** The supplier settles only in **USDC** (`0.0.5449`), so the treasury agent needs USDC. It must associate that token with its account before swapping.
   - It refreshes a live **SaucerSwap** testnet quote and checks five guardrails: slippage ≤ max, quote age ≤ 30 s, NetSavings still ≥ min, reserve ≥ floor, amount ≤ limit.
   - Only if all pass does it swap HBAR→USDC and pay the supplier.
   - The decision inputs and result go to HCS.
8. **Deliver.** The supplier commits `sha256(artifact)` on-chain and serves the artifact. Each buyer downloads it, re-hashes it and calls `confirmReceipt()`.
9. **Settle.** All three receipts arrive, so the underwriter gets its collateral back plus its fee, the coalition is `Settled`, and then dissolves.

**Breach scenario:** the supplier is paid but never delivers. After the deadline, `claimBreach()` slashes the collateral pro rata to the buyers, so they are made whole.
**Expiry scenario:** only two of three buyers fund before the funding deadline. `expire()` refunds everyone and nothing is paid twice.

**Honesty labels:** every ledger row carries `origin: real | simulated`.
- The supplier, its prices and the artifact are a **simulated fixture**, and the UI says so.
- The escrow, collateral, swap, HCS messages and ENS records are **real testnet actions**.

---

## 2. Architecture (solo version)

```
              ┌────────────── Sepolia ──────────────┐
              │ ENS: *.pactdemo.eth  (text records)  │
              └──────────────────▲───────────────────┘
                                 │ resolve (viem)
┌────────────────────┐   reads   │            ┌─────────────────────────┐
│  apps/web (Next.js)│───────────┴──────────▶ │ Hedera testnet          │
│  Vercel, read-only │  contract state (RPC)  │  • PactEscrow.sol (EVM) │
│  3 screens         │  HCS msgs (Mirror Node)│  • HCS topic (evidence) │
└────────────────────┘                        │  • SaucerSwap router    │
                                              └───────────▲─────────────┘
┌──────────────────────────────────────────┐   txs (own keys per role)
│ agents/ (Node TS, run locally)            │──────────────┘
│ orchestrator → buyerAgent×3, underwriter,  │
│ treasury, supplierFixture                  │
│ `pnpm scenario success|breach|expiry`      │
└──────────────────────────────────────────┘
```

- **The web app never holds keys.** Scenarios run from your machine, and the deployed site shows them live from public data. That meets ENS's "functional live demo" rule.
- **Stretch:** a `/api/run` route so judges can trigger a scenario from the site.

### Repo layout

```
PACT/
  packages/core/        # shared types + economics (pure TS, unit-tested)
    types.ts  economics.ts  allocation.ts  guardrails.ts  hcsSchema.ts
  contracts/            # Foundry: PactEscrow.sol + tests + deploy script
  agents/               # orchestrator + role agents + hedera/saucerswap adapters
  apps/web/             # Next.js + Tailwind + shadcn
    lib/ens.ts  lib/hcs.ts  lib/escrow.ts
    app/(coalition|treasury|evidence)
  scripts/              # feasibility gates, account setup
```

### Hedera gotchas (read before coding)

- **Network:** chain id **296**; JSON-RPC `https://testnet.hashio.io/api`; Mirror Node `https://testnet.mirrornode.hedera.com/api/v1`; explorer: HashScan.
- **HBAR units:** HBAR has **8 decimals (tinybars) inside contracts** (`msg.value`), but the JSON-RPC relay takes **18-decimal weibars** in a transaction's `value`. Handle both in one helper only.
- **Keys:** use **ECDSA (secp256k1)** accounts so EVM tooling and `@hashgraph/sdk` both work with the same key.
- **Tokens:** keep HTS tokens (USDC) in **EOA accounts** (treasury and supplier), never in the contract, to avoid token-association problems for contracts. The contract handles HBAR only.

---

## 3. Contract: `PactEscrow.sol` (HBAR only)

```
createCoalition(id, buyers[3], shares[3], supplier, underwriter, treasury,
                fundingDeadline, deliveryDeadline, minCollateral)   // orchestrator
deposit(id)              payable  // each buyer, exact share
underwrite(id, feeAmt)   payable  // underwriter, ≥ minCollateral
execute(id)                       // treasury: all funded+underwritten → pooled HBAR → treasury
commitDelivery(id, hash)          // supplier
confirmSupplierPaid(id, ref)      // treasury: attests HTS payment; enables breach/delivery
confirmReceipt(id, hash)          // each buyer, hash must match
settle(id)                        // all receipts → collateral+fee → underwriter
claimBreach(id)                   // after deliveryDeadline w/o all receipts → collateral → buyers pro rata
expire(id)                        // after fundingDeadline if not fully funded/underwritten → refunds
abortExecution(id)                // after deliveryDeadline if supplier never paid → collateral back, fee → buyers
```

- **Events:** one per transition, each carrying `id` and a `correlationId`.
- **Security basics:** `ReentrancyGuard`, checks-effects-interactions, every state transition enforced exactly once, a pull-or-push refund that cannot double-pay.
- **Known limitation (put it in the README):** a buyer who refuses to confirm can force a breach. That is out of scope for the hackathon.

## 4. Coalition state machine

```
Proposed ──deposit×3 + underwrite──▶ Ready ──execute──▶ Executing ──commit──▶ Delivered
   │                                                       │                    │
   └─fundingDeadline─▶ Expired(refund)        deliveryDeadline▼        receipts×3▼
                                                      Breached(slash)       Settled ─▶ Dissolved
```

## 5. Economics (in `packages/core`, all `bigint`, smallest units)

- `netSavings(baselines[], supplierPrice, uwFee, swapCost, chainFees)`
- `allocate(total, weights[])`: pro rata split. The remainder goes to the lowest index first (deterministic, and the parts always add up to exactly `total`).
- `underwriterOffer(exposure, riskBps, reserve)` → `{collateral, fee}` (rule-based)
- `guardrails(quote, now, policy)` → `{ok, failures[]}`
- Unit tests cover: sum invariants, zero/negative savings, rounding, every guardrail failure.

## 6. HCS evidence schema (one topic)

Each message is JSON: `{v:1, type, coalitionId, correlationId, actor, origin, ts, data}`.

Message types: `INTENT, BASELINE_QUOTE, COALITION_QUOTE, ECON_CHECK, DEPOSIT, UNDERWRITE, SWAP_DECISION, SWAP_RESULT, DELIVERY_COMMIT, RECEIPT, SETTLED, BREACH, EXPIRED`.

## 7. UI (3 screens, all states)

1. **Coalition Live:** agents (ENS name, avatar, role), the state timeline, the savings breakdown (waterfall chart), and a live HCS feed.
2. **Agent Treasury:** balances, the swap decision card (quote, slippage, each guardrail ✓/✗), and a P&L table with `real/simulated` labels.
3. **Sponsor Evidence:** contract address, transaction IDs, HCS topic and sequence numbers, and ENS records. Every item is copyable and links to HashScan or the ENS app.

Every screen needs these states: loading, waiting-for-chain, success, guardrail rejection, breach, expired, RPC error.

## 8. Feasibility gates (first 90 minutes, hard stop)

| Gate | Pass condition | If it fails |
|---|---|---|
| **G1 Hedera** | Create 6 ECDSA accounts, create an HCS topic, deploy a test contract via Hashio | Stop and fix it first. Everything depends on this |
| **G2 SaucerSwap** | Live testnet quote + a **tiny real swap** HBAR→USDC (or whichever pair has liquidity) | Try another pair. If none work, **drop the Smartest DeFi claim** and say so in the submission. **Never fake the swap** |
| **G3 ENS** | Resolve a Sepolia name + text record from a viem script | Use a different parent name or the mainnet read path |

## 9. Cut order (cut from the top first)

1. LLM explain button
2. `/api/run` trigger from the site
3. Waterfall chart (replace with a plain table)
4. Expiry scenario UI (keep the contract path and its test)
5. Treasury screen (merge it into Coalition Live)

**Never cut:** baselines + savings check, collateral, success + breach, the real swap (or an honest removal of the claim), HCS evidence, ENS discovery, origin labels, the Sponsor Evidence screen.

## 10. Definition of done

- [ ] `pnpm scenario success`, `breach` and `expiry` each run end to end on testnet and can be repeated
- [ ] One real, guardrail-checked SaucerSwap swap with its HCS record
- [ ] ENS names resolve inside the deployed app
- [ ] UI P&L matches the HCS ledger
- [ ] Sponsor Evidence screen fully populated
- [ ] Public GitHub repo, README, demo video, submission form filled
