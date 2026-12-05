import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";

/** Supplied header artwork (PACT-Design-Assets-HD), kept near its source-limited display width. */
const ART = {
  market: { src: "/pact/landscapes/market-ridge.webp", w: 1244, h: 196, max: "max-w-[400px]" },
  agents: { src: "/pact/landscapes/agents-meadow.webp", w: 1152, h: 312, max: "max-w-[360px]" },
  execution: { src: "/pact/landscapes/execution-meadow.webp", w: 648, h: 236, max: "max-w-[210px]" },
} as const;
export type HeaderArt = keyof typeof ART;

export function PageHeader({
  title,
  description,
  back,
  aside,
  art,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  aside?: ReactNode;
  art?: HeaderArt;
}) {
  const a = art ? ART[art] : null;
  return (
    <header className="relative isolate -mx-5 -mt-6 mb-6 overflow-hidden px-5 pt-6 pb-2 sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-8">
      {a ? (
        <Image
          src={a.src}
          width={a.w}
          height={a.h}
          sizes="400px"
          alt=""
          priority
          className={cn("pointer-events-none absolute top-0 right-0 -z-10 hidden h-auto w-[40%] md:block", a.max)}
        />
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
