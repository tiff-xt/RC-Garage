"use client";

import type { GarageService } from "@rc-garage/core";
import { useSyncExternalStore } from "react";
import { getGarageStore, type GarageSnapshot } from "./garage-store";

const subscribe = (listener: () => void) =>
  getGarageStore().subscribe(listener);
const getSnapshot = () => getGarageStore().getSnapshot();
const getServerSnapshot = () => null;

/**
 * The current garage, re-rendering whenever it changes. Returns null on the
 * server and during hydration, because the data only exists in the browser.
 */
export function useGarage(): GarageSnapshot | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** The service for making changes. Call from event handlers only. */
export function garageService(): GarageService {
  return getGarageStore().service;
}

/** Deletes everything in the guest garage. Call from event handlers only. */
export function clearGarage(): void {
  getGarageStore().clear();
}
