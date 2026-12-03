import type { ComponentPropsWithRef } from "react";
import { cn } from "./cn";

export type ButtonVariant =
  "primary" | "confirm" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-semibold " +
  "transition-[background-color,border-color,color,transform] duration-150 " +
  "active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 " +
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  // Red starts something: the one main call to action on a view.
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  // Steel confirms something: save and submit buttons inside forms and
  // dialogs, where red would read as a warning.
  confirm: "bg-secondary text-on-secondary hover:brightness-110",
  secondary: "bg-surface-raised text-fg hover:bg-border-strong/25",
  ghost: "text-fg hover:bg-surface-raised",
  // Destructive actions are outlined so they never look like the primary one.
  danger:
    "border border-current bg-transparent text-danger-text hover:bg-danger-text/10",
};

// md and lg meet the 44px touch target. sm is 32px, for rows in dense lists
// and tables where many actions sit close together: still well over the
// 24px minimum that WCAG 2.2 asks for.
const sizes: Record<ButtonSize, string> = {
  sm: "min-h-8 px-2.5 text-sm",
  md: "min-h-11 px-4 text-[0.9375rem]",
  lg: "min-h-12 px-6 text-base",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/**
 * Button classes on their own, for elements that should look like a button
 * but are not one, such as a Next.js `<Link>`.
 */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleOptions = {}): string {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps
  extends
    ComponentPropsWithRef<"button">,
    Omit<ButtonStyleOptions, "className"> {}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}
