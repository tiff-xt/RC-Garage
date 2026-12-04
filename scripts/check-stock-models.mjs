// Checks the stock model list against the makers' own pages.
//
//   node scripts/check-stock-models.mjs [report.md]
//
// It does two things and changes nothing:
//
// 1. Re-reads the page each model was taken from and looks for every part
//    we list on it. A part that is no longer on the page is reported.
// 2. Reads the makers' listing pages and reports models on sale that are
//    not in the list yet.
//
// Stock parts for a model number do not change, so the first rarely finds
// anything. The second is why this runs every month: new models come out a
// few times a year. A person reads the report and edits
// packages/core/src/catalog/stock-models.json. Nothing is edited for them,
// because a wrong part is worse than a missing one.
//
// A page that cannot be read is reported apart from a page that has
// changed: shops block automated readers now and then, and that is not a
// change to the model.

import { readFileSync, writeFileSync, appendFileSync } from "node:fs";

const models = JSON.parse(
  readFileSync(
    new URL("../packages/core/src/catalog/stock-models.json", import.meta.url),
    "utf8",
  ),
);

/** Listing pages to look for new models on. `links` picks out products. */
const listings = [
  ...[
    "monster-trucks",
    "short-course-trucks",
    "stadium-trucks-buggies",
    "scale-trail-crawlers",
    "on-road-rally-cars",
  ].map((category) => ({
    make: "Traxxas",
    url: `https://traxxas.com/showroom/category/${category}`,
    links:
      /href="(?:https:\/\/traxxas\.com)?\/([a-z0-9-]+-(\d{4,6}-\d{1,2}))"/g,
  })),
  ...[
    ["Arrma", "https://www.horizonhobby.com/arrma/"],
    ["Axial", "https://www.horizonhobby.com/axial/"],
    ["Losi", "https://www.horizonhobby.com/losi/"],
  ].map(([make, url]) => ({
    make,
    url,
    links:
      /href="[^"]*\/product\/([^"]*?\/)?((?:ARA|AXI|LOS)[A-Z0-9-]+?)(?:T\d+)?\.html/g,
  })),
];

/** Things sold as vehicles that the list leaves out on purpose. */
const skip = /kit|chassis|roller|nitro|-33-|latrax|body|wheel|tire/i;

const agent =
  "Mozilla/5.0 (compatible; RCFleetsStockCheck/1.0; +https://rcfleets.com)";

const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** A page's words with the markup taken out. */
function readable(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:reg|trade|nbsp|amp|#\d+|#x[0-9a-f]+);/gi, " ");
}

async function fetchPage(url) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": agent, accept: "text/html" },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) return { html: await response.text() };
      if (response.status !== 429 && response.status < 500) {
        return { problem: `answered ${String(response.status)}` };
      }
    } catch (error) {
      if (attempt === 1) return { problem: `did not answer (${error.name})` };
    }
    await new Promise((done) => setTimeout(done, 5000));
  }
  return { problem: "kept refusing" };
}

/**
 * Whether a part is still named on its page. Every word of the name must
 * be there, in any order, since pages word the same part in several ways:
 * "Velineon 1200XL 1275Kv" is on the page as "1275 Kv" in one table and
 * "Velineon® 1200XL" in another.
 */
function partOnPage(part, pageText) {
  const page = squash(pageText);
  const filler = new Set(["and", "esc", "receiver", "brushless", "brushed"]);
  return part.name
    .split(/\s+/)
    .map(squash)
    .filter((word) => word.length > 1 && !filler.has(word))
    .every((word) => page.includes(word));
}

/**
 * Runs one site's jobs one after another, with a pause between them, and
 * the sites side by side. `work` answers whether the page could be read.
 * After four pages in a row that could not, the site is taken to be
 * refusing, and `giveUp` is called for the rest without asking for them.
 */
async function politely(jobs, work, giveUp) {
  const bySite = new Map();
  for (const job of jobs) {
    const site = new URL(job.url).host;
    bySite.set(site, [...(bySite.get(site) ?? []), job]);
  }
  await Promise.all(
    [...bySite.values()].map(async (queue) => {
      let failures = 0;
      for (const job of queue) {
        if (failures >= 4) {
          giveUp(job);
          continue;
        }
        failures = (await work(job)) ? 0 : failures + 1;
        await new Promise((done) => setTimeout(done, 1500));
      }
    }),
  );
}

const changed = [];
const unreadable = [];
const fresh = [];
const unlisted = [];
let checked = 0;

await politely(
  models.map((model) => ({ url: model.source, model })),
  async ({ url, model }) => {
    const label = `${model.make} ${model.model}`;
    const page = await fetchPage(url);
    if (!page.html) {
      unreadable.push(`- ${label}: ${url} ${page.problem}`);
      return false;
    }
    const text = readable(page.html);
    // A page that loads its words with scripts has nothing to check.
    if (squash(text).length < 2000) {
      unreadable.push(`- ${label}: ${url} came back without its text`);
      return false;
    }
    checked += 1;
    const missing = model.parts.filter((part) => !partOnPage(part, text));
    if (missing.length > 0) {
      changed.push(
        `- **${label}** (${url}): no longer names ${missing
          .map((part) => `${part.slot} "${part.name}"`)
          .join(", ")}`,
      );
    }
    return true;
  },
  ({ url, model }) => {
    unreadable.push(`- ${model.make} ${model.model}: ${url} not tried`);
  },
);

const known = squash(
  models.map((model) => `${model.source} ${model.version}`).join(" "),
);
await politely(
  listings,
  async (listing) => {
    const page = await fetchPage(listing.url);
    if (!page.html) {
      unlisted.push(`- ${listing.make}: ${listing.url} ${page.problem}`);
      return false;
    }
    const found = new Map();
    for (const match of page.html.matchAll(listing.links)) {
      const path = match[1] ?? "";
      const number = match[2];
      if (skip.test(path) || skip.test(number)) continue;
      found.set(number, path);
    }
    if (found.size === 0) {
      unlisted.push(`- ${listing.make}: ${listing.url} showed no models`);
      return true;
    }
    for (const [number, path] of found) {
      if (known.includes(squash(number))) continue;
      fresh.push(`- ${listing.make} ${number} ${path}`.trimEnd());
    }
    return true;
  },
  (listing) => {
    unlisted.push(`- ${listing.make}: ${listing.url} not tried`);
  },
);

const section = (title, lines, note) =>
  lines.length > 0 ? `## ${title}\n\n${note}\n\n${lines.join("\n")}\n` : "";

// Document links: a manual or parts list that has moved is reported. A
// link is only "broken" when the site answers that it is not there; a
// site that refuses this job says nothing about the document.
const brokenDocs = [];
const docJobs = models.flatMap((model) =>
  Object.entries(model.docs ?? {})
    .filter(([, url]) => url && url !== model.source)
    .map(([kind, url]) => ({ url, kind, model })),
);
await politely(
  docJobs,
  async ({ url, kind, model }) => {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": agent, range: "bytes=0-1023" },
        redirect: "follow",
        signal: AbortSignal.timeout(15_000),
      });
      await response.body?.cancel();
      if (response.status === 404 || response.status === 410) {
        brokenDocs.push(`- **${model.make} ${model.model}** ${kind}: ${url}`);
      }
      return response.ok;
    } catch {
      return false;
    }
  },
  () => undefined,
);

const report = [
  `Checked ${String(checked)} of ${String(models.length)} models against their pages.\n`,
  section(
    "Parts that are no longer on the page",
    changed,
    "Open each page and correct the model in `packages/core/src/catalog/stock-models.json`. If the maker has replaced the model, add the new one as its own entry and leave this one for people who own it.",
  ),
  section(
    "Document links that no longer work",
    brokenDocs,
    "Find the new address on the model's page and update `docs` in `packages/core/src/catalog/stock-models.json`.",
  ),
  section(
    "On sale and not in the list",
    [...new Set(fresh)].sort(),
    "Each is a model number found on a maker's listing page. Add the ones that are complete, ready-to-run vehicles.",
  ),
  section(
    "Pages that could not be read",
    [...unreadable, ...unlisted],
    "Nothing is known to be wrong with these. Shops sometimes refuse automated readers. If the same page is here month after month, check its address by hand.",
  ),
]
  .filter(Boolean)
  .join("\n");

const findings = changed.length + fresh.length + brokenDocs.length;
console.log(report);
if (process.argv[2]) writeFileSync(process.argv[2], report);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `findings=${String(findings)}\nunreadable=${String(unreadable.length + unlisted.length)}\nchecked=${String(checked)}\n`,
  );
}
