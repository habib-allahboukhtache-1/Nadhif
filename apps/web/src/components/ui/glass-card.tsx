import * as React from "react";
import { cn } from "@/lib/utils";

export type GlassElevation = 1 | 2 | 3;

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: GlassElevation;
  grain?: boolean;
  as?: "div" | "section" | "article" | "aside";
}

const elevationClass: Record<GlassElevation, string> = {
  1: "glass-1",
  2: "glass-2",
  3: "glass-3",
};

export function GlassCard({
  className,
  elevation = 1,
  grain = true,
  as: Comp = "div",
  ...props
}: GlassCardProps) {
  return (
    <Comp
      className={cn(
        elevationClass[elevation],
        grain && "glass-grain",
        "rounded-xl",
        className,
      )}
      {...props}
    />
  );
}
