import {
  createGarageService,
  emptyGarageData,
  garageDataSchema,
  GUEST_OWNER_ID,
  MemoryGarageRepository,
  type GarageData,
  type GarageService,
} from "@rc-fleets/core";
import { RemoteGarageRepository } from "@rc-fleets/db";
import { createSupabaseBackend } from "@rc-fleets/db/supabase";
import { ZodError } from "zod";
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
    await this.reload();
  }
}

// Choosing between them

let guestStore: GuestGarageStore | undefined;
let accountStore: { userId: string; store: AccountGarageStore } | undefined;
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
      store: new AccountGarageStore(session.userId),
    };
  }
  currentStore = accountStore.store;
  return currentStore;
}

/** The store most recently chosen by `storeFor`. For event handlers. */
export function getCurrentStore(): GarageStore {
  return currentStore ?? getGuestStore();
}
