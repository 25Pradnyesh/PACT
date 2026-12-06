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
  const [autoplay, setPlaying] = useState(true); // loops on its own; reduced motion keeps it still

  // Pin the first settled run seen; later polls never replace it (state set during render, not in an effect).
  const candidate = newestSettled(all);
  if (!run && candidate) setRun(candidate);

  const stages = useMemo(() => (run ? replayStages(run) : []), [run]);
  const playing = autoplay && stages.length > 1;

  useEffect(() => {
    if (!playing || reducedMotion()) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % stages.length), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, index, stages.length]);

  const go = useCallback((i: number) => {
    setPlaying(false);
    setIndex(i);
  }, []);
  const start = useCallback(() => {
    setIndex(0);
    setPlaying(!reducedMotion()); // reduced motion: open at the first stage, no autoplay
  }, []);
  const togglePlay = useCallback(() => {
    setPlaying(!playing);
  }, [playing]);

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
// The person's wallet is buyer A, then the PACT agents in name order.
const isWallet = (actor: string) => /^0x[0-9a-fA-F]{40}$/.test(actor);
const buyerOrder = <T extends { actor: string }>(xs: T[]) =>
  [...xs].sort((x, y) => Number(isWallet(y.actor)) - Number(isWallet(x.actor)) || nice(x.actor).localeCompare(nice(y.actor)));

export function HeroPreview() {
  const { run, status, stages, index, go } = useReplay();
  const intents = run ? run.events.map((e) => e.message).filter((m) => m.type === "INTENT") : [];
  const econ = run?.economics ?? null;
  const groupPrice = run?.coalitionQuoteUsdc ?? null;
  const simulatedSupplier = run ? run.events.some((e) => e.message.type === "COALITION_QUOTE" && e.message.origin === "simulated") : false;
  const loading = !run && (status.kind === "loading" || status.kind === "live");
  const lots = intents.reduce((s, m) => s + (m.type === "INTENT" ? m.data.lots : 0), 0) || 3;
  const hasWallet = intents.some((m) => isWallet(m.actor));
  const savedPct = econ && econ.baselineTotalUsdc > 0n ? Number((econ.netSavingsUsdc * 1000n) / econ.baselineTotalUsdc) / 10 : null;
  const stage = stages[index];

  return (
    <figure className="l-preview l-preview--stage" aria-labelledby="preview-cap">
      <figcaption id="preview-cap" className="l-preview__cap">
        <span>
          {run ? (
            <>
              Recorded run <span className="l-mono">{shortId(run.coalitionId)}</span>, Hedera testnet
            </>
          ) : loading ? (
            "Loading the recorded run…"
          ) : (
            "The recorded run could not be loaded"
          )}
        </span>
        {stage ? (
          <span className="l-preview__step" aria-hidden="true">
            <span className="l-mono">{String(index + 1).padStart(2, "0")}</span> {stage.title}
          </span>
        ) : null}
      </figcaption>
      {/* A moving picture of the replay below; the replay section is the accessible, controllable copy. */}
      <div className="l-arena l-arena--hero" inert aria-hidden="true">
        {run && stage ? <AgentStage stage={stage} run={run} stages={stages} go={go} /> : <div className={`l-arena__stage${loading ? " l-skel" : ""}`} />}
      </div>
      <div className="l-preview__order">
        <div className="l-preview__order-head">
          <p>Group receipt</p>
          {run ? <span className="l-preview__pill">Settled</span> : null}
        </div>
        <p className="l-preview__order-sub">
          Buyers A{hasWallet ? " (user wallet)" : ""}, B and C: one order of {(lots * 1000).toLocaleString("en-US")} market-data API credits
        </p>
        <dl>
          <div>
            <dt>Buying alone</dt>
            <dd>{econ ? formatUsdc(econ.baselineTotalUsdc) : <Pending loading={loading} />}</dd>
          </div>
          <div>
            <dt>Group price{simulatedSupplier ? " (simulated supplier)" : ""}</dt>
            <dd>{groupPrice !== null ? formatUsdc(groupPrice) : <Pending loading={loading} />}</dd>
          </div>
          <div>
            <dt>All-in with fees</dt>
            <dd>{econ ? formatUsdc(econ.coalitionCostUsdc) : <Pending loading={loading} />}</dd>
          </div>
          <div className="l-preview__saved">
            <dt>Saved together</dt>
            <dd>{econ ? formatUsdc(econ.netSavingsUsdc) : <Pending loading={loading} />}</dd>
          </div>
        </dl>
        {savedPct !== null ? <p className="l-preview__pct">{savedPct}% less than buying alone</p> : null}
      </div>
    </figure>
  );
}

/** While the run loads, a quiet bar instead of a dash; a dash only when it failed. */
function Pending({ loading }: { loading: boolean }) {
  return loading ? <span className="l-skel-bar" aria-label="Loading" /> : <>—</>;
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
  from: NodeId;
  to: NodeId;
  /** Bend point; omitted means a straight line. */
  c?: [number, number];
  /** Links sharing a group share one resting line. */
  g: string;
  label: string;
  on: StageKey[];
}

const GAP: Partial<Record<NodeId, number>> = { escrow: 56 };
const gap = (id: NodeId) => GAP[id] ?? 46;

/** A path from one agent's edge to the other's, so the arrowhead is never hidden under a face. */
function linkPath(l: Link): { d: string; mid: [number, number] } {
  const [ax, ay] = POS[l.from];
  const [bx, by] = POS[l.to];
  const [cx, cy] = l.c ?? [(ax + bx) / 2, (ay + by) / 2];
  const pull = (x: number, y: number, tx: number, ty: number, r: number): [number, number] => {
    const len = Math.hypot(tx - x, ty - y) || 1;
    return [x + ((tx - x) * r) / len, y + ((ty - y) * r) / len];
  };
  const [sx, sy] = pull(ax, ay, cx, cy, gap(l.from));
  const [ex, ey] = pull(bx, by, cx, cy, gap(l.to));
  const f = (n: number) => n.toFixed(1);
  return {
    d: l.c ? `M${f(sx)},${f(sy)} Q${cx},${cy} ${f(ex)},${f(ey)}` : `M${f(sx)},${f(sy)} L${f(ex)},${f(ey)}`,
    mid: [0.25 * sx + 0.5 * cx + 0.25 * ex, 0.25 * sy + 0.5 * cy + 0.25 * ey],
  };
}

const LINKS: Link[] = [
  ...[0, 1, 2].flatMap((i): Link[] => {
    const b = `b${i}` as NodeId;
    const c: [number, number] = [200, POS[b][1]];
    return [
      { from: b, to: "escrow", c, g: `b${i}`, label: "1 lot", on: ["match"] },
      { from: "escrow", to: b, c, g: `b${i}`, label: "quote", on: ["quote"] },
      { from: b, to: "escrow", c, g: `b${i}`, label: "HBAR", on: ["fund"] },
      { from: b, to: "escrow", c, g: `b${i}`, label: "receipt", on: ["settle"] },
    ];
  }),
  { from: "escrow", to: "supplier", g: "sup", label: "3 lots", on: ["match"] },
  { from: "supplier", to: "escrow", g: "sup", label: "group quote", on: ["quote"] },
  { from: "supplier", to: "escrow", g: "sup", label: "data hash", on: ["deliver"] },
  { from: "uw", to: "escrow", g: "uw", label: "bond", on: ["fund"] },
  { from: "escrow", to: "uw", g: "uw", label: "bond back", on: ["settle"] },
  { from: "escrow", to: "treasury", g: "tr", label: "HBAR", on: ["deliver"] },
  { from: "treasury", to: "supplier", c: [530, 300], g: "ts", label: "USDC", on: ["deliver"] },
];

const ACTIVE_NODES: Record<StageKey, NodeId[]> = {
  match: ["b0", "b1", "b2", "escrow", "supplier"],
  quote: ["b0", "b1", "b2", "escrow", "supplier"],
  fund: ["b0", "b1", "b2", "escrow", "uw"],
  deliver: ["escrow", "treasury", "supplier"],
  settle: ["b0", "b1", "b2", "escrow", "uw"],
};

const FLOW_TEXT: Record<StageKey, string> = {
  match: "buyer requests are pooled into one order",
  quote: "the supplier's group quote comes back to the buyers",
  fund: "buyers deposit into PactEscrow and the underwriter posts collateral",
  deliver: "the treasury takes the pooled HBAR, swaps it for USDC on SaucerSwap and pays the supplier, who commits the delivery hash",
  settle: "each buyer checks the data and confirms receipt, and PactEscrow returns the underwriter's collateral",
};

interface Agent {
  id: NodeId;
  name: string;
  role: string;
  shape: Shape;
  tone: string;
}

function AgentStage({ stage, run, stages, go }: { stage: Stage; run: CoalitionProjection; stages: Stage[]; go: (i: number) => void }) {
  const ordered = buyerOrder(run.events.map((e) => e.message).filter((m) => m.type === "INTENT")).slice(0, 3);
  const names = ordered.map((m) => nice(m.actor));
  const firstBuyer = ordered[0]?.actor;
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
  const label = `Step ${stage.title}: ${FLOW_TEXT[stage.key]}. Buyers: ${[0, 1, 2].map(buyer).join(", ")}.`;

  return (
    <div className={`l-arena__stage${stage.tone === "breach" ? " is-breach" : ""}`}>
      <svg className="l-links" viewBox="0 0 640 360" role="img" aria-label={label}>
        <defs>
          <marker id="l-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M1,1 L8,5 L1,9" className="l-arrow" />
          </marker>
        </defs>
        {[...new Map(LINKS.map((l) => [l.g, l])).values()].map((l) => (
          <path key={l.g} d={linkPath(l).d} className="l-link-rest" />
        ))}
        <g key={stage.key}>
          {live.map((l) => {
            const { d, mid } = linkPath(l);
            const w = l.label.length * 6.6 + 16;
            return (
              <g key={l.from + l.to + l.label} className="l-flowlink">
                <path d={d} className="l-link-line" markerEnd="url(#l-arrow)" />
                <g transform={`translate(${mid[0].toFixed(1)},${mid[1].toFixed(1)})`} className="l-tag">
                  <rect x={-w / 2} y={-10} width={w} height={20} rx={10} />
                  <text textAnchor="middle" y={4}>
                    {l.label}
                  </text>
                </g>
              </g>
            );
          })}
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
              {a.id === "b0" && isWallet(firstBuyer ?? "") ? "User wallet" : a.name.replace(/^Wallet /, "")}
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
