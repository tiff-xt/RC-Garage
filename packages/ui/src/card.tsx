import type { ComponentPropsWithRef, ReactNode } from "react";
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

export interface PageHeaderProps {
  title: string;
  /** A short line under the title, such as a count. */
  subtitle?: ReactNode;
  /** Buttons or tabs, kept to the right of the title. */
  children?: ReactNode;
}

/**
 * The top of every app page: the title in the same place and at the same
 * size, with anything else beside or below it. The title sits in a row of
 * fixed height, so taller controls next to it cannot push it down.
 */
export function PageHeader({ title, subtitle, children }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex h-11 items-center">
          <DisplayHeading>{title}</DisplayHeading>
        </div>
        {subtitle ? <p className="text-fg-muted">{subtitle}</p> : null}
      </div>
      {children ? (
        <div className="flex min-h-11 flex-wrap items-center gap-2">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/**
 * A grey block standing in for content that is on its way. It pulses gently
 * and is hidden from screen readers: pair it with a `role="status"` line
 * that says what is loading.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block animate-pulse rounded-control bg-surface-raised motion-reduce:animate-none",
        className,
      )}
    />
  );
}
