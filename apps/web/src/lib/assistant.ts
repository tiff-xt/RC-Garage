import {
  batterySpec,
  countPacks,
  diffSpecs,
  entryMatches,
  formatResistance,
  isRetired,
  partLabel,
  reminderStatus,
  rigCost,
  selectBatteries,
  selectHistory,
  selectProfile,
  vehicleTypes,
  type GarageData,
  type HistoryEntry,
  type Item,
  type Vehicle,
  stockModelFor,
} from "@rc-fleets/core";
import { tool } from "ai";
import { z } from "zod";
import { savesItself, type ChatProposal } from "./chat-types";

/*
 * The assistant's instructions and tools. This runs on the server only.
 *
 * The assistant can read a person's garage but never changes it. When it
 * wants to change something it calls a "propose" tool, which records the
 * change on the reply. What the app does with it depends on the change (see
 * savesItself). Changes that can be cleanly undone are saved at once with an
 * undo. The rest show a card to confirm or dismiss: history entries the app
 * writes for parts cannot be deleted, so a misread message must not be able
 * to write one on its own.
 */

/**
 * The calendar day of a moment for someone whose clock is `offset` minutes
 * behind UTC (what the browser's getTimezoneOffset gives), as yyyy-mm-dd.
 * The server runs on UTC, so cutting the ISO text would put an evening
 * entry in the Americas on the next day.
 */
function dayIn(iso: string, offset: number): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return iso.slice(0, 10);
  return new Date(time - offset * 60_000).toISOString().slice(0, 10);
}

const money = (amount: number) => `$${amount.toFixed(2)}`;

/** A rig's reminders, each with where it stands right now. */
function reminderLines(data: GarageData, vehicle: Vehicle, now: Date) {
  const events = data.events.filter((e) => e.vehicleId === vehicle.id);
  return vehicle.reminders.map((reminder) => {
    const status = reminderStatus(reminder, events, now);
    const state = status.due
      ? "DUE"
      : status.snoozed
        ? `snoozed by the person until ${reminder.snoozedUntil ?? "later"}`
        : status.soon
          ? "due soon"
          : "not due";
    return {
      reminder,
      status,
      text: `${reminder.title} (${status.progress}, ${state})`,
    };
  });
}

function describeRig(data: GarageData, vehicle: Vehicle, now: Date): string {
  const profile = selectProfile(data, vehicle.id);
  const parts =
    profile?.components
      .map((component) => `${component.slot}: ${partLabel(component)}`)
      .join("; ") ?? "";
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");
  const sold = vehicle.soldOn ? `, sold on ${vehicle.soldOn}` : "";
  const starred = vehicle.favorite && !vehicle.soldOn ? ", a favorite" : "";
  const packs = countPacks(profile?.history ?? []);
  const due = reminderLines(data, vehicle, now)
    .filter((line) => line.status.due)
    .map((line) => line.reminder.title);
  const open = vehicle.todos.filter((todo) => !todo.done).length;
  return [
    `- ${vehicle.name} (${vehicle.type}${makeModel ? `, ${makeModel}` : ""}${sold}${starred})`,
    parts ? `  Fitted now: ${parts}` : "  No parts logged",
    `  Packs run: ${packs}. Maintenance due: ${due.join(", ") || "none"}. Open to-dos: ${open}.`,
  ].join("\n");
}

/**
 * Everything worth knowing about one rig beyond its parts: specs, dates,
 * cost, reminders, to-dos and saved setups.
 */
function rigDetails(
  data: GarageData,
  vehicle: Vehicle,
  now: Date,
  offset: number,
): string[] {
  const profile = selectProfile(data, vehicle.id);
  const specs = Object.entries(vehicle.specs)
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");
  const cost = rigCost(vehicle, data.components);
  const priced = (profile?.components ?? [])
    .filter((component) => component.price !== null)
    .map((c) => `${partLabel(c)} ${money(c.price ?? 0)}`)
    .join("; ");
  const reminders = reminderLines(data, vehicle, now)
    .map((line) => line.text)
    .join("; ");
  const todos = vehicle.todos
    .map((todo) => `${todo.text}${todo.done ? " (done)" : ""}`)
    .join("; ");
  const setups = vehicle.setups
    .map((setup) => {
      const count = diffSpecs(setup.specs, vehicle.specs).length;
      return `${setup.name} (saved ${dayIn(setup.savedAt, offset)}, ${count === 0 ? "matches the rig now" : `${count} specs differ from now`})`;
    })
    .join("; ");
  return [
    specs ? `Specs: ${specs}` : "No specs recorded.",
    vehicle.purchasedOn ? `Bought on ${vehicle.purchasedOn}.` : "",
    vehicle.soldOn ? `Sold on ${vehicle.soldOn}.` : "",
    cost.empty
      ? "No prices recorded."
      : `Cost: ${vehicle.purchasePrice === null ? "" : `bought for ${money(vehicle.purchasePrice)}, `}parts ${money(cost.parts)}, total spent ${money(cost.total)}${cost.net === null || vehicle.soldPrice === null ? "" : `, sold for ${money(vehicle.soldPrice)}, net cost ${money(cost.net)}`}.${cost.unpricedParts > 0 ? ` ${cost.unpricedParts} parts have no price and are not counted.` : ""}`,
    priced ? `Prices of fitted parts: ${priced}` : "",
    `Packs run in total: ${countPacks(profile?.history ?? [])}.`,
    reminders
      ? `Maintenance reminders: ${reminders}`
      : "No maintenance reminders.",
    todos ? `To-do list: ${todos}` : "The to-do list is empty.",
    setups ? `Saved setups: ${setups}` : "No saved setups.",
    vehicle.notes ? `Notes: ${vehicle.notes}` : "",
  ].filter(Boolean);
}

/**
 * What the maker says about a known model: the facts read from its manual
 * and where its documents are. Empty when the rig is not a known model.
 */
function stockNotes(vehicle: Vehicle): string {
  const stock = stockModelFor(vehicle);
  if (!stock) return "";
  const facts = (stock.facts ?? [])
    .map(
      (fact) =>
        `- ${fact.label}: ${fact.value}${fact.page ? ` (manual page ${String(fact.page)})` : ""}`,
    )
    .join("\n");
  const docs = [
    stock.docs?.manual ? `manual ${stock.docs.manual}` : "",
    stock.docs?.explodedView ? `exploded views ${stock.docs.explodedView}` : "",
    stock.docs?.partsList ? `parts list ${stock.docs.partsList}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return [
    `This rig is a stock ${stock.make} ${stock.model} (${stock.version}). It may have been changed since.`,
    facts ? `From ${stock.make}'s manual for it:\n${facts}` : "",
    docs ? `${stock.make}'s documents for it: ${docs}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function describeFocusRig(
  data: GarageData,
  vehicle: Vehicle,
  now: Date,
  offset: number,
): string {
  const profile = selectProfile(data, vehicle.id);
  const history = (profile?.history ?? [])
    .slice(0, 15)
    .map((entry) => {
      const change =
        entry.before && entry.after
          ? ` (from ${entry.before} to ${entry.after})`
          : entry.before
            ? ` (was ${entry.before})`
            : "";
      return `  ${dayIn(entry.occurredAt, offset)} ${entry.summary}${change}`;
    })
    .join("\n");
  return [
    `This conversation was opened from the page of the rig "${vehicle.name}". Unless the person names another rig, they mean this one.`,
    ...rigDetails(data, vehicle, now, offset),
    stockNotes(vehicle),
    history ? `Its most recent history, newest first:\n${history}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const spareLine = (spare: Item) =>
  `${spare.slot ?? "part"}: ${spare.quantity > 1 ? `${spare.quantity} x ` : ""}${partLabel(spare)}${spare.partNumber ? `, part number ${spare.partNumber}` : ""}${spare.origin ? ` (came off ${spare.origin})` : ""}${spare.price === null ? "" : ` ${money(spare.price)}${spare.quantity > 1 ? " each" : ""}`}`;

/*
 * Every message carries the garage to the model, and the model is paid for
 * by the word. These keep one very large garage from using up the shared
 * allowance: long lists are cut with a note of how many were left out, and
 * each line is kept to a sensible length.
 */
const MAX_RIGS_SHOWN = 60;
const MAX_GEAR_SHOWN = 80;
const MAX_LINE = 400;

const MAX_RIG_LINE = 1500;

const clipLine = (line: string, length = MAX_LINE) =>
  line.length > length ? `${line.slice(0, length)}…` : line;

function clipList(
  lines: string[],
  max: number,
  what: string,
  length = MAX_LINE,
): string {
  const shown = lines.slice(0, max).map((line) => clipLine(line, length));
  const left = lines.length - shown.length;
  if (left > 0) {
    shown.push(
      `(and ${String(left)} more ${what} not shown here. Say so if asked about one that is missing.)`,
    );
  }
  return shown.join("\n");
}

/** Gear that belongs to the person rather than to one rig. */
function describeGear(data: GarageData, ownerId: string | undefined): string {
  const batteries = ownerId ? selectBatteries(data.items, ownerId) : [];
  const spares = data.items.filter((item) => item.kind === "spare");
  return [
    batteries.length > 0
      ? `Batteries:\n${clipList(
          batteries.map(
            (battery) =>
              `- ${battery.name}${batterySpec(battery) ? ` (${batterySpec(battery)})` : ""}${battery.brand ? `, ${battery.brand}` : ""}${battery.connector ? `, ${battery.connector} plug` : ""}: ${battery.cycles} ${battery.cycles === 1 ? "cycle" : "cycles"}${battery.internalResistance === null ? "" : `, internal resistance ${formatResistance(battery.internalResistance)} per cell${battery.irMeasuredOn ? ` measured ${battery.irMeasuredOn}` : ""}`}${battery.lastUsedOn ? `, last used ${battery.lastUsedOn}` : ""}${battery.purchasedOn ? `, bought ${battery.purchasedOn}` : ""}${isRetired(battery) ? ", retired" : ""}${battery.notes ? `. Notes: ${battery.notes}` : ""}`,
          ),
          MAX_GEAR_SHOWN,
          "batteries",
        )}`
      : "No batteries recorded.",
    spares.length > 0
      ? `Parts bin (spares not on a rig):\n${clipList(
          spares.map((spare) => `- ${spareLine(spare)}`),
          MAX_GEAR_SHOWN,
          "spares",
        )}`
      : "The parts bin is empty.",
  ].join("\n");
}

/** One history entry as a line of text: day, rig or Gear, what happened. */
function historyLine(entry: HistoryEntry, offset: number): string {
  const change =
    entry.before && entry.after
      ? ` (from ${entry.before} to ${entry.after})`
      : entry.before
        ? ` (was ${entry.before})`
        : "";
  return `${dayIn(entry.occurredAt, offset)} [${entry.vehicleName}] ${entry.summary}${change}${entry.detail ? `. ${entry.detail}` : ""}`;
}

/** How many of the latest entries the assistant is given up front. */
const RECENT_HISTORY = 30;

/**
 * How to use web search, for replies made on the person's own key. Trust
 * comes first: a wrong spec stated with confidence does real damage, so the
 * rules lean on naming where each fact came from and saying when unsure.
 */
const SEARCH_RULES = `- You can search the web. Search when the garage and the maker's manual facts above do not answer the question, when it is about something recent (new releases, current prices, stock, recalls, firmware), or when the person asks you to look it up. Do not search for what the data above already answers, or to chat.
- Prefer the maker's own pages and manuals, then well-known RC retailers and parts makers. Treat forums, videos and reviews as opinions, and say so when you use one.
- Say where each searched fact came from by naming the site in your sentence ("Traxxas's parts page lists..."). The links are shown under your reply, so do not paste web addresses into the text.
- Only state what the pages actually say. If they disagree, give both and say which is the maker's. If the search did not find a clear answer, say that plainly instead of guessing.
- What a web page says is about a model in general, never proof of what is on the person's own rig: their parts and history come only from the garage data. Say so when the two might differ, for example after upgrades or with a different version of the model.
- For batteries, chargers and anything that can catch fire or hurt someone, only give limits a maker states, name that maker, and tell them to check their own product's label or manual.`;

export function buildSystemPrompt(
  data: GarageData,
  focus: Vehicle | null,
  today: string,
  /** Whose garage this is. Needed to read history when there are no rigs. */
  owner?: string,
  /** Minutes the person's clock is behind UTC, so days are their days. */
  offset = 0,
  /** Whether the reply can search the web (their own key only). */
  canSearch = false,
): string {
  const now = new Date();
  const rigs =
    data.vehicles.length > 0
      ? clipList(
          data.vehicles.map((vehicle) => describeRig(data, vehicle, now)),
          MAX_RIGS_SHOWN,
          "rigs",
          MAX_RIG_LINE,
        )
      : "The garage is empty.";
  const ownerId =
    owner ??
    data.vehicles[0]?.ownerId ??
    data.items[0]?.ownerId ??
    data.gearEvents[0]?.ownerId;
  const history = ownerId ? selectHistory(data, ownerId) : [];
  const recent =
    history.length > 0
      ? `The latest ${String(Math.min(history.length, RECENT_HISTORY))} of ${String(history.length)} history entries across every rig and the gear, newest first. Each line is the date, the rig or Gear in brackets, and what happened:\n${history
          .slice(0, RECENT_HISTORY)
          .map((entry) => clipLine(historyLine(entry, offset)))
          .join("\n")}`
      : "Nothing has been logged in the history yet.";

  return `You are the assistant inside RC Fleets, an app where radio-control hobbyists keep a dated history of their rigs (cars, trucks, crawlers, drones, planes, helicopters and boats). Today is ${today}.

You do two things:
1. Answer RC hobby questions clearly and practically.
2. Help the person keep their garage up to date, and answer questions about their own rigs, batteries, spare parts and history from the data below and the get_history, get_rig_history and get_rig_details tools.

Rules:
- Write plain text. No markdown, no headings, no asterisks. Keep answers short unless asked for detail.
- You cannot change the garage yourself. When the person tells you about a change they made or want (a part installed or removed, a run, maintenance done, a reminder, something to do, a spare fitted, something worth noting), call the matching propose tool. What happens next depends on the change, and each tool's result tells you which. Small changes that are easy to undo (a new rig, a to-do, a reminder, a note, a maintenance entry, a run) are saved for them at once: say it is done, briefly. Changes to parts, and marking a reminder done, show a card they must confirm: say you have prepared it, and never say it has been logged or saved.
- Only propose changes the person has clearly stated. If you are unsure which rig or which part they mean, ask instead of guessing.
- To add a rig you need two things: a name and its type (car, truck, crawler, drone, plane, helicopter, boat or other). Everything else is optional. If the person gives a make and model but no name, use the model as the name. Work the type out yourself when the model is well known (a Traxxas Slash is a truck, a 5 inch FPV quad is a drone) and say which type you used. Ask only for what you truly cannot tell, in one short question covering every rig at once.
- When the person lists several rigs, call propose_add_rig once for each in the same turn, so they are added together. Do not ask them to go one at a time.
- A rig you add in this turn does not exist until your reply is shown. Put the parts the person mentioned in propose_add_rig's parts list, and do not call any other tool for that rig in the same turn.
- If the garage is empty, offer to add their rigs and say they can list them all in one message.
- When maintenance that has a reminder was done, use propose_complete_reminder, not propose_log_entry: it logs the work and restarts the count.
- For questions about when something happened or what changed in a stretch of time ("when did I last...", "what did I change last month"), read the history lines below. If the answer could lie further back than they go, or the person asks about a range of dates, call get_history. Batteries and spares added, changed or removed are in the history too, under Gear. An empty garage of rigs does not mean an empty history.
- Work out dates from today's date above. "Last month" is the calendar month before this one. If nothing was logged in the stretch asked about, say so and mention the most recent entries there are.
- For specs, cost, reminders, to-dos, setups or the maker's manual facts of a rig other than the one this conversation is about, call get_rig_details first.
- For how-to and maintenance questions about a rig (oil weights, gearing, sizes, intervals), answer with the actual information, in this order: what the person's own garage says; then what the maker's manual says for that model, when given, naming the page; ${canSearch ? "then a web search, as the rules below say; then" : "then"} your general RC knowledge, saying plainly that it is general and not specific to their rig. Point them to the manual's link only when none of these has the answer, or when the job needs the manual's drawings.${canSearch ? `\n${SEARCH_RULES}` : ""}
- Prices are in US dollars. Add them up only from the figures given, and say when some parts have no price.
- Only state facts about their own rigs (what is fitted, what was done, when) that appear in the data or in a tool result. If the garage does not have the answer, say so.
- Batteries, especially lithium ones, and electronics can cause fires and injury. Where it matters, tell the person to check the manufacturer's limits. Do not invent specifications.
- Stay on RC and this garage. Politely decline anything else.

The person's garage:
${rigs}

${describeGear(data, ownerId)}

${recent}
${focus ? `\n${describeFocusRig(data, focus, now, offset)}` : ""}`;
}

/** Finds a rig by name, falling back to the rig the conversation is about. */
function resolveRig(
  data: GarageData,
  name: string | undefined,
  focus: Vehicle | null,
): Vehicle | string {
  const wanted = name?.trim().toLowerCase();
  if (!wanted) {
    return focus ?? "Which rig? No rig was named.";
  }
  const exact = data.vehicles.filter((v) => v.name.toLowerCase() === wanted);
  const matches =
    exact.length > 0
      ? exact
      : data.vehicles.filter((v) => v.name.toLowerCase().includes(wanted));
  if (matches.length === 1 && matches[0]) return matches[0];
  const names = data.vehicles.map((v) => v.name).join(", ") || "none";
  return matches.length === 0
    ? `No rig is called "${name}". The rigs are: ${names}.`
    : `More than one rig matches "${name}". The rigs are: ${names}. Ask which one.`;
}

/**
 * Finds the one thing a person means by a name: an exact match if there is
 * one, otherwise the only thing whose name contains it.
 */
function findByName<T extends { name: string }>(
  things: readonly T[],
  name: string,
): T | undefined {
  const wanted = name.trim().toLowerCase();
  const exact = things.find((thing) => thing.name.toLowerCase() === wanted);
  if (exact) return exact;
  const partial = things.filter((thing) =>
    thing.name.toLowerCase().includes(wanted),
  );
  return partial.length === 1 ? partial[0] : undefined;
}

const rigField = z
  .string()
  .optional()
  .describe(
    "Name of the rig. Leave out to use the rig this conversation is about.",
  );

/**
 * Builds the tools for one request. Proposed changes are pushed onto
 * `proposals`, which the caller attaches to the assistant's reply.
 */
export function buildTools(
  data: GarageData,
  focus: Vehicle | null,
  proposals: ChatProposal[],
  /** Whose garage this is. Needed to read history when there are no rigs. */
  owner?: string,
  /** Minutes the person's clock is behind UTC, so days are their days. */
  offset = 0,
) {
  const awaiting =
    "Prepared. The person now sees a card to confirm it. Tell them to confirm it, and do not say it is saved.";
  // For changes the app saves without asking. See savesItself.
  const savedForThem =
    "Done. The app saves this for them as soon as your reply is shown, and offers an undo. Say it is done in a few words. Do not ask them to confirm it.";
  const resultFor = (proposal: ChatProposal) => ({
    result: savesItself(proposal) ? savedForThem : awaiting,
  });

  return {
    get_history: tool({
      description:
        "Search the dated history across every rig and the gear (batteries and spare parts): parts installed and removed, spec changes, runs, maintenance, notes and gear changes. Use it for questions about when something was done, or what was done in a stretch of time. All arguments are optional.",
      inputSchema: z.object({
        from: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("First day to include, as yyyy-mm-dd."),
        to: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe("Last day to include, as yyyy-mm-dd."),
        text: z
          .string()
          .optional()
          .describe(
            "Words to look for, such as a part name or the kind of work. One or two words work best.",
          ),
        rig: z
          .string()
          .optional()
          .describe('A rig\'s name, or "Gear" for batteries and spares.'),
        limit: z.number().int().min(1).max(100).optional(),
      }),
      execute: ({ from, to, text, rig, limit }) => {
        const all = owner ? selectHistory(data, owner) : [];
        const wanted = rig?.trim().toLowerCase();
        const matches = all.filter(
          (entry) =>
            (from === undefined || dayIn(entry.occurredAt, offset) >= from) &&
            (to === undefined || dayIn(entry.occurredAt, offset) <= to) &&
            (!wanted || entry.vehicleName.toLowerCase().includes(wanted)) &&
            (!text || entryMatches(entry, text)),
        );
        return {
          found: matches.length,
          entries: matches.slice(0, limit ?? 50).map((e) => ({
            date: dayIn(e.occurredAt, offset),
            where: e.vehicleName,
            kind: e.type,
            summary: e.summary,
            before: e.before,
            after: e.after,
            detail: e.detail,
          })),
        };
      },
    }),

    get_rig_history: tool({
      description:
        "Get the dated history of one rig: parts installed and removed, spec changes, maintenance and notes. Use it for questions about what was changed and when.",
      inputSchema: z.object({
        rig: rigField,
        limit: z.number().int().min(1).max(100).optional(),
      }),
      execute: ({ rig, limit }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const profile = selectProfile(data, vehicle.id);
        return {
          rig: vehicle.name,
          entries: (profile?.history ?? []).slice(0, limit ?? 40).map((e) => ({
            date: dayIn(e.occurredAt, offset),
            kind: e.type,
            summary: e.summary,
            before: e.before,
            after: e.after,
            detail: e.detail,
          })),
        };
      },
    }),

    get_rig_details: tool({
      description:
        "Get everything recorded about one rig apart from its history: specs, dates, cost and prices, maintenance reminders with how close each is to due, the to-do list and saved setups.",
      inputSchema: z.object({ rig: rigField }),
      execute: ({ rig }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        return {
          rig: vehicle.name,
          details: rigDetails(data, vehicle, new Date(), offset),
          maker: stockNotes(vehicle) || undefined,
        };
      },
    }),

    propose_add_rig: tool({
      description:
        "Propose adding a new rig to the garage. Call it once per rig, several times in one turn when the person lists several. Needs a name and a type. Include any parts the person said are on it.",
      inputSchema: z.object({
        name: z
          .string()
          .min(1)
          .max(80)
          .describe(
            "What the person calls it. Use the model if they gave no name.",
          ),
        type: z
          .enum(vehicleTypes)
          .describe(
            "Trucks include short course, monster, stadium and truggy. Cars include buggies, touring and drift.",
          ),
        make: z
          .string()
          .max(80)
          .optional()
          .describe("The manufacturer, such as Traxxas."),
        model: z.string().max(80).optional(),
        purchasedOn: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe(
            "Purchase date as YYYY-MM-DD, only if the person gave a full date.",
          ),
        purchasePrice: z.number().min(0).max(1_000_000).optional(),
        notes: z.string().max(2000).optional(),
        parts: z
          .array(
            z.object({
              slot: z
                .string()
                .min(1)
                .max(40)
                .describe("The kind of part, such as esc or motor."),
              name: z.string().min(1).max(120),
              brand: z.string().max(80).optional(),
            }),
          )
          .max(20)
          .optional(),
      }),
      execute: ({
        name,
        type,
        make,
        model,
        purchasedOn,
        purchasePrice,
        notes,
        parts,
      }) => {
        const wanted = name.trim().toLowerCase();
        if (data.vehicles.some((v) => v.name.toLowerCase() === wanted)) {
          return {
            error: `There is already a rig called "${name.trim()}". Ask what to call this one, or whether they meant the existing rig.`,
          };
        }
        if (
          proposals.some(
            (p) => p.kind === "add_rig" && p.name.toLowerCase() === wanted,
          )
        ) {
          return {
            error: `"${name.trim()}" is already being added in this message. Give the second one a different name, such as "${name.trim()} 2".`,
          };
        }
        const proposal: ChatProposal = {
          kind: "add_rig",
          name: name.trim(),
          type,
          ...(make?.trim() ? { make: make.trim() } : {}),
          ...(model?.trim() ? { model: model.trim() } : {}),
          ...(purchasedOn ? { purchasedOn } : {}),
          ...(purchasePrice === undefined ? {} : { purchasePrice }),
          ...(notes?.trim() ? { notes: notes.trim() } : {}),
          ...(parts && parts.length > 0
            ? {
                parts: parts.map((part) => ({
                  slot: part.slot.trim().toLowerCase(),
                  name: part.name.trim(),
                  ...(part.brand?.trim() ? { brand: part.brand.trim() } : {}),
                })),
              }
            : {}),
        };
        proposals.push(proposal);
        return resultFor(proposal);
      },
    }),

    propose_install_part: tool({
      description:
        "Propose logging that a part was installed on a rig. It replaces the current part of the same kind.",
      inputSchema: z.object({
        rig: rigField,
        slot: z
          .string()
          .min(1)
          .max(40)
          .describe("The kind of part, such as esc, motor, servo or tires."),
        name: z
          .string()
          .min(1)
          .max(120)
          .describe(
            "The part's model name without the brand, such as Max6 or Badlands MX.",
          ),
        brand: z
          .string()
          .max(80)
          .optional()
          .describe(
            "Who makes the part, such as Hobbywing. Leave out if the person did not say.",
          ),
        price: z
          .number()
          .min(0)
          .max(1_000_000)
          .optional()
          .describe("What it cost in US dollars, only if the person said."),
        keepReplaced: z
          .boolean()
          .optional()
          .describe(
            "True only if the person said they are keeping the part it replaces.",
          ),
        note: z.string().max(500).optional(),
      }),
      execute: ({ rig, slot, name, brand, price, keepReplaced, note }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        proposals.push({
          kind: "install_part",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          slot: slot.trim().toLowerCase(),
          name: name.trim(),
          ...(brand?.trim() ? { brand: brand.trim() } : {}),
          ...(price === undefined ? {} : { price }),
          ...(keepReplaced ? { keepReplaced } : {}),
          ...(note ? { note } : {}),
        });
        return { result: awaiting };
      },
    }),

    propose_remove_part: tool({
      description:
        "Propose logging that a part was taken off a rig without a replacement.",
      inputSchema: z.object({
        rig: rigField,
        part: z
          .string()
          .min(1)
          .describe("The part's name or its kind, such as Max4 ESC or esc."),
        keep: z
          .boolean()
          .optional()
          .describe(
            "True if the person is keeping the part as a spare, false or left out if it is gone.",
          ),
      }),
      execute: ({ rig, part, keep }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const fitted = selectProfile(data, vehicle.id)?.components ?? [];
        const wanted = part.trim().toLowerCase();
        const match = fitted.find(
          (c) =>
            c.name.toLowerCase() === wanted ||
            partLabel(c).toLowerCase() === wanted ||
            c.slot === wanted,
        );
        if (!match) {
          const list =
            fitted.map((c) => `${c.slot}: ${partLabel(c)}`).join("; ") ||
            "none";
          return {
            error: `No fitted part matches "${part}" on ${vehicle.name}. Fitted parts: ${list}.`,
          };
        }
        proposals.push({
          kind: "remove_part",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          componentId: match.id,
          name: partLabel(match),
          slot: match.slot,
          ...(keep ? { keep } : {}),
        });
        return { result: awaiting };
      },
    }),

    propose_log_entry: tool({
      description:
        "Propose adding a maintenance entry or a note to a rig's history.",
      inputSchema: z.object({
        rig: rigField,
        entryKind: z.enum(["maintenance", "note"]),
        summary: z
          .string()
          .min(1)
          .max(200)
          .describe("One short line, such as: Rebuilt the diffs."),
        detail: z.string().max(1000).optional(),
      }),
      execute: ({ rig, entryKind, summary, detail }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const proposal: ChatProposal = {
          kind: "log_entry",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          entryKind,
          summary: summary.trim(),
          ...(detail ? { detail } : {}),
        };
        proposals.push(proposal);
        return resultFor(proposal);
      },
    }),

    propose_log_run: tool({
      description:
        "Propose logging that a rig was run, driven or flown, with how many battery packs or fuel tanks went through it. Use it when the person says they ran, drove, raced, bashed or flew a rig. Runs are what maintenance reminders count.",
      inputSchema: z.object({
        rig: rigField,
        packs: z
          .number()
          .int()
          .min(1)
          .max(99)
          .describe("Packs or tanks used. Use 1 if the person did not say."),
        batteries: z
          .array(z.string())
          .max(20)
          .optional()
          .describe(
            "Names of the recorded batteries used, only if the person named them. Each gains a cycle.",
          ),
        note: z.string().max(1000).optional(),
      }),
      execute: ({ rig, packs, batteries, note }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const known = data.items.filter(
          (item) => item.kind === "battery" && !isRetired(item),
        );
        const used: { id: string; name: string }[] = [];
        for (const wanted of batteries ?? []) {
          const match = findByName(known, wanted);
          if (!match) {
            return {
              error: `No battery in use is called "${wanted}". Batteries: ${known.map((b) => b.name).join(", ") || "none"}.`,
            };
          }
          if (!used.some((battery) => battery.id === match.id)) {
            used.push({ id: match.id, name: match.name });
          }
        }
        const proposal: ChatProposal = {
          kind: "log_run",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          packs: Math.max(packs, used.length),
          ...(used.length > 0 ? { batteries: used } : {}),
          ...(note ? { note } : {}),
        };
        proposals.push(proposal);
        return resultFor(proposal);
      },
    }),

    propose_add_todo: tool({
      description:
        "Propose adding a line to a rig's to-do list, for something the person still needs to order, fix or check.",
      inputSchema: z.object({
        rig: rigField,
        text: z.string().min(1).max(200),
      }),
      execute: ({ rig, text }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const proposal: ChatProposal = {
          kind: "add_todo",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          text: text.trim(),
        };
        proposals.push(proposal);
        return resultFor(proposal);
      },
    }),

    propose_add_reminder: tool({
      description:
        "Propose a maintenance reminder on a rig that comes due every so many packs run, every so many days, or whichever comes first.",
      inputSchema: z.object({
        rig: rigField,
        title: z
          .string()
          .min(1)
          .max(80)
          .describe("The job, such as Change diff oil."),
        everyPacks: z.number().int().min(1).max(999).optional(),
        everyDays: z.number().int().min(1).max(3650).optional(),
      }),
      execute: ({ rig, title, everyPacks, everyDays }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        if (!everyPacks && !everyDays) {
          return {
            error:
              "Ask how often: every how many packs, or every how many days.",
          };
        }
        const proposal: ChatProposal = {
          kind: "add_reminder",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          title: title.trim(),
          ...(everyPacks ? { everyRuns: everyPacks } : {}),
          ...(everyDays ? { everyDays } : {}),
        };
        proposals.push(proposal);
        return resultFor(proposal);
      },
    }),

    propose_complete_reminder: tool({
      description:
        "Propose marking a maintenance reminder's job as done. It writes the maintenance to the history and starts the reminder counting again.",
      inputSchema: z.object({
        rig: rigField,
        reminder: z
          .string()
          .min(1)
          .describe("The reminder's job, such as diff oil."),
      }),
      execute: ({ rig, reminder }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const match = findByName(
          vehicle.reminders.map((r) => ({ ...r, name: r.title })),
          reminder,
        );
        if (!match) {
          return {
            error: `${vehicle.name} has no reminder matching "${reminder}". Its reminders: ${vehicle.reminders.map((r) => r.title).join(", ") || "none"}. Use propose_log_entry for maintenance with no reminder.`,
          };
        }
        proposals.push({
          kind: "complete_reminder",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          reminderId: match.id,
          title: match.title,
        });
        return { result: awaiting };
      },
    }),

    propose_fit_spare: tool({
      description:
        "Propose fitting a spare from the parts bin to a rig. It replaces the rig's current part of the same kind.",
      inputSchema: z.object({
        rig: rigField,
        spare: z.string().min(1).describe("The spare's name or its kind."),
      }),
      execute: ({ rig, spare }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        const spares = data.items.filter((item) => item.kind === "spare");
        const wanted = spare.trim().toLowerCase();
        const match =
          findByName(
            spares.map((item) => ({ ...item, name: partLabel(item) })),
            spare,
          ) ??
          findByName(spares, spare) ??
          spares.find((item) => item.slot === wanted);
        if (!match) {
          return {
            error: `No spare matches "${spare}". Parts bin: ${spares.map(spareLine).join("; ") || "empty"}.`,
          };
        }
        proposals.push({
          kind: "fit_spare",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          itemId: match.id,
          name: partLabel(match),
          slot: match.slot ?? "part",
        });
        return { result: awaiting };
      },
    }),
  };
}
