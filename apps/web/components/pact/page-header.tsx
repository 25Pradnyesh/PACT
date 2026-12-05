import Link from "next/link";
import { useId, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

/** Grainy green hill for the top-right of each app page; `flowers` adds orange poppies. */
export function HeaderHills({ flowers = false, className }: { flowers?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const poppies = [
    [310, 120], [345, 132], [380, 118], [420, 136], [455, 124], [500, 140], [530, 126], [565, 138], [600, 122],
    [335, 150], [395, 152], [470, 154], [545, 156], [585, 150], [290, 146], [440, 112], [515, 112],
  ];
  return (
    <svg className={className} viewBox="0 0 640 170" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`h1-${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#8DBA4E" />
          <stop offset="0.5" stopColor="#4E8A34" />
          <stop offset="1" stopColor="#2E6327" />
        </linearGradient>
        <linearGradient id={`h2-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6FA343" />
          <stop offset="1" stopColor="#2F5F25" />
        </linearGradient>
        <filter id={`g-${id}`} x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="4" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.3" result="dark" />
          <feComposite in="dark" in2="rough" operator="in" result="darkIn" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2 -1.15" result="light" />
          <feComposite in="light" in2="rough" operator="in" result="lightIn" />
          <feMerge>
            <feMergeNode in="rough" />
            <feMergeNode in="darkIn" />
            <feMergeNode in="lightIn" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#g-${id})`}>
        <path d="M120 170 C220 120 300 60 400 40 C470 28 540 50 640 30 L640 170 Z" fill={`url(#h1-${id})`} />
        <path d="M0 170 C120 150 220 128 330 132 C440 136 540 112 640 96 L640 170 Z" fill={`url(#h2-${id})`} />
        {flowers
          ? poppies.map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <circle r={5 + (i % 3)} fill="#E8622C" />
                <circle r={2} fill="#F6A04D" />
              </g>
            ))
          : null}
      </g>
    </svg>
  );
}

export function PageHeader({
  title,
  description,
  back,
  aside,
  flowers,
  hills = true,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  aside?: ReactNode;
  flowers?: boolean;
  hills?: boolean;
}) {
  return (
    <header className="relative isolate -mx-5 -mt-6 mb-6 overflow-hidden px-5 pt-6 pb-2 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-8">
      {hills ? (
        <HeaderHills flowers={flowers} className="pointer-events-none absolute top-0 right-0 -z-10 hidden h-[150px] w-[58%] max-w-[620px] md:block" />
      ) : null}
      {back ? (
        <Link
          href={back.href}
          className="mb-1 inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {back.label}
        </Link>
      ) : null}
      <h1 className="font-heading text-[34px] leading-tight text-ink sm:text-[40px]">{title}</h1>
      {description ? <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] text-ink-muted md:max-w-[46%]">{description}</div> : null}
      {aside ? <div className="mt-3">{aside}</div> : null}
    </header>
  );
}
