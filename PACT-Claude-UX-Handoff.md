# PACT public demo and UI redesign

## Assignment for Claude Code

Implement this redesign in the existing PACT repository. Start by reviewing the references and the current branch, then make and verify the changes. The first deliverable is a public, no-wallet replay that takes a visitor from the landing page to an auditable receipt for one recorded group purchase. Keep the operator app accessible through Market and preserve existing route links.

- [Current PACT deployment](https://pact-aiagents.vercel.app/)
- [PACT source repository](https://github.com/25Pradnyesh/PACT)
- [Recorded successful run used in the mockups](https://pact-aiagents.vercel.app/activity?id=0xf40e58842e4f12497a5c6efca5e2b151b3530453177cabff0050a513ab50905f)

Read the repository's `AGENTS.md`, `apps/web/AGENTS.md`, `PRD.md`, and current README. Confirm the branch and check for concurrent edits before changing files. Start with `apps/web/app/page.tsx`, `apps/web/app/landing.css`, `apps/web/components/landing/`, and the existing state readers below. Coordinate UI file ownership using the repository rules. Read the relevant installed Next.js guides before editing. The generated screens are visual targets. This document governs behavior and copy where the images differ.

## Review the winners before editing

Open these live sites and compare the first viewport, first meaningful click, transition into the result, and depth of evidence. Record three brief findings in your implementation summary.

| Reference | Firsthand observation | Transfer to PACT |
| --- | --- | --- |
| [Recall](https://recallapp.eth.limo/#/) · Ethereum Foundation CROPS, second place at ETHGlobal Mumbai · [showcase](https://ethglobal.com/showcase/recall-7r8ye) | One orange action runs a browser proof check with no wallet. Result rows show what passed and retain a separate warning. The full proof is a separate destination. | Put an actionable replay in the hero. Render stages with plain-language evidence and let visitors open the audit only when they want detail. |
| [BombayLocal](https://harshittgupta.github.io/BombayLocal/) · CROPS, first place · [showcase](https://ethglobal.com/showcase/bombaylocal-etdph) | Passenger and checker are visible together. The app explicitly labels the simulated payment. The scanner reported a sync error during this review. | Show three buyers converging into one order. Name the underwriter's role and label simulated supplier data beside the affected claim. |
| [CashETH](https://casheth.vercel.app/) · Hedera x402, first place · [showcase](https://ethglobal.com/showcase/casheth-1qy5a) | One signed invoice recurs across a step-by-step capital and repayment walkthrough. The hero animation has playback controls. | Keep one coalition ID and one set of amounts throughout replay. Give visitors step controls and show the net result prominently. |

Use these as interaction references. Keep PACT's artwork, typography, wordmark, and color system.

## P0 · Landing and recorded purchase replay

### Landing

- Replace the current full-viewport mountain composition with a compact cream two-column hero. Use the existing PACT serif headline and wordmark, current cobalt and burnt orange tokens, thin warm borders, and the existing paper treatment at low intensity.
- Use **AI agents buy better together.** as the headline. Supporting copy: “Agents pool orders for a lower price. An underwriter posts collateral against agreed delivery terms.”
- Primary CTA **Replay a group buy** moves focus to the replay region and starts or opens replay directly. Secondary link **Explore market** opens `/market`. Place **Recorded Hedera testnet run · No wallet needed** next to the primary action. If no recorded run can be shown, use the source states below.
- Header: PACT, Market, How it works, GitHub. Remove the duplicated market CTA from the header. Keep hero text and controls as native HTML.
- Right panel shows three buyer requests for 1,000 market-data API credits each combining into one 3,000-credit order. Treat the hero counts as an explicitly labeled example if no selected record has loaded.
- Move the existing `/pact/landscapes/hero-mountain.webp` into a shallow decorative strip after the hero. Reuse `HeroLandscape`. Reserve dimensions and keep the 44 px CTA visible on a 390 px mobile viewport without waiting for the image. Stack copy, CTA, and purchase preview on mobile.
- Follow with a short explanation of matching, funding, verification, and settlement. Move the full guardrail list and failure mechanics under the relevant detail views or an expandable section. Keep the existing `#how` anchor. Use the selected run to power any featured receipt.
- Update landing metadata and public headings to describe collateral against defined non-delivery conditions. Replace the current unconditional “Guarantee execution” claim in redesigned surfaces.

### Replay

Reuse the public read pipeline in `apps/web/lib/use-live-coalition.ts`, `apps/web/lib/use-pact-data.ts`, `apps/web/lib/live.ts`, and the projection logic in `packages/core/src/projector.ts`. The existing hook exposes `all` and defaults to the newest run, which may be expired. For the public replay, select a usable settled projection by default. Pin the selected full ID once replay starts. Keep a stable replay snapshot so polling cannot replace the run mid-story. Use the short ID only as a visible label.

| Stage | Plain-language UI | Source to inspect |
| --- | --- | --- |
| Match | Show unique buyer requests and combined demand. | `INTENT`, canonical SKU, and lots. |
| Quote | Show individual baselines, supplier group quote, and savings check. Label supplier quotes as simulated. Distinguish group price from the all-in cost. | `BASELINE_QUOTE`, `COALITION_QUOTE`, `ECON_CHECK`. |
| Fund | Show buyer deposits and the separate underwriter collateral in HBAR. | `DEPOSIT` and `UNDERWRITE`, with confirmation based on available evidence. |
| Deliver | Show the treasury decision, swap result, supplier payment, delivery commitment, and buyer receipt progression. | `SWAP_DECISION`, `SWAP_RESULT`, `SUPPLIER_PAID`, `DELIVERY_COMMIT`, and `RECEIPT`. |
| Settle | Show the recorded outcome, realized or reported net savings with its source, and the receipt entry point. | Settlement event, available escrow verification, and associated evidence. |

Group the ordered HCS events into five display stages. Explain which actor did what. Use evidence-backed stage completion. Let users step forward, back, and replay. If adding autoplay, include pause and honor reduced motion. Announce stage changes without reading the entire event log each time. This browser experience reads an existing run. The existing CLI starts real testnet scenarios.

Use `/activity?id=<full-coalition-id>` for **View audit trail** and the corresponding `/coalition?id=<full-coalition-id>` for coalition details. Verify how URL changes update the reader. The current hook reads the query once and the current selector can fall back to the newest run when a requested ID is missing. For replay-linked evidence, ensure an unknown ID or a loading state cannot show a different run as the requested receipt. Clear link labels include what opens, for example **View supplier payment on HashScan**.

### Source, money, and outcomes

- During Mirror Node loading, show a skeleton or a neutral status. The existing demo fixture supplies a different coalition and plausible-looking evidence before the live topic finishes. Suppress fixture receipts during loading. If a fallback is retained, explicitly label it **Sample walkthrough** and omit explorer links and confirmed claims for fixture data. Show unavailable and retry states separately from success.
- Keep two facts visible. Supplier quotes and delivery artifacts are simulated. Escrow, collateral, swap, payment and HCS are Hedera testnet activity when a matching transaction or record exists. A real transaction can commit a hash of a simulated delivery. Preserve both provenance facts.
- Compute and format money from existing bigint base units. In the inspected C-F40E run the UI reported 30.00 USDC baseline, 24.00 USDC supplier quote, 24.68 USDC all-in cost and 5.31 USDC net savings. The current formatter truncates independently, so cent figures can appear to differ by a cent. Keep recorded figures tied to their own fields. Show additional precision or explain display precision where necessary. The earlier 25.20 / 4.80 landing example is not this receipt.
- Underwriter fee, bond, gas reserve, supplier price, and settled savings are separate fields. Preserve units. Derive policy limits from the existing policy and historical decision data where available. Keep historical decision inputs distinct from present treasury balances.
- **Settled:** show the recorded savings and verified outcome when evidence supports it. **Breached:** show recorded compensation and its status. **Expired:** show deposit refund status to the extent evidence supports it. Keep projected savings out of realized totals for breach and expiry. A missing or pending payout stays pending or unverified. Avoid treating an HCS narrative alone as proof that funds finished moving.
- Keep explorer links tied to evidence from the selected run. Preserve historical escrow addresses per run. Distinguish ENS resolved on Sepolia, checking, and local-config fallback. ENS identity alone conveys no assessment of reliability.

## P1 · Refine the existing operator screens

| Route | Changes |
| --- | --- |
| `/market` | Lead with coalition outcomes and easy entry into a run. Keep buyer demand compact. Keep the source status near the heading. Clarify whether a metric refers to the selected run or the whole topic. |
| `/coalition?id=…` | Present one run with Match → Quote → Fund → Deliver → Settle, readable buyer contributions, quote inputs, bond, and direct link to the same audit. Keep breach and expiry status distinct. |
| `/underwriting` | Separate bond and coverage terms, treasury decision and guardrail checks, transaction evidence, and current treasury balances. Surface the recorded run consistently when a coalition link carries an ID. |
| `/activity?id=…` | Place the outcome and economics first. Group evidence into readable sections for funding, swap and payment, delivery, and settlement. Make full HCS rows available on demand. Keep existing success, breach, and expiry navigation. |
| `/agents` | Retain role filters and ENS details. Use a concise list with buyer, supplier, underwriter, and treasury labels. Give source badges text labels. |
| `/onboarding` | Present as **Operator setup**. Show network, identities, spending limits, and the existing CLI commands. Keep public viewing open. |
| App navigation | Keep cobalt rail on desktop and a compact mobile menu. Rename **My coalitions** to **Coalitions**. If the treasury address is visible, label it **Treasury · Hedera testnet** so it reads as public account context. |

Keep this scoped to the website and existing public readers. Use the current chain contracts, agent scripts, and state types as inputs. The website is a read-only Next.js app. Use the recorded replay rather than adding a browser signing or execution flow.

## Acceptance criteria

- In a fresh browser, the hero explains what PACT buys and launches the replay with one click. Guest replay and audit need no account or wallet.
- Success replay reaches the receipt with the same ID throughout, and the audit opens that exact record. Validate the displayed network and a real explorer link. Check both a slow Mirror Node response and unavailable data.
- Exercise a confirmed settled run, a breach, an expiry, bad or missing ID, reload, keyboard-only flow, reduced motion, and a 390 px viewport. Check that users always have a visible state and that buttons and links work.
- Use the project commands from the repository root: `pnpm --filter @pact/web lint`, `pnpm --filter @pact/web typecheck`, `pnpm --filter @pact/web test`, and `pnpm --filter @pact/web build`. Add focused regression tests for the selector or stage mapping if introduced. Verify the changed flows on a local or preview build.
- Report the files changed, tests actually run, and a preview URL if one already exists. Call out any unavailable evidence and any design or data differences you found.
