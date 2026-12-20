import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[transform,background-color,color,box-shadow,border-color] duration-200 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground shadow-[0_8px_24px_-8px_var(--accent-glow)] hover:bg-accent-hover hover:shadow-[0_12px_32px_-8px_var(--accent-glow)]",
        secondary:
          "glass-1 text-foreground hover:border-[var(--glass-border-strong)] hover:bg-[var(--glass-2-bg)]",
        outline:
          "border border-[var(--border-strong)] bg-transparent text-foreground hover:bg-[var(--accent-soft)] hover:border-accent",
        ghost:
          "bg-transparent text-foreground-secondary hover:bg-[var(--accent-soft)] hover:text-foreground",
        soft: "bg-[var(--accent-soft)] text-accent hover:bg-[color-mix(in_oklab,var(--accent-soft),var(--accent)_8%)]",
        danger: "bg-severe text-white hover:opacity-90",
      },
      size: {
        sm: "h-8 px-3.5 text-xs",
        md: "h-10 px-5",
        lg: "h-12 px-7 text-base",
        icon: "size-10 rounded-full",
        "icon-sm": "size-8 rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
