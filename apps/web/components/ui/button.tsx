import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[6px] border border-transparent bg-clip-padding text-[14px] font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-seal [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-ink text-paper hover:bg-ink/90",
        outline:
          "border-engrave bg-surface text-ink hover:bg-paper aria-expanded:bg-paper",
        secondary:
          "border-engrave/60 bg-paper text-ink hover:bg-secondary",
        ghost:
          "text-ink-muted hover:bg-paper hover:text-ink aria-expanded:bg-paper aria-expanded:text-ink",
        destructive:
          "border-seal bg-seal/10 text-seal hover:bg-seal/20",
        link: "text-ink underline underline-offset-4 decoration-engrave hover:decoration-ink",
      },
      size: {
        default: "h-9 gap-1.5 px-3",
        xs: "h-7 gap-1 rounded-[4px] px-2.5 text-[14px]",
        sm: "h-8 gap-1.5 px-2.5 text-[14px]",
        lg: "h-10 gap-2 px-4 text-[16px]",
        icon: "size-9",
        "icon-xs": "size-7 rounded-[4px]",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
