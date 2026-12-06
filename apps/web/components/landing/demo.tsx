"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CoalitionProjection } from "@pact/core";
import { DecisionPanel } from "@/components/pact/decision-panel";
import { ReceiptPanel } from "@/components/pact/receipt-panel";
import { formatUsdc } from "@/lib/format";
import { newestSettled, type LiveStatus } from "@/lib/live";
import { shortId } from "@/lib/pact-data";
import { nice, replayStages, type Stage, type StageKey } from "@/lib/replay";
import { useRecordedTopic } from "@/lib/use-live-coalition";

const STEP_MS = 3200;

interface Replay {
  status: LiveStatus;
  /** The recorded run being replayed. Pinned on first load, so polling never swaps it mid-story. */
  run: CoalitionProjection | null;
  stages: Stage[];
  index: number;
  playing: boolean;
  go: (i: number) => void;
  start: () => void;
  togglePlay: () => void;
}

const Ctx = createContext<Replay | null>(null);
const useReplay = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useReplay outside ReplayProvider");
  return v;
};

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ReplayProvider({ children }: { children: ReactNode }) {
  const { status, all } = useRecordedTopic();
  const [run, setRun] = useState<CoalitionProjection | null>(null);
  const [index, setIndex] = useState(0);
  const [autoplay, setPlaying] = useState(false);

  // Pin the first settled run seen; later polls never replace it (state set during render, not in an effect).
  const candidate = newestSettled(all);
  if (!run && candidate) setRun(candidate);

  const stages = useMemo(() => (run ? replayStages(run) : []), [run]);
  const playing = autoplay && index < stages.length - 1;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setIndex((i) => i + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, index]);

  const go = useCallback((i: number) => {
    setPlaying(false);
    setIndex(i);
  }, []);
  const start = useCallback(() => {
    setIndex(0);
    setPlaying(!reducedMotion()); // reduced motion: open at the first stage, no autoplay
  }, []);
  const togglePlay = useCallback(() => {
    if (playing) return setPlaying(false);
    setIndex((i) => (i >= stages.length - 1 ? 0 : i));
    setPlaying(true);
  }, [playing, stages.length]);

  const value: Replay = { status, run, stages, index, playing, go, start, togglePlay };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Hero action: a real anchor (works without JS), which also starts the replay. */
export function ReplayCta({ className }: { className?: string }) {
  const { start } = useReplay();
  return (
    <a
      href="#replay"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        start();
        const target = document.getElementById("replay-title");
        target?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
        target?.focus({ preventScroll: true });
        history.replaceState(null, "", "#replay");
      }}
    >
      Replay a group buy
    </a>
  );
}

/** Hero diagram: three buyer requests becoming one order, with figures from the pinned run. */
export function HeroPreview() {
  const { run, status } = useReplay();
  const intents = run ? run.events.map((e) => e.message).filter((m) => m.type === "INTENT") : [];
  const econ = run?.economics ?? null;
  const groupPrice = run?.coalitionQuoteUsdc ?? null;
  const simulatedSupplier = run ? run.events.some((e) => e.message.type === "COALITION_QUOTE" && e.message.origin === "simulated") : false;
  const loading = !run && (status.kind === "loading" || status.kind === "live");
  const rows = intents.length ? intents : null;
  const lots = rows ? rows.reduce((s, m) => s + (m.type === "INTENT" ? m.data.lots : 0), 0) : 3;

  return (
    <figure className="l-preview" aria-labelledby="preview-cap">
      <figcaption id="preview-cap" className="l-preview__cap">
        {run ? (
          <>
            Recorded run <span className="l-mono">{shortId(run.coalitionId)}</span>, Hedera testnet
          </>
        ) : loading ? (
          "Loading the recorded run…"
        ) : (
          "Example only: the recorded run could not be loaded"
        )}
      </figcaption>
      <ol className="l-preview__buyers" aria-label="Buyer requests">
        {(rows ?? [0, 1, 2]).map((m, i) => (
          <li key={i} className={loading ? "l-skel" : undefined}>
            <span>{typeof m === "object" ? nice(m.actor) : `Buyer ${"ABC"[i]}`}</span>
            <span className="l-mono">{typeof m === "object" && m.type === "INTENT" ? `${(m.data.lots * 1000).toLocaleString("en-US")} credits` : "1,000 credits"}</span>
          </li>
        ))}
      </ol>
      <div className="l-preview__join" aria-hidden="true" />
      <div className="l-preview__order">
        <p className="l-preview__order-head">One order, {(lots * 1000).toLocaleString("en-US")} market-data API credits</p>
        <dl>
          <div>
            <dt>Buying alone</dt>
            <dd>{econ ? formatUsdc(econ.baselineTotalUsdc) : "—"}</dd>
          </div>
          <div>
            <dt>Group price{simulatedSupplier ? " (simulated supplier)" : ""}</dt>
            <dd>{groupPrice !== null ? formatUsdc(groupPrice) : "—"}</dd>
          </div>
          <div>
            <dt>All-in, with fees, swap and gas</dt>
            <dd>{econ ? formatUsdc(econ.coalitionCostUsdc) : "—"}</dd>
          </div>
          <div className="l-preview__saved">
            <dt>Saved together</dt>
            <dd>{econ ? formatUsdc(econ.netSavingsUsdc) : "—"}</dd>
          </div>
        </dl>
      </div>
    </figure>
  );
}

function StageBody({ stage }: { stage: Stage }) {
  return (
    <div className="l-stage">
      <p className="l-stage__actor">{stage.actor}</p>
      <p className="l-stage__summary">{stage.summary}</p>
      {stage.facts.length ? (
        <dl className="l-facts">
          {stage.facts.map((f) => (
            <div key={f.label}>
              <dt>
                {f.label}
                {f.origin === "simulated" ? <span className="l-badge">Simulated</span> : null}
              </dt>
              <dd title={f.exact ? `Exact: ${f.exact}` : undefined}>{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {stage.evidence.length ? (
        <ul className="l-evidence">
          {stage.evidence.map((e) => (
            <li key={e.href + e.label}>
              <a className="l-link" href={e.href} target="_blank" rel="noreferrer">
                {e.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---- Flow diagram (plain SVG; dots are SMIL animateMotion, hidden under reduced motion) ---- */

const BUYER_Y = [44, 150, 256];
type NodeId = "b0" | "b1" | "b2" | "escrow" | "uw" | "treasury" | "supplier";
interface Flow {
  d: string;
  /** Edges sharing a group light up together. */
  g: string;
  /** Draw the base line for this flow (one flow per group does). */
  line?: boolean;
  on: StageKey[];
}

const FLOWS: Flow[] = [
  ...BUYER_Y.flatMap((cy, i): Flow[] => [
    { g: `bus${i}`, d: `M8,${cy} H4 V292 H530 V174`, on: ["match"] },
    { g: `bus${i}`, d: `M530,174 V292 H4 V${cy} H8`, line: true, on: ["quote", "deliver"] },
    { g: `fund${i}`, d: `M140,${cy} L214,${44 + 8 * i}`, line: true, on: ["fund"] },
  ]),
  { g: "uw", d: "M272,126 V68", line: true, on: ["fund"] },
  { g: "uw", d: "M272,68 V126", on: ["settle"] },
  { g: "br", d: "M330,40 H372 V248 H330", line: true, on: ["settle"] },
  { g: "ts", d: "M330,268 H470 V174", line: true, on: ["deliver"] },
];

const ACTIVE_NODES: Record<StageKey, NodeId[]> = {
  match: ["b0", "b1", "b2"],
  quote: ["b0", "b1", "b2", "supplier"],
  fund: ["b0", "b1", "b2", "escrow", "uw"],
  deliver: ["b0", "b1", "b2", "treasury", "supplier"],
  settle: ["escrow", "uw", "treasury"],
};

const FLOW_TEXT: Record<StageKey, string> = {
  match: "buyer requests are pooled into one order",
  quote: "the supplier's group quote comes back to the buyers",
  fund: "buyers deposit into PactEscrow and the underwriter posts collateral",
  deliver: "the treasury swaps via SaucerSwap and pays the supplier, then the supplier delivers to the buyers",
  settle: "PactEscrow releases the underwriter's collateral and settles with the treasury",
};

function Node({ x, y, w, title, sub, active }: { x: number; y: number; w: number; title: string; sub?: string; active: boolean }) {
  return (
    <g className={`l-flow__node${active ? " is-active" : ""}`}>
      <rect x={x} y={y} width={w} height={48} rx={10} />
      <text x={x + w / 2} y={sub ? y + 21 : y + 29} textAnchor="middle" className="l-flow__t">
        {title}
      </text>
      {sub ? (
        <text x={x + w / 2} y={y + 38} textAnchor="middle" className="l-flow__sub">
          {sub}
        </text>
      ) : null}
    </g>
  );
}

function FlowDiagram({ stage, run }: { stage: Stage; run: CoalitionProjection }) {
  const names = run.events
    .map((e) => e.message)
    .filter((m) => m.type === "INTENT")
    .slice(0, 3)
    .map((m) => nice(m.actor));
  const buyer = (i: number) => names[i] ?? `Buyer ${"ABC"[i]}`;
  const on = ACTIVE_NODES[stage.key];
  const live = FLOWS.filter((f) => f.on.includes(stage.key));
  const groups = new Set(live.map((f) => f.g));
  const label = `Flow diagram, step ${stage.title}: ${FLOW_TEXT[stage.key]}. Buyers: ${[0, 1, 2].map(buyer).join(", ")}.`;

  return (
    <svg className={`l-flow${stage.tone === "breach" ? " is-breach" : ""}`} viewBox="0 0 560 300" role="img" aria-label={label}>
      {FLOWS.filter((f) => f.line).map((f) => (
        <path key={f.g + f.d} d={f.d} className={`l-flow__edge${groups.has(f.g) ? " is-active" : ""}`} />
      ))}
      {[0, 1, 2].map((i) => (
        <Node key={i} x={8} y={BUYER_Y[i]! - 24} w={132} title={buyer(i).replace(/^Wallet /, "")} active={on.includes(`b${i}` as NodeId)} />
      ))}
      <Node x={214} y={20} w={116} title="PactEscrow" sub="Escrow contract" active={on.includes("escrow")} />
      <Node x={214} y={126} w={116} title="Underwriter" sub="Collateral" active={on.includes("uw")} />
      <Node x={214} y={232} w={116} title="Treasury" sub="SaucerSwap" active={on.includes("treasury")} />
      <Node x={424} y={126} w={128} title="Supplier" sub="PACT Data" active={on.includes("supplier")} />
      <g key={stage.key}>
        {live.map((f) => (
          <circle key={f.d} r={5} className="l-flow__dot">
            <animateMotion dur="2.2s" repeatCount="indefinite" path={f.d} />
          </circle>
        ))}
      </g>
    </svg>
  );
}

export function ReplaySection() {
  const { run, stages, index, playing, go, togglePlay, status } = useReplay();
  const stage = stages[index];

  return (
    <section id="replay" className="l-section l-replay" aria-labelledby="replay-title">
      <div className="l-wrap">
        <div className="l-replay__head">
          <h2 id="replay-title" className="l-h2" tabIndex={-1}>
            Replay a recorded group buy
          </h2>
          <p className="l-lede">
            One real run, step by step: the same coalition and the same amounts from first request to receipt. The replay speed is animation, not network time.
          </p>
        </div>

        {!run ? (
          <div className="l-replay__state" role={status.kind === "loading" ? "status" : "alert"}>
            {status.kind === "loading"
              ? "Reading the recorded run from the Hedera Mirror Node…"
              : status.kind === "unavailable"
                ? `The recorded run could not be loaded${status.kind === "unavailable" && status.detail ? ` (${status.detail})` : ""}. No sample figures are shown in its place.`
                : "No settled run is on the evidence topic yet."}
            {status.kind === "unavailable" ? (
              <button type="button" className="l-btn l-btn--quiet" onClick={() => location.reload()}>
                Retry
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="l-replay__bar">
              <p className="l-replay__id">
                Coalition <span className="l-mono">{shortId(run.coalitionId)}</span>
                <button type="button" className="l-copy" onClick={() => void navigator.clipboard?.writeText(run.coalitionId)} title={run.coalitionId}>
                  Copy full ID
                </button>
              </p>
              <div className="l-replay__links">
                <a className="l-link" href={`/coalition?id=${run.coalitionId}`}>
                  View coalition details
                </a>
                <a className="l-link" href={`/activity?id=${run.coalitionId}`}>
                  View audit trail
                </a>
              </div>
            </div>

            <div className="l-replay__toolbar">
            <ol className="l-stepper" aria-label="Replay stages">
              {stages.map((s, i) => (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={i === index ? "step" : undefined}
                    className={`l-step${i === index ? " is-current" : ""}${s.done ? " is-done" : ""}${s.tone === "breach" ? " is-breach" : ""}`}
                  >
                    <span className="l-step__n">{i + 1}</span>
                    {s.title}
                  </button>
                </li>
              ))}
            </ol>

            <div className="l-replay__controls">
              <button type="button" className="l-btn l-btn--quiet" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0}>
                Previous
              </button>
              <button type="button" className="l-btn l-btn--quiet" onClick={togglePlay} aria-pressed={playing}>
                {playing ? "Pause" : index >= stages.length - 1 ? "Replay from start" : "Play"}
              </button>
              <button type="button" className="l-btn l-btn--quiet" onClick={() => go(Math.min(stages.length - 1, index + 1))} disabled={index >= stages.length - 1}>
                Next
              </button>
            </div>
            </div>

            <p className="l-sr" aria-live="polite">
              {stage ? `Stage ${index + 1} of ${stages.length}: ${stage.title}. ${stage.summary}` : ""}
            </p>
            {stage ? (
              <>
                <div className="l-replay__grid">
                  <FlowDiagram stage={stage} run={run} />
                  <StageBody stage={stage} />
                </div>
                {stage.key === "deliver" ? (
                  <div className="l-stage__panel">
                    <DecisionPanel projection={run} />
                  </div>
                ) : null}
                {stage.key === "settle" ? (
                  <div className="l-stage__panel">
                    <ReceiptPanel projection={run} topicId={run.evidence.find((e) => e.kind === "hcs")?.value ?? ""} escrow={run.evidence.find((e) => e.kind === "contract")?.value ?? null} />
                  </div>
                ) : null}
              </>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
