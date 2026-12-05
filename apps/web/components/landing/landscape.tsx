import { useId } from "react";

/**
 * Riso-style landscape drawn in SVG: three green hills (the three buyers) under one sunlit peak
 * (the purchase they make together). Grain comes from feTurbulence, so it ships no image file.
 * Colours are the landing tokens from app/landing.css.
 */
export function Landscape({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const f = (name: string) => `${name}-${id}`;

  return (
    <svg
      className={className}
      viewBox="0 0 1440 640"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={f("peak")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--snow)" }} />
          <stop offset="0.22" style={{ stopColor: "var(--snow)" }} />
          <stop offset="0.34" style={{ stopColor: "var(--peak-light)" }} />
          <stop offset="0.62" style={{ stopColor: "var(--peak)" }} />
          <stop offset="1" style={{ stopColor: "var(--peak-shade)" }} />
        </linearGradient>
        <linearGradient id={f("hill-a")} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" style={{ stopColor: "var(--hill-light)" }} />
          <stop offset="0.45" style={{ stopColor: "var(--hill)" }} />
          <stop offset="1" style={{ stopColor: "var(--hill-deep)" }} />
        </linearGradient>
        <linearGradient id={f("hill-b")} x1="0.2" y1="0" x2="0.5" y2="1">
          <stop offset="0" style={{ stopColor: "var(--hill)" }} />
          <stop offset="1" style={{ stopColor: "var(--hill-deep)" }} />
        </linearGradient>
        <linearGradient id={f("hill-c")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--hill-light)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--hill)" }} />
          <stop offset="1" style={{ stopColor: "var(--hill-deep)" }} />
        </linearGradient>

        {/* Stipple: rough the edges, then scatter dark and light grain inside each shape */}
        <filter id={f("stipple")} x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="9" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.36" result="dark" />
          <feComposite in="dark" in2="rough" operator="in" result="darkIn" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2 -1.12" result="light" />
          <feComposite in="light" in2="rough" operator="in" result="lightIn" />
          <feMerge>
            <feMergeNode in="rough" />
            <feMergeNode in="darkIn" />
            <feMergeNode in="lightIn" />
          </feMerge>
        </filter>
      </defs>

      <g filter={`url(#${f("stipple")})`}>
        {/* The peak, lit from the left; sits lower so it clears the hero action */}
        <g transform="translate(0 70)">
        <path
          d="M430 640 L640 360 Q700 280 740 250 L770 214 Q790 196 812 220 L880 280 Q930 262 970 300 L1090 400 Q1200 430 1300 470 L1440 520 L1440 640 Z"
          fill={`url(#${f("peak")})`}
        />
        {/* Shadow faces on the right of each ridge */}
        <path
          d="M790 206 Q805 230 800 300 Q790 380 840 450 L980 560 L1440 600 L1440 520 L1300 470 Q1200 430 1090 400 L970 300 Q930 262 880 280 Z"
          style={{ fill: "var(--peak-shade)" }}
          opacity="0.55"
        />
        </g>
        {/* Far right hill */}
        <path d="M820 640 C960 520 1180 470 1440 480 L1440 640 Z" fill={`url(#${f("hill-b")})`} />
        {/* Big left hill */}
        <path d="M0 330 C240 280 470 330 680 430 C860 515 1020 590 1180 640 L0 640 Z" fill={`url(#${f("hill-a")})`} />
        {/* Small front hill */}
        <path d="M560 640 C700 570 860 545 1040 575 C1110 588 1170 610 1220 640 Z" fill={`url(#${f("hill-c")})`} />
      </g>
    </svg>
  );
}

/** Full-bleed grain over the sky so it reads as printed, not a flat fill. */
export function SkyGrain({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={className} aria-hidden="true" focusable="false">
      <filter id={`sky-${id}`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="2" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.6 -1.3" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#sky-${id})`} />
    </svg>
  );
}
