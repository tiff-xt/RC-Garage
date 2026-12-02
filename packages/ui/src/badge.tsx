import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "success" | "warning" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "border border-border-strong text-fg",
  success: "bg-success text-on-success",
  warning: "bg-warning text-on-warning",
  info: "border border-secondary text-secondary",
};

export interface BadgeProps extends ComponentPropsWithRef<"span"> {
  tone?: BadgeTone;
}

/**
 * Small status label. The text must carry the meaning on its own, because
 * colour alone is not accessible.
 */
export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2.5 py-1 text-[0.8125rem] leading-none font-semibold",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
