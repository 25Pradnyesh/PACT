"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CoalitionProjection } from "@pact/core";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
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

/* ---- Agent stage: characters on a soft card; token chips ride the links (SMIL, hidden under reduced motion) ---- */

type NodeId = "b0" | "b1" | "b2" | "escrow" | "uw" | "treasury" | "supplier";
type Shape = "circle" | "squircle" | "hex" | "vault" | "blob";

const POS: Record<NodeId, [number, number]> = {
  b0: [84, 74],
  b1: [84, 180],
  b2: [84, 286],
  escrow: [310, 180],
  uw: [440, 56],
  treasury: [440, 304],
  supplier: [548, 180],
};

interface Link {
  d: string;
  /** Links sharing a group light up together. */
  g: string;
  /** Draw the base line (one link per group does). */
  line?: boolean;
  chip: string;
  on: StageKey[];
}

const REQ = ["M84,74 Q300,60 548,180", "M84,180 L548,180", "M84,286 Q300,300 548,180"];
const REQ_BACK = ["M548,180 Q300,60 84,74", "M548,180 L84,180", "M548,180 Q300,300 84,286"];

const LINKS: Link[] = [
  ...[0, 1, 2].flatMap((i): Link[] => [
    { g: `req${i}`, d: REQ[i]!, line: true, chip: "1 lot", on: ["match"] },
    { g: `req${i}`, d: REQ_BACK[i]!, chip: "quote", on: ["quote"] },
    { g: `req${i}`, d: REQ_BACK[i]!, chip: "data", on: ["deliver"] },
    { g: `fund${i}`, d: `M84,${POS[`b${i}` as NodeId][1]} Q200,${POS[`b${i}` as NodeId][1]} 310,180`, line: true, chip: "HBAR", on: ["fund"] },
  ]),
  { g: "uw", d: "M440,56 L310,180", line: true, chip: "bond", on: ["fund"] },
  { g: "uw", d: "M310,180 L440,56", chip: "bond back", on: ["settle"] },
  { g: "tr", d: "M310,180 L440,304", line: true, chip: "HBAR", on: ["deliver", "settle"] },
  { g: "ts", d: "M440,304 Q530,300 548,180", line: true, chip: "USDC", on: ["deliver"] },
];

const ACTIVE_NODES: Record<StageKey, NodeId[]> = {
  match: ["b0", "b1", "b2", "supplier"],
  quote: ["b0", "b1", "b2", "supplier"],
  fund: ["b0", "b1", "b2", "escrow", "uw"],
  deliver: ["b0", "b1", "b2", "escrow", "treasury", "supplier"],
  settle: ["escrow", "uw", "treasury"],
};

const FLOW_TEXT: Record<StageKey, string> = {
  match: "buyer requests are pooled into one order",
  quote: "the supplier's group quote comes back to the buyers",
  fund: "buyers deposit into PactEscrow and the underwriter posts collateral",
  deliver: "the treasury swaps via SaucerSwap and pays the supplier, then the supplier delivers to the buyers",
  settle: "PactEscrow releases the underwriter's collateral and settles with the treasury",
};

interface Agent {
  id: NodeId;
  name: string;
  role: string;
  shape: Shape;
  tone: string;
}

function AgentStage({ stage, run, stages, go }: { stage: Stage; run: CoalitionProjection; stages: Stage[]; go: (i: number) => void }) {
  const names = run.events
    .map((e) => e.message)
    .filter((m) => m.type === "INTENT")
    .slice(0, 3)
    .map((m) => nice(m.actor));
  const buyer = (i: number) => names[i] ?? `Buyer ${"ABC"[i]}`;
  const agents: Agent[] = [
    { id: "b0", name: buyer(0), role: "Buyer agent: wants 1 lot", shape: "circle", tone: "cyan" },
    { id: "b1", name: buyer(1), role: "Buyer agent: wants 1 lot", shape: "squircle", tone: "green" },
    { id: "b2", name: buyer(2), role: "Buyer agent: wants 1 lot", shape: "circle", tone: "violet" },
    { id: "escrow", name: "PactEscrow", role: "Contract that holds every deposit", shape: "vault", tone: "ink" },
    { id: "uw", name: "Underwriter", role: "Posts collateral that pays buyers if delivery fails", shape: "hex", tone: "pink" },
    { id: "treasury", name: "Treasury", role: "Swaps HBAR for USDC on SaucerSwap behind five limits", shape: "blob", tone: "amber" },
    { id: "supplier", name: "Supplier", role: "Sells the data and commits its hash on-chain", shape: "squircle", tone: "blue" },
  ];
  const on = ACTIVE_NODES[stage.key];
  const live = LINKS.filter((l) => l.on.includes(stage.key));
  const groups = new Set(live.map((l) => l.g));
  const label = `Step ${stage.title}: ${FLOW_TEXT[stage.key]}. Buyers: ${[0, 1, 2].map(buyer).join(", ")}.`;

  return (
    <div className={`l-arena__stage${stage.tone === "breach" ? " is-breach" : ""}`}>
      <svg className="l-links" viewBox="0 0 640 360" role="img" aria-label={label}>
        {LINKS.filter((l) => l.line).map((l) => (
          <path key={l.d} d={l.d} className={`l-link-line${groups.has(l.g) ? " is-active" : ""}`} />
        ))}
        <g key={stage.key} className="l-chips">
          {live.map((l, n) => (
            <g key={l.d + l.chip} className="l-chip">
              <rect x={-(l.chip.length * 3.4 + 9)} y={-10} width={l.chip.length * 6.8 + 18} height={20} rx={10} />
              <text textAnchor="middle" y={4}>
                {l.chip}
              </text>
              <animateMotion dur="2.6s" begin={`${(n % 3) * 0.35}s`} repeatCount="indefinite" path={l.d} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.25 1" />
            </g>
          ))}
        </g>
      </svg>
      {agents.map((a) => {
        const awake = on.includes(a.id);
        const first = stages.findIndex((s) => ACTIVE_NODES[s.key].includes(a.id));
        const [x, y] = POS[a.id];
        return (
          <button
            key={a.id}
            type="button"
            className={`l-agent l-agent--${a.shape} l-agent--${a.tone}${a.id.startsWith("b") ? " l-agent--buyer" : ""}${awake ? " is-awake" : ""}`}
            style={{ left: `${(x / 640) * 100}%`, top: `${(y / 360) * 100}%` }}
            onClick={() => (awake || first < 0 ? undefined : go(first))}
            aria-label={`${a.name}. ${a.role}.${awake ? " Working in this step." : first >= 0 ? ` Show its first step, ${stages[first]!.title}.` : ""}`}
          >
            <span className="l-agent__face" aria-hidden="true">
              <span className="l-agent__eye" />
              <span className="l-agent__eye" />
            </span>
            <span className="l-agent__name" aria-hidden="true">
              {a.name.replace(/^Wallet /, "")}
            </span>
            <span className="l-agent__tip" aria-hidden="true">
              {a.role}
            </span>
          </button>
        );
      })}
    </div>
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

            <p className="l-sr" aria-live="polite">
              {stage ? `Stage ${index + 1} of ${stages.length}: ${stage.title}. ${stage.summary}` : ""}
            </p>
            {stage ? (
              <>
                <div className="l-replay__grid">
                  <div className="l-arena">
                    <AgentStage stage={stage} run={run} stages={stages} go={go} />
                    <div className="l-player">
                      <p className="l-player__now">
                        <span className="l-player__n">{String(index + 1).padStart(2, "0")}</span>
                        <strong>{stage.title}</strong>
                      </p>
                      <ol className="l-player__steps" aria-label="Replay stages">
                        {stages.map((s, i) => (
                          <li key={s.key}>
                            <button
                              type="button"
                              onClick={() => go(i)}
                              aria-current={i === index ? "step" : undefined}
                              aria-label={`Step ${i + 1}: ${s.title}`}
                              title={s.title}
                              className={`l-dash${i <= index ? " is-on" : ""}${s.tone === "breach" ? " is-breach" : ""}`}
                            />
                          </li>
                        ))}
                      </ol>
                      <div className="l-player__ctl">
                        <button type="button" className="l-round" onClick={() => go(Math.max(0, index - 1))} disabled={index === 0} aria-label="Previous step">
                          <ChevronLeft size={18} aria-hidden="true" />
                        </button>
                        <button type="button" className="l-round l-round--main" onClick={togglePlay} aria-label={playing ? "Pause" : index >= stages.length - 1 ? "Replay from start" : "Play"}>
                          {playing ? <Pause size={18} aria-hidden="true" /> : index >= stages.length - 1 ? <RotateCcw size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                        </button>
                        <button type="button" className="l-round" onClick={() => go(Math.min(stages.length - 1, index + 1))} disabled={index >= stages.length - 1} aria-label="Next step">
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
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
