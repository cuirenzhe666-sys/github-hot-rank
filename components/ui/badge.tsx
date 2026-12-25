import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#2ea043]/20 text-[#3fb950]",
        secondary: "border-[#30363d] bg-[#21262d] text-[#c9d1d9]",
        outline: "border-[#30363d] text-[#8b949e]",
        topic:
          "border-[#388bfd]/30 bg-[#388bfd]/10 text-[#58a6ff] hover:bg-[#388bfd]/20",
        heat: "border-[#f0883e]/40 bg-gradient-to-r from-[#ff7b72]/15 to-[#f0883e]/15 text-[#ffa657]",
        warning: "border-[#d29922]/40 bg-[#d29922]/15 text-[#e3b341]",
        destructive: "border-[#f85149]/40 bg-[#f85149]/15 text-[#ff7b72]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
