import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface GuillocheBorderProps {
  children: ReactNode;
  className?: string;
}

/**
 * Security-print guilloche border drawn with inline SVG interlaced sine and
 * rosette curves in `engrave` at 1px and low opacity.
 */
export function GuillocheBorder({ children, className }: GuillocheBorderProps) {
  const uid = useId().replace(/:/g, "");
  const hPatternId = `guilloche-h-${uid}`;
  const vPatternId = `guilloche-v-${uid}`;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[6px] border border-engrave bg-surface p-1.5",
        className,
      )}
    >
      {/* Top & bottom horizontal guilloche bands */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-3.5 w-full text-engrave opacity-35"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={hPatternId}
            width="36"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 0 7 Q 9 1, 18 7 T 36 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M 0 7 Q 9 13, 18 7 T 36 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M -9 7 Q 0 1, 9 7 T 27 7 T 45 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
          </pattern>
        </defs>
        <rect width="100%" height="14" fill={`url(#${hPatternId})`} />
      </svg>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3.5 w-full text-engrave opacity-35"
        preserveAspectRatio="none"
      >
        <rect width="100%" height="14" fill={`url(#${hPatternId})`} />
      </svg>

      {/* Left & right vertical guilloche bands */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 h-full w-3.5 text-engrave opacity-35"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern
            id={vPatternId}
            width="14"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 7 0 Q 1 9, 7 18 T 7 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M 7 0 Q 13 9, 7 18 T 7 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <path
              d="M 7 -9 Q 1 0, 7 9 T 7 27 T 7 45"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
          </pattern>
        </defs>
        <rect width="14" height="100%" fill={`url(#${vPatternId})`} />
      </svg>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-3.5 text-engrave opacity-35"
        preserveAspectRatio="none"
      >
        <rect width="14" height="100%" fill={`url(#${vPatternId})`} />
      </svg>

      {/* Inner security-print frame */}
      <div className="relative rounded-[4px] border border-engrave/60 bg-surface px-4 py-5 sm:px-7 sm:py-6">
        {children}
      </div>
    </div>
  );
}
