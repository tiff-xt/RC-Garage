import { garageDataSchema, type GarageData } from "@rc-fleets/core";
import type { GarageOp } from "@rc-fleets/db";
import { z } from "zod";

/*
 * What a signed-in person's browser keeps so their garage opens and can be
 * changed with no signal: a copy of the garage as last seen, and the changes
 * that have not reached the database yet.
 */

const CACHE_PREFIX = "rc-fleets:garage:v1:";
const OUTBOX_PREFIX = "rc-fleets:outbox:v1:";

const outboxSchema = z.array(
  z.array(
    z.object({ op: z.string(), data: z.record(z.string(), z.unknown()) }),
  ),
);

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The garage as this browser last saw it, or null if there is no usable copy. */
export function readCachedGarage(userId: string): GarageData | null {
  const parsed = garageDataSchema.safeParse(read(CACHE_PREFIX + userId));
  return parsed.success ? parsed.data : null;
}

export function writeCachedGarage(userId: string, data: GarageData): void {
  write(CACHE_PREFIX + userId, data);
}

/** Changes waiting to be sent, oldest first. */
export function readOutbox(userId: string): GarageOp[][] {
  const parsed = outboxSchema.safeParse(read(OUTBOX_PREFIX + userId));
  return parsed.success ? (parsed.data as GarageOp[][]) : [];
}

/** Returns false if the browser refused to store the waiting changes. */
export function writeOutbox(userId: string, batches: GarageOp[][]): boolean {
  if (batches.length > 0) return write(OUTBOX_PREFIX + userId, batches);
  try {
    window.localStorage.removeItem(OUTBOX_PREFIX + userId);
  } catch {
    // Nothing more can be done here.
  }
  return true;
}

/**
 * Removes every saved garage copy from this browser, for signing out on a
 * shared device. Changes still waiting to be sent are kept, so they are not
 * lost: they go up the next time that person signs in here.
 */
export function clearCachedGarages(): void {
  try {
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(CACHE_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    // Storage is blocked. There is nothing saved to remove.
  }
}
