# PACT frontend plan

The site has two parts: a **landing page** that explains PACT in one screen, and **three app screens** that show a real coalition. Judges should be able to go from "what is this?" to "here is the transaction on HashScan" in two clicks.

## Routes

| Route | What it shows | File | Status |
|---|---|---|---|
| `/` | Landing page: hero, how it works, the receipt, guardrails, failure cases, evidence link | `apps/web/app/page.tsx`, `app/landing.css` | ✅ built (mock-free, static copy) |
| `/coalition` | One coalition: outcome, buyers, lifecycle, savings, agent cards, HCS log | `app/(app)/coalition/page.tsx` | ✅ UI on mock data |
| `/treasury` | The swap decision: 5 guardrails, balances, ledger | `app/(app)/treasury/page.tsx` | ✅ UI on mock data |
| `/evidence` | Every on-chain record with HashScan / ENS links | `app/(app)/evidence/page.tsx` | ✅ UI on mock data |

`app/(app)/layout.tsx` holds the app nav; the landing page has its own nav and footer, so the route group keeps the two apart without changing URLs.

## Two visual systems, one product

| | Landing | App screens |
|---|---|---|
| Job | Explain and send people to the demo | Let people check every number |
| Ground | Cobalt sky with print grain, then cool white paper | Cool white paper, white cards |
| Colour | The landscape carries all the colour; one red-orange action | Neutral; green = saved/passed, red = breach/failed, one blue accent |
| Type | Public Sans, Instrument Serif italic for the wordmark only | Public Sans, Geist Mono for hashes |
| Signature | Three green hills (three buyers) under one sunlit peak (the purchase), drawn in SVG | The outcome headline on the coalition card |

Tokens: landing tokens live in `app/landing.css` `:root`; app tokens in `app/globals.css`.

## What is left, in order

| # | Task | Owner | Done when |
|---|---|---|---|
| F1 | **Live data switch (C3). Done.** Each app page reads HCS through `apps/web/lib/hcs.ts` + `projectCoalition` from `@pact/core`; falls back to mock with a visible "Demo data" banner when `NEXT_PUBLIC_HCS_TOPIC_ID` is unset or the Mirror Node fails | CC | `/coalition` shows the real testnet run after `pnpm scenario success` |
| F2 | **Coalition picker (C4).** A select above the coalition card listing recent coalitions from `listCoalitions`, so judges can open the success, breach and expiry runs | GM (props only) + CC (wiring) | Three runs selectable, URL keeps `?id=` |
| F3 | **On-chain state check (C2).** `apps/web/lib/escrow.ts` reads `getCoalition(id)` over Hashio and shows a small mismatch note if HCS and the contract disagree | CX | Test with a mocked client |
| F4 | **ENS in the browser (C6).** Agent cards resolve ENS client-side with `lib/ens.ts` instead of reading names from the projection | CC | Names resolve after B4 (ENS registration) |
| F5 | **Evidence from real IDs.** Evidence page built from `.env` public IDs (topic, escrow) and the projection's tx hashes, not the mock list | CC | Every link opens a real HashScan page |
| F6 | **Landing facts from the real run.** Swap the receipt numbers for the actual run's numbers (same layout) once B6 succeeds | CC | Receipt matches HashScan |
| F7 | **Deploy (D1, D2).** Vercel, root `apps/web`, public env vars only | YOU + CC | Production URL opens in incognito on phone and desktop |
| F8 | **Final pass.** Keyboard walk, 375 / 768 / 1280 / 1920, dark mode on app screens, Lighthouse a11y ≥ 95 | CC | Checklist below all ticked |

## Checklist before the video

- [ ] `/` hero shows head, line and button at 1280 x 800 without scrolling
- [ ] Every link on `/` lands (anchors, `/coalition`, `/evidence`, GitHub)
- [ ] App screens show **live** data, banner gone
- [ ] Success, breach and expiry runs each open from the picker
- [ ] No horizontal scroll at 375
- [ ] Tab reaches every control with a visible focus ring
- [ ] `pnpm --filter @pact/web typecheck lint test` green
