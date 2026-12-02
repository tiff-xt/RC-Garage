import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export interface LogoMarkProps extends Omit<
  ComponentPropsWithRef<"svg">,
  "children"
> {
  /**
   * "full" has speed lines and is for 40px and up. "simple" drops them and
   * is for small sizes such as a favicon.
   */
  variant?: "full" | "simple";
  /** Accessible name. Leave out when the mark sits next to the wordmark. */
  title?: string;
}

/** The Launch mark: a slanted red tile with a garage roof over a wheel. */
export function LogoMark({
  variant = "full",
  title,
  className,
  ...props
}: LogoMarkProps) {
  const simple = variant === "simple";
  const stroke = simple ? 7 : 6;
  return (
    <svg
      viewBox="-1 0 80 64"
      className={cn("h-8 w-10 shrink-0", className)}
      {...(title
        ? { role: "img", "aria-label": title }
        : { "aria-hidden": true })}
      {...props}
    >
      <g transform="translate(14 0) skewX(-12)">
        <rect width="64" height="64" rx="14" className="fill-brand" />
        <g
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-ink"
        >
          <polyline points="12,30 32,14 52,30" strokeWidth={stroke} />
          <circle cx={simple ? 32 : 38} cy="43" r="9" strokeWidth={stroke} />
          {simple ? null : <path d="M12 40h10M9 47h13" strokeWidth="4" />}
        </g>
      </g>
    </svg>
  );
}

export interface LogoProps extends ComponentPropsWithRef<"span"> {
  /** Product name, passed in so the logo follows the brand config. */
  name: string;
  /** Shows only the mark on small screens, with the name kept for screen readers. */
  markOnlyOnMobile?: boolean;
}

/**
 * Mark plus wordmark. The first word of the name is set in red; in small
 * sizes it uses the text-safe red so it stays readable in both themes.
 */
export function Logo({
  name,
  markOnlyOnMobile = false,
  className,
  ...props
}: LogoProps) {
  const [first, ...rest] = name.split(" ");
  return (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
      {...props}
    >
      <LogoMark />
      <span
        className={cn(
          "font-display text-2xl leading-none font-bold tracking-wide uppercase italic",
          markOnlyOnMobile && "max-sm:sr-only",
        )}
      >
        <span className="text-brand-text">{first}</span>
        {rest.length > 0 ? ` ${rest.join(" ")}` : null}
      </span>
    </span>
  );
}
