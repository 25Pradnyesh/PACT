import Image from "next/image";

/** Supplied hero artwork (PACT-Design-Assets-HD, 3072×916). Decorative, so empty alt. */
export function HeroLandscape({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/pact/landscapes/hero-mountain.webp"
      width={3072}
      height={916}
      sizes="100vw"
      alt=""
      priority={priority}
      quality={90}
      className={className}
    />
  );
}
