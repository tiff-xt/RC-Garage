"use client";

import type { GarageService } from "@rc-fleets/core";
import { useSyncExternalStore } from "react";
import { track } from "./analytics";
import {
  getCurrentStore,
  getGuestStore,
  storeFor,
  type GarageSnapshot,
} from "./garage-store";
import { useSession } from "./session";

const noSubscription = () => () => undefined;
const noSnapshot = () => null;

/**
 * The current garage, re-rendering whenever it changes. Returns null on the
 * server, during hydration, and until the garage has loaded.
 */
export function useGarage(): GarageSnapshot | null {
  const session = useSession();
  const store = storeFor(session);
  return useSyncExternalStore(
    store ? store.subscribe : noSubscription,
    store ? store.getSnapshot : noSnapshot,
    noSnapshot,
  );
}

const subscribeGuest = (listener: () => void) =>
  getGuestStore().subscribe(listener);
const getGuestSnapshot = () => getGuestStore().getSnapshot();

/**
 * The garage saved in this browser from guest mode, whoever is signed in.
 * Used to offer moving it into an account.
 */
export function useGuestGarage(): GarageSnapshot | null {
  return useSyncExternalStore(subscribeGuest, getGuestSnapshot, noSnapshot);
}

/**
 * Wraps the service so that each change is counted for analytics. Counting
 * here, in one place, covers changes made from forms and from chat alike.
 * Only fixed labels are recorded, never what the person typed.
 */
function counted(service: GarageService): GarageService {
  return {
    ...service,
    async createVehicle(input) {
      const vehicle = await service.createVehicle(input);
      track("Rig Created", { type: vehicle.type });
      return vehicle;
    },
    async updateVehicle(input) {
      const vehicle = await service.updateVehicle(input);
      track("Rig Updated");
      return vehicle;
    },
    async setFavorite(input) {
      const vehicle = await service.setFavorite(input);
      track("Rig Favorited", { favorite: input.favorite });
      return vehicle;
    },
    async duplicateVehicle(input) {
      const vehicle = await service.duplicateVehicle(input);
      track("Rig Duplicated");
      return vehicle;
    },
    async deleteVehicle(id) {
      await service.deleteVehicle(id);
      track("Rig Deleted");
    },
    async installPart(input) {
      const result = await service.installPart(input);
      track("Part Installed", {
        source: input.source ?? "manual",
        hasBrand: Boolean(input.brand?.trim()),
        hasPrice: input.price !== undefined && input.price !== "",
      });
      return result;
    },
    async removePart(input) {
      const result = await service.removePart(input);
      track("Part Removed", {
        source: input.source ?? "manual",
        kept: Boolean(input.keep),
      });
      return result;
    },
    async addSpare(input) {
      const result = await service.addSpare(input);
      track("Spare Added");
      return result;
    },
    async fitSpare(input) {
      const result = await service.fitSpare(input);
      track("Spare Fitted");
      return result;
    },
    async addNote(input) {
      const result = await service.addNote(input);
      track("Entry Added", {
        kind: input.type ?? "note",
        source: input.source ?? "manual",
      });
      return result;
    },
    async logRun(input) {
      const result = await service.logRun(input);
      track("Run Logged", {
        source: input.source ?? "manual",
        batteries: input.batteryIds?.length ?? 0,
      });
      return result;
    },
    async addBattery(input) {
      const result = await service.addBattery(input);
      track("Battery Added");
      return result;
    },
    async addBatteryCycle(id) {
      const result = await service.addBatteryCycle(id);
      track("Battery Cycle Added");
      return result;
    },
    async addReminder(input) {
      const result = await service.addReminder(input);
      track("Reminder Added", {
        by:
          input.everyRuns && input.everyDays
            ? "both"
            : input.everyRuns
              ? "runs"
              : "days",
      });
      return result;
    },
    async deleteReminder(input) {
      await service.deleteReminder(input);
      track("Reminder Deleted");
    },
    async addTodo(input) {
      const result = await service.addTodo(input);
      track("Todo Added");
      return result;
    },
    async toggleTodo(input) {
      const result = await service.toggleTodo(input);
      track("Todo Ticked", { done: result.done });
      return result;
    },
    async updateEntry(input) {
      const result = await service.updateEntry(input);
      track("Entry Edited");
      return result;
    },
    async deleteEntry(id) {
      await service.deleteEntry(id);
      track("Entry Deleted");
    },
  };
}

let wrapped: { from: GarageService; to: GarageService } | undefined;

/** The service for making changes. Call from event handlers only. */
export function garageService(): GarageService {
  const service = getCurrentStore().service;
  if (wrapped?.from !== service) {
    wrapped = { from: service, to: counted(service) };
  }
  return wrapped.to;
}

/** Deletes everything in the current garage. Call from event handlers only. */
export function clearGarage(): Promise<void> {
  return getCurrentStore().clear();
}

/** Empties the guest garage in this browser. Call from event handlers only. */
export function clearGuestGarage(): Promise<void> {
  return getGuestStore().clear();
}
