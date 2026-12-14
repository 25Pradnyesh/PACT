# PACT: winner research and product UX implementation plan

Prepared 6 December 2026 for Pradnyesh. This expands the earlier [ux-handoff.md](ux-handoff.md). It is a design and engineering specification; it does not claim that the live website has been changed.

## 1. Assignment to Claude Code

Work in the existing PACT repository. Inspect the current branch, working tree, AGENTS.md files, README, PRD, existing design tokens, state readers and projection types before editing. Preserve concurrent work. Implement Phase A first. Reuse existing routes, event types, components and contracts. Identify any repository changes since this review before applying assumptions.

Build a public experience where a first-time visitor can understand one group purchase, watch a recorded agent decision, and inspect its evidence without connecting a wallet. Preserve the operator CLI flow. Phase B is substantive feature work, and Phase C is a future transactional product; do not make Phase C controls look operational until their backend exists.

The earlier handoff remains relevant to route behavior and provenance. Where visual direction differs, use this specification: warm off-white reading surfaces, near-black text, existing cobalt primary action, restrained orange secondary emphasis, existing PACT serif identity, and a product diagram in the hero. Keep landscape artwork as a secondary brand detail. Do not imitate winner logos, illustrations or typography literally.

## 2. Research findings and limitations

Official ETHGlobal showcase pages confirm the nine projects' Hedera awards. Their descriptions are team-submitted evidence, not an independent audit. We do not have judges' score sheets, so the lessons below are design assessments rather than explanations of the judges' private decisions. The supplied X post was not independently retrieved.

| Project | Confirmed Hedera track | Distinctive mechanism | PACT lesson |
| --- | --- | --- | --- |
| CashETH | x402, first | Invoice financing, bounded spending, repayment priority and transaction evidence | Keep one economic object visible from input to settlement; expose who receives money and when. |
| GPU Pool | x402, second | Distributed inference and contributor compensation | Explain both participant roles and the distribution of value. |
| Inklink | x402, third | Document preparation, approval, payment, physical printing | Finish the story with a usable deliverable. |
| Deski | Studios, first | Desk robot connecting focus sessions to staked tokens | Create a memorable visible consequence of agent behavior. |
| NIVASA | Studios, second | Evidence-gated property-token lifecycle using fictional data | Make permissions, state transitions and simulation status explicit. |
| Faultline | Studios, third | Parametric trigger, committed terms and auditable settlement | Let users trace a condition to an outcome. |
| Air Agents | Hedera SDKs | Spatial voice interaction and bounded payments | Show the user action, agent action and spending boundary together. |
| SurgePass | Hedera SDKs | Verifiable admission and a paired bot-flood demonstration | Demonstrate the protected and unprotected outcomes with comparable inputs. |
| Bramble | Continuity | ENS-authorized private agent access and Hedera audit | Give access state and revocation a concrete effect. |

Direct UI observations: Air Agents pairs product previews with plain-language actions and an interactive spending-limit story. GPU Pool uses a bold hardware hero, role-specific navigation and a pool simulator. Its network directory failed to load during this review, while the page clearly disclosed the failure and kept simulation separate. CashETH's previously reviewed landing carries one invoice through funding, spending and repayment with controllable animation. These public UI observations do not establish that every native app or transaction flow was tested.

Research sources:
- https://ethglobal.com/showcase/casheth-1qy5a
- https://ethglobal.com/showcase/gpu-pool-660y7
- https://ethglobal.com/showcase/inklink-9pqtk
- https://ethglobal.com/showcase/deski-fc8z7
- https://ethglobal.com/showcase/nivasa-byhq9
- https://ethglobal.com/showcase/faultline-y8co9
- https://ethglobal.com/showcase/air-agents-eqoim
- https://ethglobal.com/showcase/surgepass-u3bm4
- https://ethglobal.com/showcase/bramble-1s6ec
- https://air-agents.vercel.app/
- https://gpupool-ethglobal.vercel.app/
- https://casheth.vercel.app/

## 3. Positioning and sponsor fit

Public headline: **AI agents buy better together.**

Supporting copy: **Pool demand, compare the full cost, and fund a shared purchase within spending limits. Follow every step to its receipt.**

Technical pitch: **PACT coordinates shared agent purchases with bounded treasury execution, collateral against defined delivery conditions, and auditable settlement.**

Initial use case: three buyer agents buying 1,000 market-data API credits each. Describe the deliverable's actual contents, usable endpoint, validity and restrictions only when implemented. Do not imply PACT sells a broad catalog today.

Primary strategic target: Smartest DeFi Agent. Make model input, selected action, deterministic checks and actual execution inspectable. A deterministic fallback must be labeled as such. A decorative AI label does not establish AI decision-making.

Profitability is a separate expansion: PACT needs genuine external service revenue and input costs, not a relabeling of buyer savings. A possible business is charging an agreed coordination fee on completed purchases. Record fee revenue separately from buyer deposits, collateral and pass-through supplier funds. Verify the economics before adding a profit claim.

Current sponsor requirements must be checked against https://ethglobal.com/events/agenticmarkets/prizes#hedera before submission. Current listed pools are $7,000 for profitability, $7,000 for DeFi intelligence and $1,000 for continuity. Continuity requires substantive event work; visual polish alone does not qualify. This plan does not guarantee eligibility or an award.

## 4. Current implementation constraints

The inspected web app is a public reader of runs initiated by CLI. It has /market, /coalition, /agents, /underwriting, /activity and /onboarding. Preserve exact coalition IDs in links. Existing demo scenarios are success, breach and expiry. Supplier quotes and delivery artifacts are simulated; individual testnet operations can have genuine transaction evidence.

Confirmed in apps/web/lib/use-pact-data.ts: when no coalition is available, usePactData returns DEMO containing a settled coalition, evidence and passing guardrails. This includes loading and error paths. Replace that behavior with explicit states.

Confirmed in apps/web/lib/use-live-coalition.ts: the requested ID is initialized once from window.location.search; polling is every five seconds. Treasury balances are fetched once and absent values become zero in usePactData. Make URL state reactive, distinguish unknown from zero, and label refresh times. Inspect pickCoalition before modifying it: the prior audit found unknown IDs falling back to the newest run.

Never couple a historical decision to today's treasury balance. Never let a refreshed latest run replace the run currently being replayed. Loading cannot show a successful transaction from another coalition.

## 5. Information architecture

Public header: PACT | How it works | Market | Evidence | GitHub. One prominent action: Replay a group buy.

Application navigation: Overview / Coalitions / Decisions / Receipts / Agents. Operator setup is a secondary destination. Reuse current routes and anchors where practical; redirects must preserve ID parameters.

Global context: network, data mode, selected coalition, last successful refresh and source health. Data mode has explicit values: Recorded run, Live run, Simulation. A live feed of a completed historical run still represents a recorded transaction history.

Audience routes:
1. Visitor or judge: landing -> recorded run -> decision -> receipt -> optional failure scenario.
2. Operator today: setup -> CLI scenario -> live run monitor -> outcome -> evidence.
3. Buyer later: service -> request -> coalition terms -> authorize -> monitor -> deliverable/settlement.
4. Supplier/underwriter later: offer/coverage terms -> capacity/collateral -> acceptance -> obligation -> payout.

Only audiences with working operational support should get active transactional controls.

## 6. Screen specifications

### S01 Landing
- Left: headline, two short explanatory sentences, Replay a group buy, Explore market, and Recorded Hedera testnet run · No wallet needed.
- Right: three buyer requests converge into one purchase. Show quantity, baseline, quoted group price and all-in estimate from one record. Before loading use a skeleton or explicitly labeled illustration.
- Draw attention to the buyer outcome and decision, not a wall of protocol logos.
- Below hero: five stages, one featured receipt, a spending-limit example, failure handling, and concise technical links.
- Place What is real in this demo? beside the demo, not only in the footer. Clearly identify simulated supplier/delivery data and confirmed testnet evidence.
- Use no autoplay intro gate. Replay begins on user action. Provide pause, previous, next and reduced-motion behavior.
- First screen should answer what is bought, who uses PACT, why group buying matters, and what the first click does.

### S02 Market / coalition directory
- Default featured record is a usable settled run. History remains sortable by most recent.
- Primary content: rows for coalition, service, buyer count, total units, all-in cost, outcome and time. Avoid placing every datum in a separate card.
- Filters: outcome and service; search ID or agent. Persist filters in URL if useful.
- Label examples, recorded runs and open opportunities distinctly. Do not describe completed test runs as joinable inventory.
- An empty result offers Clear filters. An unavailable source offers Retry and an explicitly labeled saved replay only if available.
- Cards or rows have one main action: View run. A Join action requires an actually joinable coalition and transactional backend.

### S03 Coalition overview and replay
- Header: short ID with full-ID copy, service, total demand, state, data mode.
- Use Match -> Quote -> Fund -> Deliver -> Settle as a five-stage progress control. Branch terminal states to Breached or Expired instead of forcing them through successful settlement.
- Each stage answers: actor, action, inputs, result, evidence and next expected event.
- Buyers table shows requested quantity, commitment, contribution and refund/delivery status, subject to available records.
- Right rail shows baseline, supplier cost, fees, conversion cost, net savings, and separate collateral. On mobile this is a compact summary with an expandable breakdown.
- Selected stage and full coalition ID survive refresh, back/forward navigation and shared links.
- Show recorded timestamps. Replay duration is animation duration, not actual network latency.

### S04 Quote comparison
- Compare total cost rather than supplier sticker price alone.
- Columns: supplier, units, quoted amount and token, fee, conversion estimate, expiry, coverage, all-in amount, eligibility and rejection reason.
- Show selected quote and legitimate alternatives only if the data exists. A single-quote prototype must say one quote available.
- Explain a rejection with observed value and threshold: Quote age 42s exceeds 30s limit.
- Identify model recommendation separately from policy approval. Keep unavailable fields unknown.
- Estimate badges disappear only when an actual amount is available; the settlement screen reconciles the difference.

### S05 Decision detail
- Main statement: Proceed, Wait, Requote, or Reject, using actual supported action types.
- Show input snapshot: demand, usable treasury funds, quote age, price, policy version and observation time.
- Model record: model/provider or deterministic fallback, proposal, concise explanation, parsed action and timestamp. Show recorded explanations, not invented private reasoning or confidence scores.
- Rules panel: each rule's value, comparator, threshold and pass/fail/unknown status. Separate application checks from contract-enforced restrictions.
- Execution panel: proposed -> allowed/blocked -> submitted -> confirmed/failed. One proposal may never become a transaction.
- Evidence drawer: HCS sequence/topic, transaction identifiers, contract address, relevant payload and explorer links.
- A rule failure should clearly explain whether retry, a fresh quote or an authorized configuration change is needed. The UI must not override limits itself.

### S06 Funding and treasury
- Separate buyer money, underwriter collateral, operational HBAR reserve and service revenue.
- Each row: source account, intended amount, token, pending/confirmed status and receipt.
- Treasury balance labels identify available versus reserved funds when those distinctions exist in the system. Do not invent availability from raw account balance.
- Expected versus actual conversion amount, fees and timestamp are visible.
- Current account balance has its own last-updated label. Historical decision balance stays immutable.
- Browser actions remain view-only in Phase A. Operator actions link to clear setup instructions.

### S07 Coverage / underwriting
- Present collateral posted, fee, covered condition, deadline, verification rule, beneficiary and payout cap as separate fields.
- Describe only conditions implemented by the contract. Avoid unrestricted guarantees or assertions of comprehensive insurance.
- Explain bond release, breach compensation and expiry refund as different outcomes.
- Show HBAR collateral in HBAR. Any USDC equivalent must carry price source, timestamp and an approximate label.
- Make remaining coverage and shortfall visible if the supported model can compute them. Do not imply full reimbursement from an insufficient bond.
- Disputes, discretionary arbitration and appeal controls are future features unless implemented.

### S08 Delivery
- Show what was ordered and what is actually available: quantity, artifact/endpoint, format, expiry and verification status.
- Distinguish supplier commitment, artifact receipt, content check and buyer acceptance where supported.
- A recorded hash proves commitment to bytes; it does not itself prove useful service or real delivery.
- For the current fixture artifact, say Simulated delivery artifact beside the result. Offer View sample only when it exists.
- Never expose private API keys in a public audit, public URL or HCS event. A real entitlement requires authenticated delivery.
- A real product's success action is Use credits, Open service or Download result, depending on its implementation.

### S09 Settlement receipt
- Lead with outcome and buyer benefit. Show quantity delivered and realized savings only when supported.
- Waterfall: baseline -> supplier cost -> allocated fees and conversion costs -> buyer final cost. Show underwriter compensation separately from purchase savings.
- Per-buyer table includes contribution, final charged amount, refund and status. Use actual allocation rules.
- List confirmed transfers and outstanding obligations. A settlement narrative is not sufficient evidence of each transfer.
- Actions: view full audit, copy link, export receipt JSON. CSV can follow if useful.
- Export network, full coalition ID, source times, base-unit amounts, token decimals, event references and transaction IDs. A screenshot alone is not an auditable receipt.

### S10 Breach and expiry
- Breach: state the failed condition, evidence, bond disposition, compensation amount and transfer status.
- Expiry: state which deadline elapsed, what never happened, deposited amount, refund entitlement and actual refund status.
- No counterfeit success screen; use Expired — refund pending when appropriate.
- Distinguish protocol outcome from observer outage. Missing mirror data must not label the supplier breached.
- Separate Try a new purchase from retrying the same pending transaction. Never duplicate a payment while its status is unknown.

### S11 Agents
- Name, role, network/account, resolution source, capabilities and recent recorded actions.
- ENS-resolved, local configuration fallback and unavailable are distinct.
- Identity resolution is not a trust rating. Avoid Verified supplier language based only on an ENS name.
- If historical performance is added, show sample count, period and outcome definition. Do not treat scripted test runs as external reputation.
- Show who owns each responsibility: buyer commits, supplier delivers, underwriter posts collateral, treasury executes.

### S12 Operator setup
- Rename onboarding to Operator setup while it remains CLI-based.
- Explain local execution, prerequisites, network, public account checks, model availability and policy configuration.
- Copyable commands for supported scenarios. Keep secrets out of commands displayed to public visitors.
- Show meaningful checks with pass/failed/unknown, and link troubleshooting to the relevant failure.
- Once a run exists, provide its exact monitor URL. Do not require an account to inspect public evidence.

### S13 Policy simulator — Phase B
- Permanent Simulation — no transaction will be sent label.
- Adjustable inputs: buyer count if supported, quantity, supplier price, conversion price, quote age, treasury reserve, slippage and fees.
- Reuse pure policy/economics functions where possible. A separate browser implementation must be tested for parity.
- Update final cost, net savings, every guardrail and proposed outcome on input changes.
- Presets: economical purchase; stale quote; excessive slippage; reserve too low; insufficient savings.
- Reset restores the selected baseline. Simulation changes never change the historical record or live policy.
- Explain changes in a concise activity region: Reserve rule changed from pass to fail.
- Label arithmetic/policy simulation accurately. Do not imply a new LLM inference ran unless one actually did.

### S14 Evidence view
- Overview first, raw logs on demand. Filters: deposits, decisions, swaps, supplier payments, delivery, settlement.
- Every item has actor, event time, source, amount/unit if relevant and verification status.
- Verify independently where possible. Use Verified, Pending, Mismatch, Unavailable and Not checked distinctly.
- HCS ordering and contract execution are separate evidence dimensions. Event association must use the full coalition ID and correct historical addresses.
- Direct explorer links include correct network. Invalid or unavailable links are not replaced by generic success badges.

## 7. Future buyer journey — Phase C

This is a product design target requiring intent APIs, authentication, authorization, quote lifecycle, transaction orchestration, entitlement delivery and recovery. Keep the prototype's capability labels accurate until these exist.

1. **Choose service.** See provider, exact SKU, units, validity, restrictions, baseline and aggregation deadline before login.
2. **Create request.** Enter quantity, maximum total spend including fees, minimum savings and latest acceptable delivery time. Validate units and decimal precision inline. Save draft locally where appropriate, without secrets.
3. **Inspect proposed group.** See matched demand, funding target, supplier, all-in estimate, your allocation and deadline. Explain what happens if the group does not form. Do not invent other participants.
4. **Review terms.** Show quote expiry, fee recipient, amount at risk, collateral conditions, refund path and exact authorization. Revalidate when a quote expires.
5. **Connect and authorize.** Request wallet connection only at the first required signature. Separate account connection, permissions and transfer authorization. Explain token association/allowance only if the chosen chain integration requires it. Limit the scope and amount of any allowance.
6. **Fund.** Show amount, asset, recipient, network fee and expected finality. Preserve draft on rejected signature. Handle wrong network, insufficient token balance and insufficient fee balance separately.
7. **Track.** Display what is pending, who acts next and the next deadline. Closing the browser does not change the underlying run; a shared URL reopens it.
8. **Receive.** Deliver a real authenticated entitlement or artifact. Show verification and any acceptance action the contract actually supports.
9. **Settle.** Present final charge, refund, savings and receipt. A repeat purchase prefills a draft and requires current terms; it never repeats a charge silently.

For every mutation: authenticate actor, authorize action against current state, enforce idempotency, revalidate terms server-side, record attempt and outcome, and reconcile pending transactions before enabling retries. Private keys never belong in browser bundles. Do not add a public unauthenticated endpoint that runs the local scenario CLI.

## 8. Proposed additions, ranked

| Priority | Feature | Why it helps | Dependency |
| --- | --- | --- | --- |
| A0 | Honest source states and exact-ID navigation | Eliminates misleading evidence | Frontend state model and selectors |
| A0 | One-click recorded purchase replay | First visitor reaches the value quickly | Existing event projection |
| A0 | Decision explanation plus guardrail evidence | Makes agent intelligence assessable | Existing proposal and rule events |
| A0 | Cost breakdown and outcome receipt | Makes economics understandable | Canonical base-unit accounting |
| A1 | Success, breach and expiry comparison | Shows robustness and conditional protection | Three supported scenario records |
| A1 | Shareable evidence drawer/export | Makes verification convenient | Stable event identifiers |
| B1 | Policy simulator | Lets users explore why a decision changes | Shared pure rules and provenance |
| B1 | Real deliverable adapter | Closes the loop from funds to usable value | Supplier API, authentication and verification |
| B1 | Real quote comparison | Gives the agent a meaningful choice | At least two genuine comparable offers |
| B2 | External buyer/service-fee ledger | Establishes actual business economics | Real counterparty, billing and cost attribution |
| B2 | Adaptive choice based on outcomes | Demonstrates learning or useful adaptation | Sufficient real observations and versioned policy |
| C | Self-service requests and authorization | Turns observer into customer | Backend, wallet integration and recovery |

Do not spend the submission window on a broad catalog, chat assistant, referral program, leaderboard, NFT badges, decorative 3D world or a new protocol integration that does not improve the purchase. If implementing adaptation, retain observed data, old/new policy, reason and before/after outcome; do not market a fixed threshold as learning.

## 9. State and data contract

Recommended discriminated data states:
- loading: no evidence yet; skeleton, no money claims.
- empty: source loaded successfully but no matching records.
- error: request failed and no valid snapshot exists.
- stale: prior verified snapshot remains; show age and failed refresh.
- ready: selected record and source details available.
- not-found: explicit ID absent; never fall back silently.
- simulation: deliberately selected sample or what-if inputs.

Keep provenance on fields or logical groups: recorded on-chain, recorded off-chain, simulated, estimated, unavailable. One page-wide Live badge is insufficient for a mixed-source flow.

Pin run identity, source network, historical escrow, token decimals, policy version and event range. Polling deduplicates events and handles out-of-order arrival. An incomplete event set yields an incomplete stage, not invented completion. Use authoritative contract state for financial completion when available and identify conflicts.

Accounting: store and compute base units using bigint. Format at display boundaries. Define a rounding policy and reveal extra precision when needed. Sum unrounded values before formatting. Avoid mixing HBAR collateral with USDC savings. Unknown fees remain unknown, and an estimate remains an estimate. Report gross group discount, buyer net savings and protocol revenue as different quantities.

## 10. Visual and interaction system

- Desktop content width approximately 1200px, with a 60/40 hero and comfortable margins. App detail layouts can use a main column plus a 320px summary rail where space allows.
- Spacing scale 4/8/12/16/24/32/48/64. Use 12–16px radii for primary panels and restrained borders. Avoid nested rounded boxes for each text fragment.
- Existing serif for editorial headlines; readable sans for controls/body; monospace only for IDs and technical values. Body approximately 16px. Avoid tiny ledger text.
- Cobalt means primary action/selection; green confirmed; amber pending; red blocked/failed. Pair each color with icon and text. Simulation uses a visible neutral badge.
- One dominant action per state. Secondary actions are links or quiet buttons. Disabled actions explain why.
- Motion illustrates a meaningful change. Keep transitions short, pauseable and optional. No scroll hijacking, cursor effects or fake live tickers.
- At 390px: single column; progress becomes compact steps; totals stay readable; tables become labeled rows or explicit scroll regions. No hover-only explanation. Large enough tap targets, generally 44px.
- Keyboard order follows reading order. Visible focus, proper labels, native buttons and headings, accessible errors, focus management in dialogs/drawers. Respect reduced motion and avoid continuous screen-reader announcements on polling.
- Time: display user-local timestamps with timezone and exact value on expansion. Countdown reaching zero triggers source recheck, not assumed settlement.
- Load useful copy and controls before decorative media. Reserve media dimensions. Lazy-load below-fold animation. Cancel polling on unmount and prevent duplicate requests across components where practical.

## 11. Demo script

Target roughly 3 minutes 30 seconds; recheck current event submission requirements.

- 0:00–0:20: Three agents need the same market-data product; isolated purchases cost more.
- 0:20–0:50: Show pooled demand, one supplier quote and the full cost after fees.
- 0:50–1:35: Open the actual model proposal, inputs and five checks. Explain why the selected action is useful. Identify fallback mode if present.
- 1:35–2:15: Show funded escrow, conversion, payment and matching explorer evidence from one run.
- 2:15–2:45: Show delivery status and final receipt, clearly labeling simulated artifacts.
- 2:45–3:15: Show a blocked decision or breach/expiry recovery. Distinguish a simulator from an executed recorded failure case.
- 3:15–3:30: Explain what is implemented, what is simulated, and what external buyer/supplier integration comes next.

Use the same full coalition ID throughout the successful story. Preselect records, check evidence links before recording, and keep a clearly labeled recorded fallback for network outages.

## 12. Acceptance and validation

### Phase A release gate
- Fresh visitor can explain the purchase and reach its receipt without login.
- Loading, empty, unavailable and invalid-ID paths cannot display a settled fixture as genuine evidence.
- Exact ID persists across market, coalition, decision and activity links; back/forward and client-side query changes work.
- Replay stays pinned while newer runs arrive. A selected failure run never becomes the default successful record silently.
- Current balances cannot overwrite historical decision inputs. Unknown balance never displays as a confirmed zero.
- Successful settlement, breach compensation and expiry refund each display only evidence-supported amounts/statuses.
- Every visible CTA has a real destination or implemented behavior. No browser button claims to execute a CLI-only operation.
- Mobile 390px and desktop 1440px are usable, keyboard navigation works, reduced motion removes nonessential animation.

### Focused tests
- Selector: valid, missing and unknown explicit IDs; no accidental latest fallback.
- URL transition: switching IDs updates the record; stale request completion cannot overwrite the selection.
- Projection: duplicate/out-of-order/missing events and all three terminal outcomes.
- Accounting: base-unit precision, rounding, fee inclusion and separate token units.
- Simulator: parity with policy functions, boundary values and no mutation of live configuration.
- UI: source outage with and without last good data; pending transaction; failed transaction; stale quote; no model availability.

Use the repository's actual scripts. At review time the proposed web checks were pnpm --filter @pact/web lint, typecheck, test and build; verify these scripts exist before running. Complete checks appropriate to the changes and report actual outcomes. Validate with a local/preview build, not source inspection alone. Financial mutations in later phases need dedicated contract/integration tests and duplicate-submission tests.

### Implementation report from Claude
Return: changed files; before/after behavior; verified screenshots or preview if available; tests run and results; data source/evidence limitations; remaining Phase B/C work. Update README with current demo mode and implementation boundaries. Keep submission claims consistent with deployed behavior.

## 13. Recommended execution order

1. Fix data truth, URL selection, stale/unknown balances and state handling.
2. Build landing and pinned replay using one canonical settled record.
3. Build decision detail, economics summary and evidence drawer.
4. Add breach/expiry outcomes and run comparison.
5. Verify mobile, loading/error states and all deep links.
6. Add simulator only after the reliable replay works.
7. Choose one substantive extension: real supplier delivery or real external customer economics. Integrate and prove it end to end.
8. Record the demo and align README/submission with evidence.

The design objective is a short, understandable path from customer intent to agent decision to verifiable outcome. Every new feature should improve one of those steps.
