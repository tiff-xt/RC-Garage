"use client";

import type { GarageService } from "@rc-garage/core";
import { useSyncExternalStore } from "react";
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

/** The service for making changes. Call from event handlers only. */
export function garageService(): GarageService {
  return getCurrentStore().service;
}

/** Deletes everything in the current garage. Call from event handlers only. */
export function clearGarage(): Promise<void> {
  return getCurrentStore().clear();
}

/** Empties the guest garage in this browser. Call from event handlers only. */
export function clearGuestGarage(): Promise<void> {
  return getGuestStore().clear();
}
