import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "./cn";

export type NoticeTone = "info" | "warning" | "danger" | "success";

const tones: Record<NoticeTone, string> = {
  info: "border-secondary/45",
  warning: "border-warning/60",
  danger: "border-danger-text/50",
  success: "border-success/60",
};

export interface NoticeProps extends ComponentPropsWithRef<"div"> {
  tone?: NoticeTone;
  /** Icon shown before the text. It should be hidden from screen readers. */
  icon?: ReactNode;
}

/**
 * Bordered callout for guidance and status. The wording must carry the
 * meaning; the border colour only reinforces it.
 */
export function Notice({
  tone = "info",
  icon,
  className,
  children,
  ...props
}: NoticeProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-card border bg-surface p-4 text-[0.9375rem] text-fg",
        tones[tone],
        className,
      )}
      {...props}
    >
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <div className="flex min-w-0 flex-col gap-1">{children}</div>
    </div>
  );
}
