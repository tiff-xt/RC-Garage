import { sourceSite, type WebSource } from "@rc-fleets/core";
import { IconExternalLink, IconWorld } from "@tabler/icons-react";

/**
 * The web pages a reply was built from, listed under it so the person can
 * check the answer for themselves. The links come from the search results,
 * not from the model's text.
 */
export function MessageSources({ sources }: { sources: WebSource[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-2.5 text-sm whitespace-normal">
      <p className="flex items-center gap-1.5 text-fg-muted">
        <IconWorld aria-hidden className="size-4" />
        Searched the web. Check the details on these pages:
      </p>
      <ul className="flex flex-col gap-1">
        {sources.map((source) => {
          const site = sourceSite(source.url);
          return (
            <li key={source.url}>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="group inline-flex min-h-6 max-w-full items-baseline gap-1.5 text-secondary"
              >
                <span className="min-w-0 truncate underline underline-offset-2 group-hover:decoration-2">
                  {source.title ?? site}
                </span>
                {source.title ? (
                  <span className="shrink-0 text-fg-muted">{site}</span>
                ) : null}
                <IconExternalLink
                  aria-hidden
                  className="size-3.5 shrink-0 self-center text-fg-muted"
                />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
