import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export interface LogoMarkProps extends Omit<
  ComponentPropsWithRef<"svg">,
  "children"
> {
  /** Accessible name. Leave out when the mark sits next to the wordmark. */
  title?: string;
}

/**
 * The Launch mark: a slanted red tile with a garage roof, speed lines and a
 * wheel whose hub is a three-blade prop, so it reads as a wheel, a boat or
 * drone prop, or a rotor. The one mark everywhere, including the site icons
 * in `apps/web/public/icons` and `app/icon.svg`.
 */
export function LogoMark({ title, className, ...props }: LogoMarkProps) {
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
          <polyline points="12,30 32,14 52,30" strokeWidth="6" />
          <circle cx="38" cy="43" r="10.3" strokeWidth="4.2" />
          <path d="M12 40h10M9 47h13" strokeWidth="4" />
        </g>
        <g className="fill-ink">
          {[0, 120, 240].map((angle) => (
            <path
              key={angle}
              transform={`translate(38 43) rotate(${String(angle)})`}
              d="M0 0C-3.41-3.78-2.48-7.98 0.8-8.4C4.03-7.14 3.72-2.94 0 0Z"
            />
          ))}
          <circle cx="38" cy="43" r="2.1" />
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
