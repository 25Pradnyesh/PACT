# Rules for every AI agent working on PACT

These rules apply to Codex, Gemini and Claude. **Claude Code is the lead/integrator.** It hands you a task, then reviews and merges your output.

## Read first
- `PRD.md`: the spec (v1.1 solo cut). It wins over anything else.
- `packages/core/types.ts`: the shared types (once it exists). Code against these types and do not change them. If a type is wrong, say so in your final message.

## File ownership: touch only your folders
| Agent | May edit |
|---|---|
| Claude Code | `contracts/`, `agents/`, `scripts/`, `packages/core/types.ts`, `packages/core/hcsSchema.ts`, root config |
| Codex | `packages/core/economics.ts`, `allocation.ts`, `guardrails.ts` (+ `*.test.ts`), `apps/web/lib/ens.ts`, `apps/web/lib/hcs.ts`, and any file a task explicitly names |
| Gemini | `apps/web/components/**`, `apps/web/app/**/page.tsx` layouts, `apps/web/mock.ts`. **No data fetching**: props only |

If a task seems to need a file outside your list, stop and say so.

## Conventions
- TypeScript strict, ESM. Package manager: **pnpm**.
- **Money is always `bigint` in smallest units** (tinybars, USDC 6-dec). Never use JS floats for money.
- Every ledger/UI item carries `origin: "real" | "simulated"`.
- No secrets in code. Read keys only from `process.env`. Never print them.
- Tests: vitest (TS), forge (Solidity). Add tests for anything with logic.
- Small, focused changes. Do not reformat files you didn't need to touch.

## When you finish a task
End with a short report that lists:
1. The files changed
2. The commands you ran and their results (tests pass or fail)
3. Anything you could not do or are unsure about

Do **not** commit or push unless the task says to. Claude reviews and commits.
