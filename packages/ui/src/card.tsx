import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export function Card({ className, ...props }: ComponentPropsWithRef<"div">) {
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface p-4 text-fg shadow-card sm:p-5",
        className,
      )}
      {...props}
    />
  );
}

export interface HeadingProps extends ComponentPropsWithRef<"h2"> {
  /** Heading level, so cards can sit correctly in any page outline. */
  as?: "h1" | "h2" | "h3" | "h4";
}

/** Page and rig titles: condensed bold italic, uppercase. */
export function DisplayHeading({
  as: Tag = "h1",
  className,
  ...props
}: HeadingProps) {
  return (
    <Tag
      className={cn(
        "font-display text-3xl leading-none font-bold tracking-wide uppercase italic sm:text-4xl",
        className,
      )}
      {...props}
    />
  );
}

/** Section headings: condensed semibold, upright. */
export function SectionHeading({
  as: Tag = "h2",
  className,
  ...props
}: HeadingProps) {
  return (
    <Tag
      className={cn(
        "font-display text-xl leading-tight font-semibold tracking-wide uppercase",
        className,
      )}
      {...props}
    />
  );
}
