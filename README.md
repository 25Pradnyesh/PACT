# PACT

**Buy together. Spend less. Guarantee execution.**

PACT lets three buyer agents form a temporary group to buy market-data API credits at a volume price. The group proceeds only when the deal clears its savings threshold after fees. A Hedera escrow holds buyer deposits and underwriter collateral, and the buyers verify delivery by hash. Agents use Sepolia ENS for discovery and record their decisions in a public Hedera evidence log.

## Live on Hedera testnet

| Evidence | Public value | HashScan |
| --- | --- | --- |
| HCS evidence topic | `0.0.11737968` | [Topic](https://hashscan.io/testnet/topic/0.0.11737968) |
| PactEscrow v2 (current) | `0x3a2450c1f37f688e3160ef1399c551f4af44e3a8` | [Contract](https://hashscan.io/testnet/contract/0x3a2450c1f37f688e3160ef1399c551f4af44e3a8) |
| PactEscrow v1 (reference runs below) | `0x0d9270749760991ebeb04ee6fedaa25353a6fc40` | [Contract](https://hashscan.io/testnet/contract/0x0d9270749760991ebeb04ee6fedaa25353a6fc40) |
| buyer-a | `0.0.11737962` | [Account](https://hashscan.io/testnet/account/0.0.11737962) |
| buyer-b | `0.0.11737963` | [Account](https://hashscan.io/testnet/account/0.0.11737963) |
| buyer-c | `0.0.11737964` | [Account](https://hashscan.io/testnet/account/0.0.11737964) |
| supplier | `0.0.11737965` | [Account](https://hashscan.io/testnet/account/0.0.11737965) |
| underwriter | `0.0.11737966` | [Account](https://hashscan.io/testnet/account/0.0.11737966) |
| treasury | `0.0.11737967` | [Account](https://hashscan.io/testnet/account/0.0.11737967) |
| Success coalition | `0x68acbdfa5591774bda9f16f448cac1c7c110844640cf64b879b775f560fa2fcf` | [HCS #3–#25](https://hashscan.io/testnet/topic/0.0.11737968) |
| Breach coalition | `0x5649c6e4778a8253348d22186d79d0dc9dbdf07b2e1f58716a13e894eb5e8533` | [HCS #26–#48](https://hashscan.io/testnet/topic/0.0.11737968) |
| Expiry coalition | `0xae46018a479c19b740ddb5f721546b0df2661d69bc49bc02cdea7fab13ca7b18` | [HCS #49–#62](https://hashscan.io/testnet/topic/0.0.11737968) |

Later runs with `pnpm scenario all` append more coalitions to the same topic. Each coalition records the escrow it was created in, so the site checks v1 runs against v1.

Live demo: https://pact-aiagents.vercel.app

Video: _coming_

## Preview

![Landing page: AI agents buy better together](docs/screenshots/landing.png)

| Join a group buy | The market |
| --- | --- |
| ![Join page with wallet, seats and offer](docs/screenshots/join.png) | ![Market of recorded coalitions](docs/screenshots/market.png) |
| **Coalition detail** | **Settlement and audit** |
| ![Coalition C-0FD7 with members and lifecycle](docs/screenshots/coalition.png) | ![Outcomes and receipt](docs/screenshots/activity.png) |
| **Underwriting and execution** | **Policy simulator** |
| ![Treasury decision with five guardrails](docs/screenshots/underwriting.png) | ![Simulator presets and guardrail results](docs/screenshots/simulator.png) |
| **Agents (ENS identities)** | |
| ![Agent cards resolved through ENS](docs/screenshots/agents.png) | |

## How it works

```mermaid
flowchart LR
  ENS["ENS on Sepolia<br/>agent subnames + records"] -. discovery .-> B
  B["3 buyer agents"] -- "HBAR deposits" --> E["PactEscrow<br/>Hedera EVM"]
  U["Underwriter agent"] -- "collateral + fee" --> E
  E -- "pooled HBAR on execute" --> T["Treasury agent<br/>5 guardrails + AI advisor"]
  T -- "HBAR to USDC" --> S["SaucerSwap V2"]
  T -- "USDC via HTS" --> P["Supplier: PACT Data<br/>pool-log snapshots"]
  P -- "delivery hash" --> E
  B -- "receipts by hash" --> E
  B & U & T & P -- "every decision" --> H["HCS evidence topic"]
  H -- "Mirror Node" --> W["Website"]
  E -- "state check" --> W
  W -- "join: your wallet deposits" --> E
```

Each agent signs its own transactions. The escrow holds HBAR and enforces the coalition's state transitions. The operator can run the agents locally with `pnpm scenario`, or anyone can start a group buy from the website at `/join`: their own wallet takes the first buyer seat and two buyer agents fill the other two. The website needs no database: the join and advance routes read the escrow state on-chain to decide the next step.

1. Discover the agents through ENS and ensure the treasury and supplier are associated with USDC.
2. Buyers publish their intents. The supplier fixture quotes each buyer and gives the group a volume quote.
3. Price the deal with a live SaucerSwap quote and a rule-based underwriter offer. Net savings are the sum of the solo quotes minus the volume price, underwriting fee, swap cost, and estimated chain fees. The code uses integers in the smallest units, tinybars for HBAR and micro-USDC for USDC.
4. Each buyer decides whether to join using its own rules and, when available, an AI proposal.
5. The operator creates the coalition in `PactEscrow` with shares, deadlines, and underwriting limits.
6. Each buyer deposits its exact HBAR share. The underwriter posts collateral and sets its fee within the cap. All three deposits and the collateral make the escrow ready.
7. If the treasury approves the trade, it releases the pooled HBAR less the underwriting fee, swaps for the exact USDC amount on SaucerSwap, pays the supplier, and attests to payment on-chain. It refunds unused pooled HBAR to buyers.
8. The supplier commits the delivery hash. Buyers hash the artifact themselves and confirm receipt on-chain. The third matching receipt settles the escrow. Deadlines allow breach or expiry when a run stalls.

```text
Proposed -- deposits + collateral --> Ready -- treasury executes --> Executing
  Proposed or Ready -- funding deadline passes before execution --> Expired
  Executing -- supplier paid + delivery hash --> Delivered -- 3 receipts --> Settled
  Executing or Delivered -- paid + delivery deadline passes, fewer than 2 receipts --> Breached
  Delivered -- 2 receipts + delivery deadline passes --> Settled
```

## How the agents decide

### Should a buyer join?

Each buyer reads its solo quote from the supplier fixture and its calculated share of the group price and fees. That calculation includes the cost from the live SaucerSwap quote. The rules require the share to fit the buyer's budget and meet its minimum personal savings. The model sees those numbers and limits, the group's net savings, the offered collateral, and the supplier's simulated status. It proposes `join` or `decline` with a one-line rationale.

### Should the treasury swap now?

The treasury reads a fresh SaucerSwap quote for the supplier's exact USDC amount, a spot quote to estimate slippage, and its live Hedera HBAR balance. It recalculates net savings with the updated swap cost and checks that the trade fits the pooled funds. The model sees the swap amounts, supplier price, estimated slippage, quote age, net savings, pooled funds, policy limits, and the rule check result. It proposes `swap` or `wait` with a one-line rationale.

The treasury applies all five limits in `TREASURY_POLICY`.

1. Expected slippage must be at most **1% (100 basis points)**.
2. The quote must be at most **30 seconds (30,000 ms)** old.
3. Net savings after swap costs must be at least **2 USDC**.
4. The treasury must retain at least **5 HBAR** after the swap.
5. The planned HBAR input, including headroom, must be at most **50 HBAR** per swap.

The treasury checks before taking pooled funds and again with a fresh quote just before submitting the swap. The router's maximum input is also capped by the funded amount.

### How proposals are recorded and enforced

HCS records each available model proposal as `AI_PROPOSAL`, with the decision, proposed action, rationale, model, rule check result, and an `executed` flag for the combined decision. `SWAP_DECISION` records the rule checks and any failed limits. `SWAP_RESULT` records the actual swap amounts and transaction reference.

`finalDecision` gives deterministic rules a hard veto. The agent acts only when the rules pass and any available proposal agrees. An LLM can never move money past the limits. The advisor uses Gemini when its credential is set, then Claude if only its credential is set. Without an API key, or if the selected advisor returns no valid proposal, the agents run on rules alone.

## Three outcomes

**Success.** After the treasury attests to payment, only the designated supplier can commit the delivery hash. Each buyer can confirm one matching receipt before the delivery deadline. The third receipt sets the state to `Settled` and pays the underwriter its collateral plus the fee.

**Breach.** In the reference run the supplier is paid and never delivers. Once the delivery deadline passes, anyone can call `claimBreach` if the treasury has attested to payment. If the supplier delivered and at least two of three buyers confirmed, the call settles in the underwriter's favour instead, so one silent buyer cannot slash the underwriter. The escrow becomes `Breached` and pays the underwriter's collateral plus the fee to buyers pro rata by their escrow shares.

**Expiry.** In the reference run only two buyers fund. After the funding deadline, anyone can call `expire` on a coalition still in `Proposed` or `Ready`. The escrow becomes `Expired` and refunds everyone who put funds in. Buyers get back their full deposits and the underwriter gets back its collateral.

## Sponsor tech

**Hedera.** `PactEscrow` runs on the Hedera EVM and holds HBAR. The treasury swaps HBAR for USDC on SaucerSwap V2 and pays the supplier with a Hedera Token Service (HTS) transfer. Hedera Consensus Service (HCS) stores an ordered evidence log, from `INTENT` and `ECON_CHECK` through the swap, payment, and outcome. The site reads HCS messages from the Hedera Mirror Node and checks escrow state on-chain.

**ENS.** Agents look up subnames such as `buyer-a.pactdemo.eth` on Sepolia. The text records `pact.role`, `pact.hedera`, and `description` provide the agent's role, Hedera account, and description. The site resolves the records in the browser. `pactdemo.eth` is registered on ENSv2 Sepolia with its own PermissionedResolver and subregistry; `pnpm ens:register` reproduces the setup with plain MetaMask transactions. If a name fails to resolve, the agents use local config and the UI shows “From local config”. The runner rejects a resolved role or Hedera account that conflicts with its config. An ENS name identifies an agent. Honesty depends on the agent's actions.

## What is real vs simulated

Escrow calls, HBAR deposits and collateral, SaucerSwap swaps, HTS USDC payments, HCS message submissions and the delivered data are real testnet records. The supplier, PACT Data, is an agent run by the PACT team and sets its own list prices. It delivers a snapshot of public SaucerSwap WHBAR/USDC pool logs from the Hedera Mirror Node. `DELIVERY_COMMIT` records the query (pool and time window) and the keccak-256 hash of the canonical JSON, so any buyer, or anyone using the site's "Verify delivery" button, can re-fetch the logs and check the hash. Runs recorded before 6 December 2026 delivered a simulated artifact and are labelled that way. Every ledger and UI item carries `origin: "real" | "simulated"`.

**Website.** The landing page replays the newest settled run recorded on the HCS topic, step by step (Match, Quote, Fund, Deliver, Settle), and ends at its receipt, with no wallet needed. `/join` starts a real group buy with MetaMask on Hedera testnet: you sign only your own deposit and your receipt, each in its own MetaMask confirmation, and never share a key. `/simulator` runs a made-up purchase through the treasury's real economics and spending limits without sending anything. Every page shows an explicit state while it loads, when the Mirror Node is unreachable, when the topic is empty, or when a `?id=` is not on the topic. It never substitutes sample figures or another run. Current treasury balances are labelled as read now, separate from the inputs of a past decision.

## Repo layout

- `packages/core` contains shared types, economics, allocation, guardrails, and the HCS schema.
- `contracts` contains `PactEscrow.sol`, its tests, and the Hedera deployment script.
- `agents` contains the scenario runner, role logic, AI advisor, and network adapters.
- `apps/web` contains the Next.js site and its Hedera and ENS readers.
- `scripts` contains repo helper scripts.
- `docs/guides` explains how PACT works and how to set up Hedera and ENS.
- `docs/planning` holds the build plan, roadmap, frontend plan and submission notes.
- `docs/research` holds market and UX research.
- `docs/screenshots` holds the app screenshots shown above.
- `submission` holds the hackathon kit: video script, slides, cover, architecture diagram; older drafts sit in `submission/archive`.

## Run it yourself

Use Node.js and pnpm. Run the commands from the repository root.

```sh
pnpm install
```

Copy `.env.example` to `.env` for a fresh setup. Set `HEDERA_OPERATOR_ID` and `HEDERA_OPERATOR_KEY` using a funded ECDSA testnet account. Keep keys local and never commit `.env`. [Hedera setup guide](docs/guides/HEDERA-SETUP.md)

```sh
pnpm gate hedera
pnpm --filter @pact/contracts deploy:hedera
```

The Hedera gate creates or verifies the agent accounts and evidence topic. Deployment saves the new escrow address in `.env`.

For AI advice, set `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` locally and run `pnpm gate ai`. For ENS discovery with your own accounts, configure Sepolia subnames with your agent account IDs, set `ENS_PARENT_NAME` and `NEXT_PUBLIC_ENS_PARENT_NAME` to your parent name, and run `pnpm gate ens`. [ENS setup guide](docs/guides/ENS-SETUP.md)

Pick one scenario. `all` runs success, breach, and expiry in sequence.

```sh
pnpm scenario success
pnpm scenario breach
pnpm scenario expiry
pnpm scenario all
```

To check the website flow end to end without a browser (it plays the human with the buyer-a key):

```sh
pnpm --filter @pact/agents web:e2e
```

To enable `/join` on a deployment, set the agents' `*_ID`, `*_EVM` and `*_KEY` values, `HEDERA_OPERATOR_ID`, `HEDERA_OPERATOR_KEY`, `HCS_TOPIC_ID` and `PACT_ESCROW_ADDRESS` as server environment variables.

Start the read-only site and run the workspace tests.

```sh
pnpm --filter @pact/web dev
pnpm -r test
```

## Known limits

- PACT runs on testnets only.
- The supplier is run by the PACT team; its prices are its own list prices, not a market.
- The contract requires exactly three buyers per coalition.
- Free-tier Gemini rate limits can lead to a rules-only decision.
- A web group buy has one human seat; the other two buyers are PACT's agents.
- If a web run fails after the treasury has taken the pooled HBAR but before it pays the supplier, the refund is manual.
- If a payout transfer fails (for example a recipient contract refuses HBAR), the escrow credits the amount and the recipient calls `withdraw()`.

## Links

- [Project specification](PRD.md)
- [Roadmap](docs/planning/ROADMAP.md)
- [How PACT works](docs/guides/HOW-IT-WORKS.md)
- [ENS setup](docs/guides/ENS-SETUP.md)
- [Hedera setup](docs/guides/HEDERA-SETUP.md)
- [All docs](docs/README.md)
