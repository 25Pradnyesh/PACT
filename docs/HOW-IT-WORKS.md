# How PACT works, explained for a frontend dev moving into web3

Read this once, top to bottom (about 10 minutes). Each section answers one question.

---

## 1. The story in one paragraph

Three AI "buyer agents" each want the same thing: 1,000 market-data API credits.
- **Alone,** each pays **10 USDC**.
- **Together,** the supplier sells 3,000 credits for **24 USDC**.
- PACT forms a **temporary group (a coalition)** and checks that the deal is *really* cheaper after every hidden cost.
- It collects the money safely, buys, verifies the delivery, then pays everyone correctly.
- An **underwriter** puts up a deposit (collateral) as a guarantee. If the supplier doesn't deliver, the buyers get that deposit.
- Every step is written to a public log, so anyone can audit it.

---

## 2. The pieces (and where they live in the repo)

```
apps/web        → the website (Next.js). Read-only: shows what happened. Holds no keys.
agents/         → the bots (Node scripts). Each has its own wallet and signs its own transactions.
contracts/      → PactEscrow.sol, the smart contract that holds the money and enforces the rules.
packages/core/  → shared TypeScript: types, the savings math, the guardrails. Used by both web and agents.
```

**Why split it like this?** The website is public, so it must never hold private keys. The bots run on your laptop with keys from `.env`, which never goes to GitHub. The contract is the referee that nobody can cheat, not even us.

---

## 3. Chains we use and why

| Thing | Network | What we use it for |
|---|---|---|
| **Hedera testnet** | Hedera (EVM-compatible) | Escrow contract, payments, swap, evidence log (HCS) |
| **Sepolia** | Ethereum testnet | ENS names, the agents' identity cards |

**Testnet** = a practice network. Coins are free from a faucet and worth nothing, but every transaction is real and public.

---

## 4. Money units: the #1 source of web3 bugs

Computers can't store 0.1 exactly as a decimal, so **money is always a whole number of the smallest unit**:

| Currency | Smallest unit | 1 whole coin = |
|---|---|---|
| HBAR | tinybar | 100,000,000 (10⁸) |
| USDC | micro-USDC | 1,000,000 (10⁶) |

In TypeScript we use `bigint` (written `10_000_000n`) instead of `number`, so nothing is ever rounded.

**Hedera's special trap:**
- *Inside* a smart contract, HBAR amounts are in **tinybars** (8 decimals).
- When you *send* a transaction through the JSON-RPC relay (Hashio), the `value` must be in **weibars** (18 decimals): 1 tinybar = 10¹⁰ weibar.
- We convert in exactly **one** place, `agents/src/lib/chain.ts` (`tinybarToWeibar`), so the conversion can never happen twice.

---

## 5. The escrow contract: a state machine

A **state machine** means a coalition is always in exactly one state, and only certain moves are allowed:

```
Proposed ──3 deposits + collateral──▶ Ready ──treasury executes──▶ Executing ──supplier commits hash──▶ Delivered ──3 receipts──▶ Settled ✅
   │                                                                   │                                    │
   └─ funding deadline passes ──▶ Expired (everyone refunded)          └──── delivery deadline passes ──────┴──▶ Breached (collateral → buyers)
```

| Function | Who may call it | What happens |
|---|---|---|
| `createCoalition` | orchestrator | Records buyers, shares, deadlines |
| `deposit` | each buyer | Sends **exactly** its share |
| `underwrite` | underwriter | Posts collateral, sets its fee (capped) |
| `execute` | treasury | Takes the pooled money to go buy |
| `confirmSupplierPaid` | treasury | "I paid the supplier." Only after this can the underwriter be slashed for non-delivery |
| `commitDelivery` | supplier (only after payment) | Publishes a fingerprint (hash) of the goods |
| `confirmReceipt` | each buyer | "My copy has the same fingerprint." The 3rd one settles |
| `claimBreach` | anyone, after deadline | Collateral + fee split among buyers |
| `expire` | anyone, after funding deadline | Full refunds |
| `abortExecution` | anyone, after delivery deadline, if the supplier was **never paid** | Collateral goes back to the underwriter (it insured the supplier, not the treasury) and the fee goes back to buyers. The treasury returns the pooled HBAR itself. |

**Why that last rule?** A code review (by Codex) caught that without it, a failed swap would have let us slash an innocent underwriter. Rules like this are what make a protocol fair.

**Why can anyone call `claimBreach`/`expire`?** So buyers are never stuck waiting on someone else. The contract checks the deadline itself.

**Reentrancy guard:** a classic attack calls back into the contract mid-payment to get paid twice. `nonReentrant` blocks that, and each state change happens *before* money moves ("checks-effects-interactions").

---

## 6. HCS: the public evidence log

**Hedera Consensus Service** is an append-only message board. You post a message to a **topic** and Hedera stamps it with a sequence number and time. Nobody can edit or delete it.

- Our agents post a JSON message for **every decision**: `INTENT`, `ECON_CHECK`, `SWAP_DECISION`, `DEPOSIT`, `SETTLED`…
- The website reads them back from the free **Mirror Node** API (`apps/web/lib/hcs.ts`).
- **So we don't need a backend or a database.** HCS *is* our database, and it is tamper-proof, which judges love.

---

## 7. ENS: names for agents

ENS turns `buyer-a.pactdemo.eth` into data, like DNS for wallets. We store **text records** on each name:

| Record | Example | Meaning |
|---|---|---|
| `pact.role` | `buyer` | What this agent does |
| `pact.hedera` | `0.0.1234567` | Its Hedera account |
| `url` | `https://…` | Its endpoint |
| `description` | `Quant desk buyer` | Human text |

Before transacting, an agent looks up the others by name. If the `pact.hedera` record doesn't match the real key, **it refuses to proceed** (`agents/src/identity.ts`). That makes ENS real discovery, not decoration, which is what the ENS prize asks for.

---

## 8. SaucerSwap: the one real DeFi action

The supplier only accepts **USDC**, but the buyers pooled **HBAR**. So the **treasury agent** must swap HBAR → USDC on **SaucerSwap** (Hedera's main DEX).

Before swapping, it checks **5 guardrails** (`packages/core/src/guardrails.ts`):

1. **Slippage ≤ 1%.** Price impact isn't too big.
2. **Quote age ≤ 30 s.** It isn't acting on a stale price.
3. **Net savings still ≥ 2 USDC.** The deal is still worth it at today's price.
4. **Reserve stays ≥ 5 HBAR.** It keeps money for gas.
5. **Amount ≤ 50 HBAR.** A hard cap in case something goes wrong.

All pass → swap. Any fail → no swap, and the coalition expires with refunds. **This "decide, then act" is exactly what the Hedera "Smartest DeFi Agent" prize judges.**

We already tested this live: **24 USDC ← ~12.24 HBAR** on testnet pool #91.

---

## 9. Why savings are honest

`NetSavings = (sum of each buyer's own quote) − (supplier price + underwriter fee + swap cost + gas)`

The coalition only goes ahead if `NetSavings ≥ minimum`. With today's numbers: 30 − (24 + ~0.5 + ~0.1 + 0.1) ≈ **5.3 USDC saved**. We never compare against a made-up "list price".

**What is simulated, and we say so:** the supplier, its prices and the delivered file. **Everything else is real testnet:** escrow, deposits, collateral, the swap, the USDC payment and the HCS log. The UI shows a `simulated` badge on simulated items.

---

## 10. Commands you'll use

```powershell
pnpm install                       # install everything (run from D:\PACT)
pnpm dev                           # website at http://localhost:3000
pnpm test                          # all unit tests
pnpm contracts:test                # contract tests (local blockchain, free)
pnpm gate hedera                   # create agent accounts + topic (needs .env)
pnpm gate saucerswap               # live swap quote
pnpm gate ens                      # check ENS names
pnpm --filter @pact/contracts deploy:hedera   # deploy the escrow
pnpm scenario success              # full live run (also: breach, expiry)
pnpm bridge                        # see if Codex / Gemini are working
```

---

## Watching the AIs

Claude starts Codex and Gemini as **background processes** on your PC. Each one writes a log file to `.ai-bridge/runs/` (git-ignored):

| File | What's in it |
|---|---|
| `*.prompt.md` | The exact task Claude gave that AI |
| `codex-*.log` | Everything Codex did, ending with its report and `exit 0` |
| `gemini-*.log` / `.jsonl` / `.md` | Gemini's output |

**Three ways to check:**

1. **`pnpm bridge`** shows which AI processes are running now and the last lines of each newest log.
2. **Watch a log live** in the Terminal panel:
   ```powershell
   Get-Content .ai-bridge\runs\codex-review1.log -Wait -Tail 20
   ```
3. **Test that each CLI works at all** (a quick ping, read-only):
   ```powershell
   codex exec --sandbox read-only "Reply with just: OK"
   ```
   ```powershell
   agy -p "Reply with just: OK" --model gemini-4-hydrogen-low --mode plan
   ```

**What "working" looks like:** the log grows, and it ends with a report plus `exit 0`.
**What "broken" looks like:**
- `model_not_found` → the CLI needs updating.
- `permission … auto-denied` → Gemini tried a shell command in headless mode.
- An empty log for many minutes → it's stuck. Tell Claude.

**Rule:** Claude always re-runs the tests itself before committing an AI's work. An AI saying "tests pass" is not proof.
