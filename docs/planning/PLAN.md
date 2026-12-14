# PACT: Execution Plan (solo, 3 AIs)

**Spec:** [PRD.md](../../PRD.md) (v1.1 solo cut).
**Target:** submit **Sun 06-12, 18:30 IST**. ⚠️ The official deadline could be as early as **19:30 IST** (09:00 AM EST); check the countdown on your ETHGlobal dashboard.
**Code freeze:** Sun **13:30 IST**. Every Sunday slot below moves **1.5 h earlier**: README at 13:30, video at 15:00, form at 17:00, submit by 18:30.

---

## 1. Who does what

The rule: **every tool owns different folders**, so nobody overwrites anyone else. Everything goes through one GitHub repo.

| Tool | Role | Owns (folders/files) | Why this tool |
|---|---|---|---|
| **Claude Code** (this session, `D:\PACT`) | **Lead engineer + integrator** | `contracts/`, `agents/`, `scripts/`, `packages/core/types.ts` + `hcsSchema.ts`, repo config, merging, final review | Can run commands, deploy and debug on your machine. It does the risky Hedera work. |
| **Codex** (ChatGPT Plus → Codex cloud tasks on the GitHub repo) | **Pure-logic engineer** | `packages/core/economics.ts`, `allocation.ts`, `guardrails.ts` + their tests; `apps/web/lib/ens.ts`, `apps/web/lib/hcs.ts` | Well-specified, self-contained tasks. Runs in the cloud **while you study or sit the exam** and opens PRs. |
| **ChatGPT chat** | **Writer** | `README.md` prose, video script, ETHGlobal form answers, logo | Saves Claude usage for code |
| **Gemini** | **Researcher + UI designer** | Research answers (pasted to Claude); `apps/web/components/**` screen layouts built on mock data | Long-context doc reading, fast UI generation. You polish the UI (your strength). |
| **You** | **Product owner + frontend polish + ops** | Accounts, keys, `.env`, approvals, UI polish, video, form | Only you can hold keys and sign up for services |

**Contract between tools:**
- Claude writes `packages/core/types.ts` **first** (by about 10:30). Codex and Gemini code against those types and nothing else.
- Gemini's components take props only, with **no data fetching**. Claude wires real data in later.

---

## 2. Timeline (IST)

### Sat 05-12

| Time | You | Claude Code | Codex | Gemini |
|---|---|---|---|---|
| **now → 06:00** | Reply "go" or edit the PRD. Optional: create a GitHub repo `pact` (private for now) | — | — | Run **Prompt G1** (research) and leave it running |
| 06:00–09:30 | Sleep | — | — | — |
| **09:30–11:00** | **Account setup (section 3)**, about 40 min. Put the keys in `.env` | Scaffold the monorepo, write `types.ts`, push. Run feasibility gates **G1–G3** | After the push: **Task C1** (economics + tests) | Paste the G1 answer to Claude. Run **Prompt G2** (UI) |
| 11:00–13:30 (study, prompt in between) | Check in every ~45 min and approve | `PactEscrow.sol` + full Foundry tests (success/breach/expiry/reentrancy) | **Task C2** (`ens.ts`, `hcs.ts`) | You drop its components into `apps/web/components` |
| **13:30–17:30 Exam** | — | Long autonomous task queued at 13:25: Hedera adapters, agents, orchestrator, with dry runs | Merge-ready PRs waiting | — |
| 17:30–18:30 | Eat, rest. Review and merge Codex PRs (Claude can do the merge) | — | — | — |
| **18:30–22:00** | Test with me | Deploy the escrow to Hedera testnet; **success scenario end to end on testnet** | Fix whatever review finds | — |
| **22:00 milestone** | **Success flow live on testnet, visible in HCS/HashScan** | | | |
| 22:00–02:00 | UI polish, wire the screens | Breach + expiry scenarios; connect the 3 screens to real data; first Vercel deploy | — | — |
| 02:00–06:30 | **Sleep** | — | — | — |

### Sun 06-12

| Time | Task | Who |
|---|---|---|
| 06:30–11:00 | Sponsor Evidence screen, all UI states, mobile layout | You + Claude |
| 11:00–15:00 | Hardening: fresh-state reset script, 3 full rehearsal runs, fix bugs. Vercel production deploy | Claude + you |
| **15:00** | **CODE FREEZE** | |
| 15:00–16:30 | README + architecture diagram (ChatGPT drafts, Claude checks facts). Make the repo public | ChatGPT + Claude |
| 16:30–18:30 | Record the demo video: a live success run, then breach, then the evidence screen. Script from ChatGPT | You |
| 18:30–19:30 | ETHGlobal form. Pick prizes: **Hedera + ENS**. Open every link in incognito | You + ChatGPT |
| **20:00** | **SUBMIT** (hard deadline 22:30) | You |

---

## 3. Account setup (you, 09:30, ~40 min)

1. **MetaMask:** add Hedera Testnet (chain 296, RPC `https://testnet.hashio.io/api`) and Sepolia.
2. **Hedera:** create an ECDSA account at portal.hedera.com, use the faucet to get testnet HBAR, then copy the account ID and private key into `.env` (I'll provide `.env.example`). Claude creates the other 5 role accounts from this one.
3. **Sepolia ETH:** from a faucet (Google Cloud / Alchemy), about 0.1 ETH.
4. **ENS (Sepolia):** at sepolia.app.ens.domains, register a parent name (e.g. `pactdemo.eth`), then create subnames `buyer-a`, `buyer-b`, `buyer-c`, `supplier`, `underwriter`. I'll give you the exact text records to set after G1.
5. **GitHub:** create the repo and connect it to Codex (chatgpt.com/codex → connect GitHub).
6. **Vercel:** sign in with GitHub. Nothing else needed yet.

> I never type your keys or passwords anywhere. You paste them into `.env` yourself. `.env` is git-ignored.

---

## 4. Ready-to-paste prompts

### Gemini: Prompt G1 (research, run now)

> I'm building on Hedera testnet and Sepolia ENS for ETHGlobal Agentic Markets. Give me verified, current answers with links:
> 1. ETHGlobal Agentic Markets: exact submission deadline and timezone, video length limit, repo rules, max partner prizes. Full Hedera prize criteria (all tracks) and ENS prize criteria.
> 2. SaucerSwap **testnet**: router contract address (V1 and V2), WHBAR address, testnet USDC (or another stable) token ID, which pools actually have liquidity right now, and the official testnet REST API base URL + quote endpoint.
> 3. Hedera Agent Kit JS: the SaucerSwap plugin's swap/quote function names and testnet defaults.
> 4. ENS on Sepolia after ENSv2: is the ENS app on Sepolia still how you register names and create subnames? Does viem `getEnsText` / `getEnsAddress` work on Sepolia with the default universal resolver?
> 5. A fallback "real DeFi action" on Hedera testnet if SaucerSwap has no liquidity (e.g. Bonzo Finance lending): addresses + whether it works on testnet.

### Gemini: Prompt G2 (UI, after 10:30, paste `types.ts` along with it)

> Build 3 Next.js App Router pages with Tailwind + shadcn/ui, dark-first, for "PACT: Buy together. Spend less. Guarantee execution." Components take **props only, typed with the attached `types.ts`, no data fetching**. Provide mock data in `mock.ts`.
> 1. **Coalition Live:** agent cards (ENS name, role, Hedera account), state timeline (Proposed → Ready → Executing → Delivered → Settled, plus Breached/Expired), savings breakdown (baselines vs coalition cost), live evidence feed.
> 2. **Agent Treasury:** balances, swap decision card with 5 guardrails ✓/✗, P&L table with `real`/`simulated` badges.
> 3. **Sponsor Evidence:** copyable rows for contract address, tx IDs, HCS topic + sequence numbers, ENS records, each linking to HashScan or the ENS app.
> Include loading, waiting-for-chain, error, breach and expired states. Accessible: keyboard focus, never color-only status.

### Codex: Task C1 (after Claude pushes the scaffold)

> In `packages/core`, implement `economics.ts`, `allocation.ts`, `guardrails.ts` exactly per PRD.md section 5, using the types in `types.ts`. All money is `bigint` in smallest units, with no floats anywhere. Add vitest tests: allocation always sums to the total, remainder goes to the lowest index first, negative/zero savings, each guardrail failure path. Don't touch other folders. Open a PR.

### Codex: Task C2

> In `apps/web/lib/`:
> - `ens.ts`: using viem on Sepolia, `resolveAgent(name)` returns `{address, role, hederaAccount, endpoint, description}` from ENS text records `pact.role`, `pact.hedera`, `url`, `description`.
> - `hcs.ts`: fetch and parse messages from the Hedera testnet Mirror Node `/api/v1/topics/{id}/messages` (base64 decode, validate against `hcsSchema.ts`, paginate, poll every 3 s).
>
> Types from `packages/core`. Add tests with mocked fetch. Open a PR.

---

## 5. The AI bridge (how Claude drives Codex + Gemini while you're away)

Claude Code is the hub. It runs the other two AIs **as command-line tools on this PC**, and none of them share chat windows:

```
               ┌──────────── you (phone via Remote Control, or desk) ────────────┐
               ▼                                                                  │
        Claude Code (this session, D:\PACT) ── reviews, tests, commits, pushes ───┘
          │                         │                              │
  codex exec "<task>"      agy -p "<task>"                   git push → GitHub (PACT)
  (ChatGPT login,          (Antigravity CLI → Gemini 4       public repo, the record
   edits its own files)     Hydrogen; research + UI files)   of every change
```

The Gemini CLI no longer supports personal Google sign-in, so Gemini runs through the **Antigravity CLI (`agy`)**.

**Thinking level per task** (Claude picks the level, matched to how hard the task is):

| Task type | Antigravity model | Codex effort |
|---|---|---|
| Quick lookups, small fixes, formatting | `gemini-4-hydrogen-low` | `-c model_reasoning_effort=low` |
| UI components, normal coding, docs research | `gemini-4-hydrogen-medium` | `medium` (default) |
| Contract/economics logic, tricky debugging, cross-checking docs | `gemini-4-hydrogen-high` | `high` |
| Last-resort hard problems only (slow, uses lots of quota) | `gemini-4-hydrogen-xhigh` | `xhigh` |

**Call templates:**
- Gemini read-only research: `agy -p "<task>" --model gemini-4-hydrogen-medium --mode plan`
- Gemini edits: `agy -p "<task>" --model gemini-4-hydrogen-medium --mode accept-edits`
- Codex: `codex exec -c model_reasoning_effort=medium --sandbox workspace-write "<task>"`

- **Shared rules:** `AGENTS.md` (Codex reads it automatically) and `GEMINI.md` (imports AGENTS.md). Both define file ownership, so the AIs never edit the same files.
- **Loop:** Claude writes a task → runs `codex exec` / `gemini -p` → reads its report + diff → runs the tests → commits and pushes if green, otherwise sends it back with the errors.
- **Keeps working while you're away** if: the PC is on and awake, this session is open, and permission mode lets Claude run commands without asking.
- **Steering from your phone:** turn on **Remote Control** for this session in the Claude app. Then you can read progress and type "continue" or "stop" from anywhere.
- **Limits:** Claude Pro, ChatGPT Plus and Gemini all have usage caps. If one hits its cap, Claude shifts that work to another tool or does it itself.

## 6. Rules for speed

- **If a task is stuck for 45+ min, cut it** (PRD section 9). Don't fight it.
- **Claude usage:** use it only for code and debugging. Writing goes to ChatGPT, research to Gemini.
- **Don't paste the same question into two tools.** Each tool owns its folders.
- **Commit after every green step.** Claude commits; you push the Codex PRs through review → merge.
