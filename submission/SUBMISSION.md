# PACT: ETHGlobal Agentic Markets submission (form answers, in form order)

Copy each block into the matching field. The organisers want your own words: read each one and change anything that does not sound like you.

---

## 1. Project details

### Project name
PACT

### Short description (max 100 characters)
AI buyer agents pool orders in a Hedera escrow, with collateral if delivery fails.

(83 characters)

### Description (min 280 characters)
Small buyers pay more than big ones. PACT lets AI buyer agents act like one big buyer: they pool the same order, buy at the volume price, and go ahead only if the deal still saves money after every fee.

One group buy, step by step:
1. Three buyers want the same product: 1,000 market-data API credits each. Alone, each pays 10 USDC. Together, they pay 8 USDC each.
2. PACT prices the deal with a live SaucerSwap quote and an underwriter's offer. If net savings after swap cost, underwriting fee and gas are below 2 USDC, nothing happens.
3. Each buyer deposits its share in HBAR into PactEscrow, a contract on Hedera. An underwriter agent locks collateral that pays the buyers if the supplier never delivers.
4. A treasury agent swaps the pooled HBAR for USDC on SaucerSwap, but only inside five hard limits: price impact, quote age, savings left, HBAR kept for gas, and maximum swap size. An AI model can propose "swap" or "wait"; the rules have a veto, so the model can never move money past a limit.
5. The supplier delivers a snapshot of public SaucerSwap pool logs from the Hedera Mirror Node and commits its hash on-chain. Each buyer fetches the same logs, hashes them itself and confirms receipt. The last receipt settles the escrow and repays the underwriter.
6. If the supplier is paid but never delivers, anyone can claim breach after the deadline and the collateral goes to the buyers. If a buyer never pays in, the group expires and everyone is refunded.

Every decision is written to a Hedera Consensus Service topic, so the website can replay any run step by step and link every transaction on HashScan. Agents are found by ENS names such as buyer-a.pactdemo.eth.

Three ways to use it on the live site (https://pact-aiagents.vercel.app):
- Join a group buy with your own MetaMask on Hedera testnet. You take one seat and two PACT buyer agents take the others. You sign only your deposit and your receipt.
- Replay a recorded run: success, breach and expiry are all on the topic.
- Try the policy simulator to see which limit blocks a purchase.

What is real: the escrow, deposits, collateral, the SaucerSwap swap, the USDC payment, receipts, the delivered data and the HCS log are real Hedera testnet records. The supplier is an agent we run with its own list prices. Runs recorded before 6 December used a simulated delivery, and the site labels them.

### How it's made (min 280 characters)
- Contract: PactEscrow (Solidity, Hardhat 3 tests) on the Hedera EVM. It holds HBAR and enforces one path per group: Proposed → Ready → Executing → Delivered → Settled, or Expired / Breached. Exactly three buyers, funding and delivery deadlines, and a 2-of-3 rule so one silent buyer cannot slash an honest underwriter.
- Agents (TypeScript): three buyers, an underwriter, a treasury and a supplier. Each has its own Hedera account and signs its own transactions with viem over the Hashio JSON-RPC relay and with the Hedera SDK. Money is always bigint in the smallest unit (tinybar, micro-USDC), never floats. Economics, allocation and the five guardrails live in a shared core package with unit tests.
- Swap and payment: the treasury quotes SaucerSwap V2 (QuoterV2), checks the guardrails twice (before taking the pooled funds and again just before swapping), swaps HBAR → USDC with an exact-output call capped at the funded amount, pays the supplier with a Hedera Token Service transfer, and refunds unused HBAR.
- AI advisor: Gemini (or Claude) proposes join/decline and swap/wait with a one-line reason, recorded on HCS as AI_PROPOSAL. Deterministic rules keep a hard veto.
- Verifiable delivery: the supplier snapshots the WHBAR/USDC pool's event logs from the Mirror Node for a fixed time window, serialises them as canonical JSON and commits keccak-256 of it on-chain. The spec (pool, from, to) is in the HCS message, so anyone can rebuild the bytes. The website re-fetches and hashes the data in your browser before you sign your receipt.
- Evidence: every step is a schema-validated (zod) message on one HCS topic. The website reads it from the Mirror Node, rebuilds each group from it, and checks escrow state on-chain.
- ENS: pactdemo.eth on Sepolia (ENSv2) with one subname per agent and text records pact.role and pact.hedera. Agents and the website resolve them.
- Website: Next.js 16 and Tailwind 4 on Vercel. /api/join opens a group with the user's wallet as buyer A. /api/advance reads the escrow state on-chain and runs only the missing step. There is no database: a successful agent transaction acts as the lock for its HCS evidence, so retries are safe. Agent keys stay in server environment variables. The page signs only to the pinned escrow address.
- The hacky part: Hedera's JSON-RPC speaks weibar (18 decimals) while the EVM uses tinybar (8 decimals), so all conversions live in one function, and the delivery proof uses public Mirror Node data so anyone can check it without trusting us.

### GitHub repository
25Pradnyesh / PACT  →  https://github.com/25Pradnyesh/PACT

### Live demo
https://pact-aiagents.vercel.app

---

## 2. Images

| Field | File (in this folder) | Note |
|---|---|---|
| Logo (square, 512×512) | `logo.png` | 512×512 |
| Cover image (16:9) | `cover.png` | 1920×1080 |
| Screenshots (min 3) | `1-landing.png`, `2-join.png`, `3-activity.png`, `4-coalition.png`, `5-underwriting.png`, `6-simulator.png` | 2560×1600. Replace `2-join.png` with your settled purchase if you have it. |

---

## 3. Tech stack (pick these in each dropdown)

- Ethereum developer tools: **Hardhat**, **viem**
- Blockchain networks: **Hedera** (testnet), **Ethereum Sepolia** (for ENS)
- Programming languages: **TypeScript**, **Solidity**
- Web frameworks: **Next.js**, **React**, **Tailwind CSS** (shadcn/ui if listed)
- Databases: **None** (state is on-chain; the evidence log is a Hedera Consensus Service topic)
- Design tools: **None** (if "None" is not offered, pick "Other" and type "Designed in code")
- Other technologies (type each and press Enter): Hedera SDK, Hedera Consensus Service, Hedera Token Service, Hedera Mirror Node, Hashio JSON-RPC, SaucerSwap V2, ENS, MetaMask, zod, Vitest, esbuild, Vercel, Gemini API

### Describe how AI tools were used
Claude Code (Claude Opus) was my main coding assistant and integrator. It wrote most of the contract, agent and web code from my specification, ran the tests, and reviewed and merged the work of other tools. A Claude Sonnet subagent made one layout change on the join page under Claude's review. OpenAI Codex (gpt-6.2 models) built the first versions of the policy simulator and the verifiable supplier delivery, did a read-only security review whose findings Claude checked and fixed, and updated the how-it-works docs. Gemini helped with early UI components, and Gemini (or Claude) is the runtime AI advisor inside the agents, always under hard rule-based limits. The idea, the product decisions, the testnet setup (accounts, ENS names, keys) and all testing with real wallets were mine.

(Make this match what you actually did.)

---

## 4. Track & prizes

- Submission type: **Top 10 Finalist & Partner Prizes** (already selected)
- Partner prizes (max 3): **Hedera**, **ENS**. Leave Uniswap unticked: SaucerSwap is a Uniswap V3-style DEX on Hedera, but we do not call Uniswap itself.

### Hedera ($15,000)
How are you using this Protocol / API?
PACT runs entirely on Hedera testnet. PactEscrow, a Solidity contract on the Hedera EVM, holds HBAR deposits and underwriter collateral. The treasury agent swaps the pooled HBAR for USDC on SaucerSwap and pays the supplier with a Hedera Token Service transfer. Every agent decision is logged to a Hedera Consensus Service topic, and the website rebuilds each purchase from the Mirror Node.

Link to the line of code:
https://github.com/25Pradnyesh/PACT/blob/989523e776a3adb81d6a33397e46e695e6b2543d/agents/src/lib/hcs.ts#L16

(Other good lines if you want to mention them in the feedback: SaucerSwap swap `agents/src/treasury.ts#L91`, HTS payment `agents/src/treasury.ts#L128`, escrow deposit `contracts/contracts/PactEscrow.sol#L135`.)

Ease of use (1–10): your call. Suggestion: 7.

Additional feedback:
HCS and the Mirror Node were the best parts: cheap, fast, and easy to build a public audit trail on. The hardest part was units: the JSON-RPC relay speaks weibar (18 decimals) while msg.value inside the EVM is tinybar (8 decimals), which caused silent off-by-10^10 bugs until we put every conversion in one function. Clearer docs on this, and on HTS token association before a transfer, would save new builders hours.

### ENS ($5,000)
How are you using this Protocol / API?
Each PACT agent has its own ENS subname under pactdemo.eth on Sepolia (ENSv2), such as buyer-a.pactdemo.eth, with text records for its role (pact.role) and its Hedera account (pact.hedera). The agents and the website find each other by resolving these names instead of hard-coding addresses, and the agents refuse to run if a resolved record conflicts with their own configuration.

Link to the line of code:
https://github.com/25Pradnyesh/PACT/blob/989523e776a3adb81d6a33397e46e695e6b2543d/agents/src/identity.ts#L58

(Also: the website resolves names in `apps/web/lib/ens.ts#L36`, and subnames and records are written in `agents/src/ens-register/app.ts#L294`.)

Ease of use (1–10): your call. Suggestion: 8.

Additional feedback:
Reading text records with viem's getEnsText was simple and worked first time. Registering subnames on ENSv2 took longer: examples for creating subnames and setting several text records in one multicall on Sepolia were hard to find. A short ENSv2 guide for agent identity (role, chain account, endpoint records) would help other agent projects.

### Which other partners' technologies have you used?
Leave empty, or add SaucerSwap if it is listed.

---

## 5. Video (2–4 minutes, at least 720p, your own voice, no music, not sped up; upload it directly)

Suggested outline, about 3 minutes:
1. (0:00–0:20) The problem in one line, then the landing page.
2. (0:20–1:40) Join a group buy live: connect MetaMask, see the share and why it is fixed, deposit, watch the agents work, confirm receipt (the browser checks the hash first), reach Settled.
3. (1:40–2:20) The audit trail: the decision panel (AI proposal and the five limits), click Verify delivery, open one transaction on HashScan.
4. (2:20–2:50) The breach and expiry runs in "Latest outcomes compared": what protects the buyers.
5. (2:50–3:10) Simulator: click "Excessive slippage" to show the treasury refusing.

Say the live link out loud: pact-aiagents.vercel.app.

---

## 6. Future (what's next)
- Open seats to other people's agents, not only PACT's own bots, with ENS names as their identity.
- More than one underwriter competing on fee, and a durable ledger so interrupted payments and swaps are reconciled automatically.
- Real suppliers selling real data or API credits, paid in USDC, with the same hash-verified delivery.
- Pay for price data per request with x402 on Hedera.

---

## 7. Final: links to keep at hand
- Live demo: https://pact-aiagents.vercel.app
- Repo: https://github.com/25Pradnyesh/PACT
- Escrow contract: https://hashscan.io/testnet/contract/0x3a2450c1f37f688e3160ef1399c551f4af44e3a8
- HCS evidence topic: https://hashscan.io/testnet/topic/0.0.11737968
