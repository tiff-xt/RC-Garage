import type { StockModel } from "@rc-fleets/core";
import { Card, SectionHeading } from "@rc-fleets/ui";
import {
  IconBook2,
  IconExternalLink,
  IconListDetails,
  IconSchema,
} from "@tabler/icons-react";

const links = [
  { key: "manual", label: "Manual", Icon: IconBook2 },
  { key: "explodedView", label: "Exploded views", Icon: IconSchema },
  { key: "partsList", label: "Parts list", Icon: IconListDetails },
] as const;

/**
 * The maker's documents for a known model, and the facts read from its
 * manual. Shown only when there is something to show. Every link opens
 * the maker's own copy.
 */
export function RigManuals({ model }: { model: StockModel }) {
  const docs = links.filter(({ key }) => model.docs?.[key]);
  const facts = model.facts ?? [];
  if (docs.length === 0 && facts.length === 0) return null;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <SectionHeading>Manuals</SectionHeading>
        <p className="text-sm text-fg-muted">
          From {model.make} for the {model.model}, {model.version}. Check yours
          if it has been changed.
        </p>
      </div>
      {docs.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {docs.map(({ key, label, Icon }) => (
            <li key={key}>
              <a
                href={model.docs?.[key]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-2 rounded-full bg-surface-raised px-3.5 text-sm font-semibold hover:bg-surface-raised/70"
              >
                <Icon aria-hidden className="size-4" />
                {label}
                <IconExternalLink
                  aria-hidden
                  className="size-3.5 text-fg-muted"
                />
                <span className="sr-only">
                  (opens {model.make}&rsquo;s site)
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {facts.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-border pt-3 text-sm">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-fg-muted">{fact.label}</dt>
              <dd className="font-semibold">
                {fact.value}
                {fact.page ? (
                  <span className="font-normal text-fg-muted">
                    {" "}
                    (page {fact.page})
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </Card>
  );
}
