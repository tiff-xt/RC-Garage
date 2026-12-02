import "server-only";
import {
  createGarageService,
  DEMO_OWNER_ID,
  demoGarageData,
  MemoryGarageRepository,
  type GarageService,
} from "@rc-garage/core";

// Kept on globalThis so the in-memory data survives hot reloads in dev.
const globalForGarage = globalThis as typeof globalThis & {
  __rcGarageService?: GarageService;
};

/**
 * The garage service for server code. Today it sits on in-memory sample data.
 * When Supabase is connected, swap the repository here and nothing else in
 * the app needs to change.
 */
export const garage: GarageService = (globalForGarage.__rcGarageService ??=
  createGarageService(new MemoryGarageRepository(demoGarageData)));

/** Stand-in for the signed-in user until auth exists. */
export function getCurrentOwnerId(): string {
  return DEMO_OWNER_ID;
}
