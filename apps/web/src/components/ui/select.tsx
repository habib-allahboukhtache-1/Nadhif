import { ChevronDown } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  containerClassName?: string;
}

/** Native select for maximum accessibility and zero JS. Styled with the glass tokens. */
export function Select({ className, containerClassName, children, ...props }: SelectProps) {
  return (
    <div className={cn("relative", containerClassName)}>
      <select
        className={cn(
          "h-10 w-full appearance-none rounded-full border border-[var(--border-subtle)] bg-[var(--glass-1-bg)] ps-4 pe-9 text-sm text-foreground transition-colors duration-200 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 [&>option]:bg-[var(--glass-3-solid)] [&>option]:text-foreground",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted"
      />
    </div>
  );
}
