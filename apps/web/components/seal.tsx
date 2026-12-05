"use client";

import { useId } from "react";
import { CoalitionState } from "@pact/core";
import { cn } from "@/lib/utils";

export interface CoalitionSealProps {
  state: CoalitionState;
  className?: string;
}

type SealKind = "pending" | "sealed" | "broken" | "void";

function resolveSeal(state: CoalitionState): {
  kind: SealKind;
  label: string;
  caption: string;
} {
  switch (state) {
    case CoalitionState.Settled:
      return { kind: "sealed", label: "Sealed", caption: "Settled on Hedera" };
    case CoalitionState.Breached:
      return { kind: "broken", label: "Broken", caption: "Collateral slashed" };
    case CoalitionState.Expired:
      return { kind: "void", label: "Void", caption: "Deposits refunded" };
    case CoalitionState.Proposed:
      return { kind: "pending", label: "Pending", caption: "Proposed" };
    case CoalitionState.Ready:
      return { kind: "pending", label: "Pending", caption: "Ready to execute" };
    case CoalitionState.Executing:
      return { kind: "pending", label: "Pending", caption: "Executing swap" };
    case CoalitionState.Delivered:
      return { kind: "pending", label: "Pending", caption: "Delivered" };
    case CoalitionState.None:
      return { kind: "pending", label: "Pending", caption: "Draft" };
  }
}

/** Deterministic 20-lobe rosette path centered at (70, 70). */
function buildRosettePath(): string {
  const lobes = 20;
  const cx = 70;
  const cy = 70;
  const outerR = 62;
  const innerR = 56;
  const pts: string[] = [];

  for (let i = 0; i < lobes; i++) {
    const a1 = (i / lobes) * Math.PI * 2;
    const aMid = ((i + 0.5) / lobes) * Math.PI * 2;
    const a2 = ((i + 1) / lobes) * Math.PI * 2;

    const x1 = (cx + innerR * Math.cos(a1)).toFixed(2);
    const y1 = (cy + innerR * Math.sin(a1)).toFixed(2);
    const xCtrl = (cx + outerR * Math.cos(aMid)).toFixed(2);
    const yCtrl = (cy + outerR * Math.sin(aMid)).toFixed(2);
    const x2 = (cx + innerR * Math.cos(a2)).toFixed(2);
    const y2 = (cy + innerR * Math.sin(a2)).toFixed(2);

    if (i === 0) {
      pts.push(`M ${x1} ${y1}`);
    }
    pts.push(`Q ${xCtrl} ${yCtrl}, ${x2} ${y2}`);
  }
  pts.push("Z");
  return pts.join(" ");
}

const ROSETTE_PATH = buildRosettePath();

export function CoalitionSeal({ state, className }: CoalitionSealProps) {
  const uid = useId().replace(/:/g, "");
  const ringPathId = `seal-ring-${uid}`;
  const { kind, label, caption } = resolveSeal(state);

  const isSealed = kind === "sealed";
  const isBroken = kind === "broken";
  const isVoid = kind === "void";

  return (
    <figure
      key={kind}
      className={cn(
        "animate-seal-stamp flex shrink-0 flex-col items-center gap-2 text-center",
        className,
      )}
    >
      <svg
        viewBox="0 0 140 140"
        className="size-32 sm:size-36"
        role="img"
        aria-label={`Coalition seal: ${label} (${caption})`}
      >
        <defs>
          {/* Circular baseline path for ring text */}
          <path
            id={ringPathId}
            d="M 70, 70 m -43, 0 a 43,43 0 1,1 86,0 a 43,43 0 1,1 -86,0"
          />
        </defs>

        {/* Outer scalloped rosette */}
        <path
          d={ROSETTE_PATH}
          fill={isSealed ? "var(--brass)" : "none"}
          fillOpacity={isSealed ? 0.2 : 0}
          stroke={
            isSealed
              ? "var(--brass)"
              : isBroken
                ? "var(--seal)"
                : "var(--engrave)"
          }
          strokeWidth={1.5}
          strokeDasharray={kind === "pending" ? "3 2" : undefined}
        />

        {/* Inner seal medallion */}
        <circle
          cx="70"
          cy="70"
          r="50"
          fill={isSealed ? "var(--brass)" : "none"}
          stroke={
            isSealed
              ? "var(--brass)"
              : isBroken
                ? "var(--seal)"
                : "var(--engrave)"
          }
          strokeWidth={1.5}
        />

        {/* Inner hairline ring */}
        <circle
          cx="70"
          cy="70"
          r="33"
          fill="none"
          stroke={
            isSealed
              ? "var(--ink-deep)"
              : isBroken
                ? "var(--seal)"
                : "var(--engrave)"
          }
          strokeOpacity={isSealed ? 0.45 : 0.75}
          strokeWidth={1}
        />

        {/* Ring text */}
        <text
          fill={
            isSealed
              ? "var(--ink-deep)"
              : isBroken
                ? "var(--seal)"
                : "var(--ink-muted)"
          }
          fontSize="7.4"
          fontWeight="600"
          letterSpacing="0.8"
          className="font-sans"
        >
          <textPath href={`#${ringPathId}`} startOffset="2%">
            Pact notarised escrow — Hedera testnet —
          </textPath>
        </text>

        {/* Center seal word */}
        <text
          x="70"
          y="74"
          textAnchor="middle"
          fill={
            isSealed
              ? "var(--ink-deep)"
              : isBroken
                ? "var(--seal)"
                : isVoid
                  ? "var(--ink-muted)"
                  : "var(--ink)"
          }
          fontSize="16"
          fontWeight="600"
          className="font-serif"
        >
          {label}
        </text>

        {/* Broken state: jagged crack line through the seal */}
        {isBroken && (
          <path
            d="M 28 32 L 56 54 L 49 71 L 78 88 L 71 103 L 108 116"
            fill="none"
            stroke="var(--seal)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Void state: diagonal strike across the seal */}
        {isVoid && (
          <line
            x1="24"
            y1="116"
            x2="116"
            y2="24"
            stroke="var(--engrave)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )}
      </svg>

      <figcaption className="flex flex-col items-center gap-0.5">
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] font-medium",
            isSealed && "border-engrave text-ink",
            isBroken && "border-seal text-seal",
            isVoid && "border-dashed border-engrave text-ink-muted",
            kind === "pending" && "border-engrave text-ink-muted",
          )}
        >
          {label}: {caption}
        </span>
      </figcaption>
    </figure>
  );
}
