import {
  createGarageService,
  emptyGarageData,
  garageDataSchema,
  GUEST_OWNER_ID,
  MemoryGarageRepository,
  type GarageData,
  type GarageService,
} from "@rc-fleets/core";
import {
  createLocalFirstRepository,
  RemoteGarageRepository,
  SaveError,
  type GarageBackend,
  type GarageOp,
} from "@rc-fleets/db";
import { createSupabaseBackend } from "@rc-fleets/db/supabase";
import { ZodError } from "zod";
import {
  readCachedGarage,
  readOutbox,
  writeCachedGarage,
  writeOutbox,
} from "./garage-cache";
import { deletePhotoFilesForVehicle } from "./photos";
import type { Session } from "./session";
import { getSupabase } from "./supabase";

/*
 * Where the garage lives. A guest's garage is kept in this browser's
 * localStorage. A signed-in person's garage is kept in the database and
 * mirrored in memory. Screens see both through the same snapshot shape and
 * the same service, so they never need to know which one is in use.
 */

export interface GarageSnapshot {
  data: GarageData;
  /** Owner of everything in `data`: the guest id, or the signed-in user id. */
  ownerId: string;
  mode: "guest" | "account";
  /** True when the last save did not reach storage. */
  saveFailed: boolean;
  /** True when the garage could not be loaded from the database. */
  loadFailed: boolean;
  /** True when stored guest data could not be read and a fresh garage was started. */
  startedFresh: boolean;
  /**
   * Set only when offline sync is on. True while the database cannot be
   * reached and the garage shown is the copy saved in this browser.
   */
  offline?: boolean;
  /** Changes made here that have not reached the database yet. */
  pendingChanges?: number;
}

export interface GarageStore {
  readonly service: GarageService;
  subscribe: (listener: () => void) => () => void;
  /** Null until the garage has been loaded. */
  getSnapshot: () => GarageSnapshot | null;
  /** Deletes every rig and all history in this garage. */
  clear(): Promise<void>;
}

abstract class BaseStore {
  private readonly listeners = new Set<() => void>();
  protected snapshot: GarageSnapshot | null = null;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GarageSnapshot | null => this.snapshot;

  protected publish(snapshot: GarageSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener();
  }
}

// Guest mode

// The "rc-garage" prefix is the app's earlier name. It is kept so that
// what people already have saved in their browser keeps working.
const STORAGE_KEY = "rc-garage:guest:v1";
const UNREADABLE_KEY = `${STORAGE_KEY}:unreadable`;

function loadGuestData(): { data: GarageData; startedFresh: boolean } {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage is blocked, for example in some private browsing modes.
    return { data: emptyGarageData(), startedFresh: false };
  }
  if (raw === null) return { data: emptyGarageData(), startedFresh: false };

  try {
    const parsed = garageDataSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { data: parsed.data, startedFresh: false };
  } catch {
    // Fall through to the recovery path below.
  }

  // Keep the unreadable copy rather than overwriting it, so it can be rescued.
  try {
    window.localStorage.setItem(UNREADABLE_KEY, raw);
  } catch {
    // Nothing more can be done here.
  }
  return { data: emptyGarageData(), startedFresh: true };
}

function saveGuestData(data: GarageData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

class GuestGarageStore extends BaseStore implements GarageStore {
  readonly service: GarageService;
  private readonly repo: MemoryGarageRepository;

  constructor() {
    super();
    const loaded = loadGuestData();
    const base = {
      ownerId: GUEST_OWNER_ID,
      mode: "guest" as const,
      loadFailed: false,
      startedFresh: loaded.startedFresh,
    };
    this.snapshot = { ...base, data: loaded.data, saveFailed: false };
    this.repo = new MemoryGarageRepository(loaded.data, {
      onChange: (data) => {
        this.publish({ ...base, data, saveFailed: !saveGuestData(data) });
      },
    });
    this.service = createGarageService(this.repo);

    // Pick up changes made in another tab.
    window.addEventListener("storage", (event) => {
      if (event.key !== STORAGE_KEY) return;
      const next = loadGuestData();
      this.repo.replaceData(next.data, { silent: true });
      this.publish({ ...base, data: next.data, saveFailed: false });
    });
  }

  clear(): Promise<void> {
    this.repo.replaceData(emptyGarageData());
    return Promise.resolve();
  }
}

// Signed in

/** Service methods that only read, so nothing needs reloading after them. */
const readOnlyMethods = new Set<string>([
  "listVehicles",
  "getHistory",
  "getVehicleProfile",
  "getAllHistory",
  "exportGarage",
]);

/** Wraps a service so the in-memory copy is reloaded after every change. */
function reloadAfterChanges(
  service: GarageService,
  reload: () => Promise<void>,
  onFailure: () => void,
): GarageService {
  const wrapped: Record<string, unknown> = { ...service };
  for (const [name, method] of Object.entries(service)) {
    if (readOnlyMethods.has(name)) continue;
    const original = method as (...args: unknown[]) => Promise<unknown>;
    wrapped[name] = async (...args: unknown[]) => {
      let result: unknown;
      try {
        result = await original(...args);
      } catch (error) {
        // Validation problems are the form's to explain. Anything else
        // means the change did not reach the database.
        if (!(error instanceof ZodError)) onFailure();
        throw error;
      }
      await reload();
      return result;
    };
  }
  return wrapped as GarageService;
}

class AccountGarageStore extends BaseStore implements GarageStore {
  readonly service: GarageService;
  private readonly repo: RemoteGarageRepository;
  private readonly plainService: GarageService;

  constructor(private readonly userId: string) {
    super();
    const supabase = getSupabase();
    if (!supabase) throw new Error("Supabase is not configured.");
    this.repo = new RemoteGarageRepository(createSupabaseBackend(supabase));
    this.plainService = createGarageService(this.repo);
    this.service = reloadAfterChanges(
      this.plainService,
      () => this.reload(),
      () => {
        if (this.snapshot) this.publish({ ...this.snapshot, saveFailed: true });
      },
    );
    void this.reload();
  }

  private async reload(): Promise<void> {
    const base = {
      ownerId: this.userId,
      mode: "account" as const,
      saveFailed: false,
      startedFresh: false,
    };
    try {
      this.publish({
        ...base,
        data: await this.repo.loadAll(),
        loadFailed: false,
      });
    } catch {
      // Keep showing what was last loaded, and flag the problem.
      this.publish({
        ...base,
        data: this.snapshot?.data ?? emptyGarageData(),
        loadFailed: true,
      });
    }
  }

  async clear(): Promise<void> {
    const vehicles = this.snapshot?.data.vehicles ?? [];
    for (const vehicle of vehicles) {
      await deletePhotoFilesForVehicle(vehicle.id);
      await this.plainService.deleteVehicle(vehicle.id);
    }
    for (const item of this.snapshot?.data.items ?? []) {
      await this.plainService.deleteItem(item.id);
    }
    await this.plainService.clearGearHistory(this.userId);
    await this.reload();
  }
}

// Signed in, with offline sync

/**
 * A signed-in person's garage, kept in this browser and synced with the
 * database in the background.
 *
 * The screens read and change a local copy, so nothing waits for the
 * network and everything works with no signal. Each change is also queued
 * as the exact batch the database needs, saved in the browser, and sent in
 * order when there is a connection. Once the queue is empty the local copy
 * is refreshed from the database, which stays the source of truth.
 *
 * Used only when NEXT_PUBLIC_OFFLINE_SYNC is "on".
 */
class SyncedAccountStore extends BaseStore implements GarageStore {
  readonly service: GarageService;
  private readonly backend: GarageBackend;
  private readonly remote: RemoteGarageRepository;
  private readonly local: MemoryGarageRepository;
  private outbox: GarageOp[][];
  /** Goes up with every local change, to spot changes made mid-refresh. */
  private version = 0;
  private syncing = false;
  private syncAgain = false;
  private offline = false;
  private rejected = false;
  private loaded: boolean;
  private retryTimer: number | undefined;

  constructor(private readonly userId: string) {
    super();
    const supabase = getSupabase();
    if (!supabase) throw new Error("Supabase is not configured.");
    this.backend = createSupabaseBackend(supabase);
    this.remote = new RemoteGarageRepository(this.backend);

    const cached = readCachedGarage(userId);
    this.outbox = readOutbox(userId);
    this.loaded = cached !== null;
    this.local = new MemoryGarageRepository(cached ?? emptyGarageData(), {
      onChange: (data) => {
        this.version += 1;
        writeCachedGarage(this.userId, data);
        this.publishData(data);
      },
    });
    this.service = createGarageService(
      createLocalFirstRepository(this.local, (ops) => {
        this.outbox.push(ops);
        // If the browser cannot store the waiting change, say so: closing
        // the page before it is sent would lose it.
        if (!writeOutbox(this.userId, this.outbox)) this.rejected = true;
        this.publishData(this.local.getData());
        void this.sync();
      }),
    );
    // Show the saved copy straight away, then catch up with the database.
    if (cached) this.publishData(cached);

    window.addEventListener("online", () => void this.sync());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void this.sync();
    });
    void this.sync();
  }

  private publishData(data: GarageData, loadFailed = false): void {
    this.publish({
      data,
      ownerId: this.userId,
      mode: "account",
      saveFailed: this.rejected,
      loadFailed,
      startedFresh: false,
      offline: this.offline,
      pendingChanges: this.outbox.length,
    });
  }

  /** Notes that the database is out of reach, and tries again in a while. */
  private wentOffline(): void {
    this.offline = true;
    // With a saved copy this is just being offline. Without one there is
    // nothing to show, which is a failed load.
    this.publishData(this.local.getData(), !this.loaded);
    // The browser's "online" event is not reliable on a weak signal.
    window.clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => void this.sync(), 30_000);
  }

  /** Sends waiting changes in order, then refreshes from the database. */
  private async sync(): Promise<void> {
    if (this.syncing) {
      this.syncAgain = true;
      return;
    }
    this.syncing = true;
    try {
      while (this.outbox.length > 0) {
        const batch = this.outbox[0];
        if (!batch) break;
        try {
          await this.backend.applyOps(batch);
        } catch (error) {
          if (error instanceof SaveError && !error.retryable) {
            // The database refused this change, and would again. Drop it,
            // say so, and let the refresh below put the screen right.
            this.rejected = true;
          } else {
            this.wentOffline();
            return;
          }
        }
        this.outbox.shift();
        writeOutbox(this.userId, this.outbox);
      }

      const versionAtStart = this.version;
      let fresh: GarageData;
      try {
        fresh = await this.remote.loadAll();
      } catch {
        this.wentOffline();
        return;
      }
      this.offline = false;
      // A change made while the refresh was in flight is newer than what
      // came back. Keep the local copy and let the next round catch up.
      if (this.version === versionAtStart && this.outbox.length === 0) {
        this.loaded = true;
        this.local.replaceData(fresh, { silent: true });
        writeCachedGarage(this.userId, fresh);
        this.publishData(fresh);
      } else {
        this.publishData(this.local.getData());
        this.syncAgain = true;
      }
    } finally {
      this.syncing = false;
      if (this.syncAgain && !this.offline) {
        this.syncAgain = false;
        void this.sync();
      }
    }
  }

  async clear(): Promise<void> {
    const { vehicles, items } = this.local.getData();
    for (const vehicle of vehicles) {
      await deletePhotoFilesForVehicle(vehicle.id);
      await this.service.deleteVehicle(vehicle.id);
    }
    for (const item of items) await this.service.deleteItem(item.id);
    await this.service.clearGearHistory(this.userId);
  }
}

/** Whether signed-in garages are kept in the browser and synced. */
const offlineSync = process.env.NEXT_PUBLIC_OFFLINE_SYNC === "on";

// Choosing between them

let guestStore: GuestGarageStore | undefined;
let accountStore: { userId: string; store: GarageStore } | undefined;
let currentStore: GarageStore | undefined;

/** The guest garage kept in this browser. Browser only. */
export function getGuestStore(): GarageStore {
  return (guestStore ??= new GuestGarageStore());
}

/** The store for whoever is using the app, or null while that is unknown. */
export function storeFor(session: Session): GarageStore | null {
  if (session.status === "loading") return null;
  if (session.status === "guest") {
    accountStore = undefined;
    currentStore = getGuestStore();
    return currentStore;
  }
  if (accountStore?.userId !== session.userId) {
    accountStore = {
      userId: session.userId,
      store: offlineSync
        ? new SyncedAccountStore(session.userId)
        : new AccountGarageStore(session.userId),
    };
  }
  currentStore = accountStore.store;
  return currentStore;
}

/** The store most recently chosen by `storeFor`. For event handlers. */
export function getCurrentStore(): GarageStore {
  return currentStore ?? getGuestStore();
}
