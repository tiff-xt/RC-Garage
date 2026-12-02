import { brand } from "@rc-garage/core";
import { DisplayHeading, Notice } from "@rc-garage/ui";
import { IconAlertTriangle } from "@tabler/icons-react";
import type { ReactNode } from "react";

const isUnfilled = (value: string) => value.startsWith("[");

/** True while any legal detail in the brand config is still a placeholder. */
export const legalIsDraft = Object.values(brand.legal).some(isUnfilled);

/**
 * A detail from the brand config. Unfilled placeholders are highlighted so
 * they cannot be missed before the page goes live.
 */
export function Fill({ value }: { value: string }) {
  if (!isUnfilled(value)) return <>{value}</>;
  return (
    <mark className="rounded bg-warning px-1 font-semibold text-on-warning">
      {value}
    </mark>
  );
}

export interface LegalDocumentProps {
  title: string;
  children: ReactNode;
}

/** Shared frame and reading styles for the privacy policy and the terms. */
export function LegalDocument({ title, children }: LegalDocumentProps) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3">
        <DisplayHeading>{title}</DisplayHeading>
        <p className="text-fg-muted">
          Effective <Fill value={brand.legal.effectiveDate} />
        </p>
      </div>
      {legalIsDraft ? (
        <Notice
          tone="warning"
          icon={<IconAlertTriangle aria-hidden className="size-5" />}
        >
          <p className="font-semibold">Draft, not yet in effect.</p>
          <p>
            Highlighted details are still to be filled in, and the text has not
            been reviewed by a lawyer.
          </p>
        </Notice>
      ) : null}
      <div className="flex flex-col gap-4 leading-relaxed [&_a]:font-semibold [&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:leading-tight [&_h2]:font-semibold [&_h2]:tracking-wide [&_h2]:uppercase [&_h3]:mt-2 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2">
        {children}
      </div>
    </div>
  );
}
