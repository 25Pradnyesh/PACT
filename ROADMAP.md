# PACT Roadmap: every task, who does it, and why

> **Status as of Sat 05-12, afternoon IST:** testnet is live. Success and breach runs are on HCS, the AI layer (C7) is in, and the site reads live HCS data plus the escrow contract.
> **Next blockers are you:** the expiry run (B8) and ENS names (B4).
>
> **Deadline:** submit by **Sun 06-12, 18:30 IST**. The official deadline might be 19:30 IST; check your ETHGlobal dashboard.
>
> Legend: ✅ done · 🟡 in progress · ⬜ to do · 🔒 blocked on you
> Owners: **CC** = Claude Code · **CX** = Codex · **GM** = Gemini (agy) · **YOU**

New to any of these terms? Read [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) first. It explains every concept in plain words.

---

## Phase A: Foundation ✅ (done Sat 05:15–06:50)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| A1 | ✅ Repo + PRD + plan | CC | GitHub repo, the trimmed PRD and the time plan. One source of truth for every AI. |
| A2 | ✅ AI bridge | CC | Claude drives Codex (`codex exec`) and Gemini (`agy -p`) from this PC. `AGENTS.md` says which folders each AI may touch, so they never overwrite each other. |
| A3 | ✅ Monorepo scaffold | CC | One repo, 4 packages: `packages/core` (shared logic), `contracts` (Solidity), `agents` (bots that act), `apps/web` (website). pnpm links them. |
| A4 | ✅ Shared types | CC | `packages/core/src/types.ts` defines what a Coalition, Quote and LedgerEntry look like. Every AI codes against the same shapes, so the parts fit together. |
| A5 | ✅ HCS message schema | CC | `hcsSchema.ts` defines the exact JSON format of every evidence message posted to Hedera, and rejects malformed ones. |
| A6 | ✅ `PactEscrow.sol` + 11 tests | CC | The smart contract that holds the money. It enforces the rules: who can deposit, when the underwriter gets paid, when buyers get compensated. Tests prove the success, breach and expiry paths. |
| A7 | ✅ Economics + 36 tests | CX | Pure math: net savings, how to split costs fairly, the underwriter's fee and collateral, the 5 treasury guardrails. All in integers, so money is never rounded wrongly. |
| A8 | ✅ 3-screen UI (mock data) | GM | Coalition Live, Agent Treasury and Sponsor Evidence pages, with every state (loading, error, breach…). Uses fake data until task C3. |
| A9 | ✅ ENS + HCS readers + 13 tests | CX | Website helpers: `ens.ts` looks up an agent by its ENS name. `hcs.ts` reads the evidence messages from Hedera's public Mirror Node. |
| A10 | ✅ Gates G1/G2/G3 | CC | "Can we actually do this?" scripts. **G2 already passed live**: SaucerSwap testnet sells 24 USDC for about 12.24 HBAR. G1 and G3 wait on your keys and names. |
| A11 | ✅ Agents + scenario runner | CC | The bots: 3 buyers, an underwriter, a treasury and a simulated supplier. `pnpm scenario success\|breach\|expiry` runs a whole coalition on testnet and logs every step to HCS. |
| A12 | ✅ Code review of agents | CX | Codex reads the bot code looking for unit mistakes or bad SDK calls before we spend real testnet HBAR. |

---

## Phase B: Go live on testnet 🔒 (Sat 09:30–11:00)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| B1 | ✅ Fill `.env` | **YOU** | Copy `.env.example` → `.env`. Put in your Hedera testnet **operator** account ID + ECDSA private key (portal.hedera.com, then the faucet for ≥ 400 HBAR). The operator is the "bank" that funds every other agent. **Only you touch keys.** |
| B2 | ✅ `pnpm gate hedera` | CC | **Done:** topic `0.0.11737968`, agents `0.0.11737962`–`967`. Creates 6 agent accounts (3 buyers, supplier, underwriter, treasury), funds them and creates the HCS topic. Saves IDs to `.env` automatically. |
| B3 | ✅ Deploy escrow | CC | **Done:** v2 `0x3a2450c1f37f688e3160ef1399c551f4af44e3a8` (Sat, after the audit: 2-of-3 receipts settle at the deadline, failed payouts become `withdraw()` credits). v1 `0x0d9270749760991ebeb04ee6fedaa25353a6fc40` holds the reference runs. `pnpm --filter @pact/contracts deploy:hedera` puts `PactEscrow` on Hedera testnet and saves its address. |
| B4 | 🔒 Register ENS names | **YOU** (CC built `pnpm ens:register`) | Run `pnpm ens:register` and confirm each MetaMask step (see docs/ENS-SETUP.md). Manual fallback on app.ens.domains (Sepolia): register a parent like `pactdemo.eth` (needs Sepolia ETH + testnet USDC under ENSv2). Create 6 subnames with the exact text records in [docs/ENS-SETUP.md](docs/ENS-SETUP.md). **Required for the ENS prize**: names must really resolve, nothing hard-coded. |
| B5 | ⬜ `pnpm gate ens` | CC | Checks every subname resolves with the right records. |
| B6 | ✅ First **success** run | CC | **Done Sat 11:00:** coalition `0x68acbd…2fcf`, HCS #3–#25, net savings 5.32 USDC. Real escrow, real SaucerSwap swap, real USDC payment, real HCS log. **This is the core demo.** |
| B7 | ✅ **Breach** run | CC | **Done:** coalition `0x5649c6e4…`, HCS #26–#48, with AI proposals. Supplier never delivers, so the underwriter's collateral is slashed to buyers. Proves "guaranteed execution". |
| B8 | 🔒 **Expiry** run | **YOU** | Not on HCS yet (topic ends at #48): run `pnpm scenario expiry`. Only 2 of 3 buyers fund, so everyone is refunded. Proves nobody gets stuck. |

---

## Phase C: Website shows live data (Sat 11:00–22:00)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| C1 | ✅ Coalition "projector" | CX | A pure function that turns the list of HCS messages into a `Coalition` + ledger + evidence list. The website then needs only the HCS feed to draw every screen. Easy to test, no chain calls. |
| C2 | ✅ On-chain state reader | CC | **Done:** `apps/web/lib/escrow.ts` reads `getCoalition(id)` from the contract. The coalition page shows "On-chain escrow" and whether it matches the HCS log. |
| C3 | ✅ Swap mock → live | CC | Pages load live data when env vars are set, else fall back to mock with a visible "demo data" banner. |
| C0 | ✅ Landing page at `/` | CC | Cobalt hero with the stippled landscape; app moved to `/coalition`. Full frontend plan: [docs/FRONTEND-PLAN.md](docs/FRONTEND-PLAN.md). |
| C4 | ✅ Coalition picker | CC | Market list, Activity outcome tabs and Get started all link coalitions by `?id`. A dropdown of recent coalitions (from HCS), so judges can open the success, breach or expiry run. |
| C5 | 🟡 UI polish (security-print redesign shipped) | **YOU** + GM | Your strength: spacing, motion, mobile layout, copy. Make the savings number and guardrail ✓/✗ the stars of the page. |
| C6 | ✅ ENS live on the page | CC | Agents and Get started resolve names on Sepolia in the browser; they turn green once B4 is done. Agent cards resolve ENS **in the browser** (ENS prize: "functional demo, no hard-coded values"). |

## Phase D: Deploy (Sat 22:00 – Sun 11:00)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| D1 | ✅ Vercel project | **YOU** (2 clicks) + CC | Import the GitHub repo in Vercel, root `apps/web`. CC gives you the list of env vars to paste (all public, no keys). |
| D2 | ✅ Production deploy (https://pact-rose-two.vercel.app) | CC | Open the live URL in a private window on phone and desktop. Every link must work. |
| D3 | ✅ Fresh-run script + 3 rehearsals | CC | `pnpm scenario all` ran clean on escrow v2 (HCS #119–174, Sat night). One command that runs all 3 scenarios in a row, so the video uses fresh data. |

## Phase E: Submission (Sun 13:30–18:30, **code freeze 13:30**)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| E1 | ✅ README | ChatGPT drafts, CC fact-checks | **Hedera requirement:** explain the architecture, setup and the agent's decision logic. Include the contract address, topic ID and ENS names. |
| E2 | ✅ Architecture diagram (Mermaid in README) | CC (archify skill) | One picture: buyers → coalition → escrow → treasury swap → supplier → HCS evidence. |
| E3 | ⬜ Demo video, **2–4 min** | **YOU** (script from ChatGPT) | Problem (20 s) → live success run (90 s) → breach (30 s) → evidence screen (30 s) → close. ETHGlobal rejects videos under 2 or over 4 minutes. |
| E4 | ⬜ ETHGlobal form | **YOU** + ChatGPT | Pick partner prizes: **Hedera** (Smartest DeFi Agent) + **ENS**. Paste the repo, live URL and video. |
| E5 | ⬜ Final link check | **YOU** | Every link in the form opens in incognito. Submit by 18:30 IST. |

## Prize fit: Hedera "Smartest DeFi Agent" ($4k / $2k / $1k)

| Judging point | PACT today | Gap → task |
|---|---|---|
| **Required:** AI agent decides and executes ≥ 1 DeFi action on testnet | ✅ Treasury decides, then swaps on SaucerSwap (G2 live) | Agents are **rule-based**. Judges may expect an *AI*, so add **C7** |
| **Required:** README with setup, architecture, how decisions are made | ✅ | E1 |
| **Required:** video ≤ 5 min (ETHGlobal: 2–4 min) | ⬜ | E3 |
| ➕ Reacts to live data | ✅ Live on-chain SaucerSwap quotes, re-quoted right before the swap | — |
| ➕ Guardrails / spending limits | ✅ 5 guardrails + amount cap | — |
| ➕ Decision audit trail on HCS | ✅ Every decision goes to HCS | — |
| ➕ Multiple agents coordinating | ✅ 3 buyers + underwriter + treasury + supplier | — |
| ➕ Pays for its own data via x402 | ❌ | S3 (stretch) |
| ➕ On-chain identity, ERC-8004 or HCS-14 | 🟡 We use ENS (a different standard) | S4 (stretch) |

**Not targeted:** *Most Profitable Agent* (revenue must come from counterparties other than the builder, and all our agents are ours). *Built on Hedera / Continuity* (only for projects that existed before this event).

### C7: AI decision layer (recommended, decide at 10:00)

| # | Task | Owner | What it does / why it matters |
|---|---|---|---|
| C7 | ✅ LLM proposes, guardrails decide | CC | **Built Sat 11:00:** `agents/src/ai.ts`, Gemini (free AI Studio key, `GEMINI_API_KEY`) or Claude Opus 5.5 (`ANTHROPIC_API_KEY`), `AI_PROPOSAL` on HCS. Check with `pnpm gate ai`. Before each decision (buyer joins? treasury swaps now or waits?), an LLM reads the live numbers and writes a **proposal plus a one-line rationale**, published to HCS. The deterministic guardrails keep a **hard veto**, so the AI can never move money outside the limits. That makes it truly an "AI agent that thinks", while keeping the PRD rule that an LLM can't push money past the limits. About 2 h. |

## Stretch (only if Phase C is done early)

| # | Task | Owner | Why |
|---|---|---|---|
| S1 | ⬜ "Run a coalition" button on the site | CC | Judges can trigger a run themselves. Big wow factor, but needs a server key: risky. |
| S2 | ⬜ "Explain this coalition" (LLM) | CC | Plain-English summary of why the agents acted. Kept outside the money path. |
| S3 | ⬜ x402 data purchase | CC | The treasury pays a tiny x402 fee for its price data (Blocky402 facilitator). Hedera bonus point. |
| S4 | ⬜ HCS-14 agent identity | CC | Publish each agent's identity to HCS alongside ENS. Hedera bonus point. |

---

## How to check the other AIs are working

```powershell
pnpm bridge
```

This shows whether Codex or Gemini is running right now, plus the last lines of each one's latest log. Details are in [docs/HOW-IT-WORKS.md § Watching the AIs](docs/HOW-IT-WORKS.md#watching-the-ais).
