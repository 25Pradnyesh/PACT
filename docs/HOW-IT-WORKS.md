# How PACT works

---

## 1. The group purchase

Three buyers each want 1,000 market-data API credits. PACT Data charges 10 USDC for one lot or 24 USDC for three. PACT checks whether the group purchase saves enough after fees. The escrow holds buyer deposits and underwriter collateral. Buyers verify delivery by hash. Agents record evidence in a public log.

## Joining from the website

1. Open `/join` and connect MetaMask on Hedera testnet. The page calls `POST /api/join` to open a coalition with your wallet as buyer A. It prices the deal with a live SaucerSwap quote and the underwriter's offer. Two buyer bots fill the other seats.
2. Sign your HBAR deposit in MetaMask. The buyer bots deposit only after your deposit is on-chain.
3. `POST /api/advance` reads the escrow state on-chain and runs only the steps still due. The bots deposit, then the underwriter posts collateral and sets its fee. The treasury checks its guardrails, swaps HBAR for USDC, and pays the supplier. The supplier commits the delivery hash. The bots verify delivery and confirm their receipts.
4. Your browser re-fetches the delivered data, hashes it, and asks you to sign the receipt only if the hash matches. Your receipt settles the escrow.

The site uses no database. A successful bot transaction acts as the lock for publishing its HCS evidence.

Use `/simulator` to try a sample purchase with the same economics and treasury limits. It sends no transactions.

---

## 2. The pieces (and where they live in the repo)

```
apps/web        → the Next.js website. Shows recorded runs and starts group buys.
agents/         → the bots (Node scripts). Each has its own wallet and signs its own transactions.
contracts/      → PactEscrow.sol, the smart contract that holds the money and enforces the rules.
packages/core/  → shared TypeScript: types, the savings math, the guardrails. Used by both web and agents.
```

The CLI reads bot keys from `.env`. The website's API routes read them from server environment variables. Your wallet key stays in MetaMask.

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
   └─ funding deadline passes ──▶ Expired (everyone refunded)          └──── paid + deadline passes + fewer than 2 receipts ──▶ Breached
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
| `claimBreach` | anyone, after delivery deadline, if the supplier was paid | With fewer than two receipts, buyers split the collateral and fee in proportion to their shares. With two receipts, the escrow settles and pays the underwriter. |
| `expire` | anyone, after funding deadline | Full refunds |
| `abortExecution` | anyone, after delivery deadline, if the supplier was **never paid** | Collateral goes back to the underwriter (it insured the supplier, not the treasury) and the fee goes back to buyers. The treasury returns the pooled HBAR itself. |

The contract checks deadlines before a caller can close a stalled run.

---

## 6. HCS: the public evidence log

**Hedera Consensus Service** is an append-only message board. You post a message to a **topic** and Hedera stamps it with a sequence number and time. Nobody can edit or delete it.

- Our agents post a JSON message for **every decision**: `INTENT`, `ECON_CHECK`, `SWAP_DECISION`, `DEPOSIT`, `SETTLED`…
- The website reads them back from the free **Mirror Node** API (`apps/web/lib/hcs.ts`).
- HCS stores evidence. The escrow contract stores the coalition state.

---

## 7. ENS: names for agents

ENS turns `buyer-a.pactdemo.eth` into data, like DNS for wallets. We store **text records** on each name:

| Record | Example | Meaning |
|---|---|---|
| `pact.role` | `buyer` | What this agent does |
| `pact.hedera` | `0.0.1234567` | Its Hedera account |
| `url` | `https://…` | Its endpoint |
| `description` | `Quant desk buyer` | Human text |

The CLI looks up agents by name. It uses local configuration when a name fails to resolve. It stops if a resolved role or Hedera account conflicts with its configuration.

---

## 8. The SaucerSwap trade

Buyers pool HBAR. The treasury swaps it for USDC on SaucerSwap V2 and pays the supplier with a Hedera Token Service transfer.

Before swapping, it checks **5 guardrails** (`packages/core/src/guardrails.ts`):

1. **Slippage ≤ 1%.** Price impact isn't too big.
2. **Quote age ≤ 30 s.** It isn't acting on a stale price.
3. **Net savings still ≥ 2 USDC.** The deal is still worth it at today's price.
4. **Reserve stays ≥ 5 HBAR.** It keeps money for gas.
5. **Amount ≤ 50 HBAR.** A hard cap in case something goes wrong.

The treasury checks the limits before taking the pooled HBAR and checks again with a fresh quote before swapping. It swaps only if all checks pass.

---

## 9. Savings and delivery verification

`NetSavings = (sum of each buyer's own quote) − (supplier price + underwriter fee + swap cost + gas)`

The coalition goes ahead only if net savings meet the minimum. The calculation uses PACT Data's solo and volume quotes, plus the underwriter fee, live swap costs, and estimated chain fees.

The PACT team runs PACT Data, which sets its own list prices. It delivers a snapshot of public SaucerSwap WHBAR/USDC pool logs from the Hedera Mirror Node. The HCS `DELIVERY_COMMIT` message carries the delivery spec (`pool`, `from`, and `to`) and the keccak-256 hash of the canonical JSON. Anyone can re-fetch the logs, compute the hash, and compare it with the committed hash. The site's **Verify delivery** button does this check.

Runs recorded before 6 December 2026 used a simulated artifact. Ledger and UI items carry an `origin` of `real` or `simulated`.

---

## 10. Commands you'll use

```powershell
pnpm install                       # install dependencies from the repository root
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
