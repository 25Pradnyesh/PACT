import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[14px] leading-tight font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-ink bg-ink text-paper",
        secondary: "border-engrave/60 bg-paper text-ink",
        outline: "border-engrave bg-transparent text-ink",
        success: "border-note bg-note/10 text-note",
        warning: "border-engrave border-dashed bg-transparent text-ink-muted",
        danger: "border-seal bg-seal/10 text-seal",
        info: "border-ink/50 bg-paper text-ink",
        real: "border-ink bg-transparent text-ink",
        simulated: "border-dashed border-engrave bg-transparent text-ink-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
