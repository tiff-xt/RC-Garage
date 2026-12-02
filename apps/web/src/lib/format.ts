// A fixed locale and time zone keep server and client output identical.
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

/** Formats an ISO timestamp as, for example, "Dec 2, 2026". */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}
