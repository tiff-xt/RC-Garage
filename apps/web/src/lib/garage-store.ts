import {
  createGarageService,
  emptyGarageData,
  garageDataSchema,
  MemoryGarageRepository,
  type GarageData,
  type GarageService,
} from "@rc-garage/core";

/**
 * Guest-mode storage. The whole garage lives in this browser's localStorage,
 * which costs nothing to run and needs no account. When sign-in exists, a
 * signed-in person gets a repository backed by the database instead, and
 * this one is what gets imported into their new account.
 */

const STORAGE_KEY = "rc-garage:guest:v1";
const UNREADABLE_KEY = `${STORAGE_KEY}:unreadable`;

export interface GarageSnapshot {
  data: GarageData;
  /** True when the last save did not reach the browser's storage. */
  saveFailed: boolean;
  /** True when stored data could not be read and a fresh garage was started. */
  startedFresh: boolean;
}

function load(): { data: GarageData; startedFresh: boolean } {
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

function save(data: GarageData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

class GarageStore {
  readonly service: GarageService;
  private readonly repo: MemoryGarageRepository;
  private readonly listeners = new Set<() => void>();
  private snapshot: GarageSnapshot;

  constructor() {
    const loaded = load();
    this.snapshot = { ...loaded, saveFailed: false };
    this.repo = new MemoryGarageRepository(loaded.data, {
      onChange: (data) => {
        this.publish({ ...this.snapshot, data, saveFailed: !save(data) });
      },
    });
    this.service = createGarageService(this.repo);

    // Pick up changes made in another tab.
    window.addEventListener("storage", (event) => {
      if (event.key !== STORAGE_KEY) return;
      const next = load();
      this.repo.replaceData(next.data, { silent: true });
      this.publish({ ...this.snapshot, data: next.data });
    });
  }

  /** Wipes the guest garage from this browser. */
  clear(): void {
    this.repo.replaceData(emptyGarageData());
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GarageSnapshot => this.snapshot;

  private publish(snapshot: GarageSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener();
  }
}

let store: GarageStore | undefined;

/** The single store for this tab. Browser only. */
export function getGarageStore(): GarageStore {
  return (store ??= new GarageStore());
}
