import {
  partLabel,
  selectProfile,
  type GarageData,
  type Vehicle,
} from "@rc-fleets/core";
import { tool } from "ai";
import { z } from "zod";
import type { ChatProposal } from "./chat-types";

/*
 * The assistant's instructions and tools. This runs on the server only.
 *
 * The assistant can read a person's garage but never changes it. When it
 * wants to log something it calls a "propose" tool, which records the
 * change on the reply. The app then shows the person a card to confirm or
 * dismiss. History entries the app writes cannot be deleted, so a misread
 * message must not be able to write one on its own.
 */

function describeRig(data: GarageData, vehicle: Vehicle): string {
  const profile = selectProfile(data, vehicle.id);
  const parts =
    profile?.components
      .map((component) => `${component.slot}: ${partLabel(component)}`)
      .join("; ") ?? "";
  const makeModel = [vehicle.make, vehicle.model].filter(Boolean).join(" ");
  const sold = vehicle.soldOn ? `, sold on ${vehicle.soldOn}` : "";
  return [
    `- ${vehicle.name} (${vehicle.type}${makeModel ? `, ${makeModel}` : ""}${sold})`,
    parts ? `  Fitted now: ${parts}` : "  No parts logged",
  ].join("\n");
}

function describeFocusRig(data: GarageData, vehicle: Vehicle): string {
  const profile = selectProfile(data, vehicle.id);
  const specs = Object.entries(vehicle.specs)
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");
  const history = (profile?.history ?? [])
    .slice(0, 15)
    .map((entry) => {
      const change =
        entry.before && entry.after
          ? ` (from ${entry.before} to ${entry.after})`
          : entry.before
            ? ` (was ${entry.before})`
            : "";
      return `  ${entry.occurredAt.slice(0, 10)} ${entry.summary}${change}`;
    })
    .join("\n");
  return [
    `This conversation was opened from the page of the rig "${vehicle.name}". Unless the person names another rig, they mean this one.`,
    specs ? `Its specs: ${specs}` : "It has no specs recorded.",
    vehicle.purchasedOn ? `Bought on ${vehicle.purchasedOn}.` : "",
    vehicle.soldOn ? `Sold on ${vehicle.soldOn}.` : "",
    vehicle.notes ? `Its notes: ${vehicle.notes}` : "",
    history ? `Its most recent history, newest first:\n${history}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildSystemPrompt(
  data: GarageData,
  focus: Vehicle | null,
  today: string,
): string {
  const rigs =
    data.vehicles.length > 0
      ? data.vehicles.map((vehicle) => describeRig(data, vehicle)).join("\n")
      : "The garage is empty.";

  return `You are the assistant inside RC Fleets, an app where radio-control hobbyists keep a dated history of their rigs (cars, trucks, crawlers, drones, planes, helicopters and boats). Today is ${today}.

You do two things:
1. Answer RC hobby questions clearly and practically.
2. Help the person keep their garage up to date, and answer questions about their own rigs from the data below and the get_rig_history tool.

Rules:
- Write plain text. No markdown, no headings, no asterisks. Keep answers short unless asked for detail.
- You cannot change the garage yourself. When the person tells you about a change they made (a part installed or removed, maintenance done, something worth noting), call the matching propose tool. The app then shows them a card to confirm. Say you have prepared it for them to confirm. Never say it has been logged or saved.
- Only propose changes the person has clearly stated. If you are unsure which rig or which part they mean, ask instead of guessing.
- Only state facts about their rigs that appear in the data or in a tool result. If the garage does not have the answer, say so.
- Batteries, especially lithium ones, and electronics can cause fires and injury. Where it matters, tell the person to check the manufacturer's limits. Do not invent specifications.
- Stay on RC and this garage. Politely decline anything else.

The person's garage:
${rigs}
${focus ? `\n${describeFocusRig(data, focus)}` : ""}`;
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
) {
  const awaiting =
    "Prepared. The person now sees a card to confirm it. Tell them to confirm it, and do not say it is saved.";

  return {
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
            date: e.occurredAt.slice(0, 10),
            kind: e.type,
            summary: e.summary,
            before: e.before,
            after: e.after,
            detail: e.detail,
          })),
        };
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
        note: z.string().max(500).optional(),
      }),
      execute: ({ rig, slot, name, brand, note }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        proposals.push({
          kind: "install_part",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          slot: slot.trim().toLowerCase(),
          name: name.trim(),
          ...(brand?.trim() ? { brand: brand.trim() } : {}),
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
      }),
      execute: ({ rig, part }) => {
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
        proposals.push({
          kind: "log_entry",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          entryKind,
          summary: summary.trim(),
          ...(detail ? { detail } : {}),
        });
        return { result: awaiting };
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
        note: z.string().max(1000).optional(),
      }),
      execute: ({ rig, packs, note }) => {
        const vehicle = resolveRig(data, rig, focus);
        if (typeof vehicle === "string") return { error: vehicle };
        proposals.push({
          kind: "log_run",
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          packs,
          ...(note ? { note } : {}),
        });
        return { result: awaiting };
      },
    }),
  };
}
