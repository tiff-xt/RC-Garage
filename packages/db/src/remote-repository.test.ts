import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  createGarageService,
  MemoryGarageRepository,
  type GarageData,
} from "@rc-fleets/core";
import { beforeAll, describe, expect, it } from "vitest";
import { createLocalFirstRepository } from "./local-first-repository";
import {
  RemoteGarageRepository,
  type GarageBackend,
  type GarageOp,
} from "./remote-repository";

/*
 * Runs the real setup script against an in-process Postgres, then drives the
 * garage service through the repository as two different signed-in people.
 * This checks the tables, the access rules and the save function together.
 */

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";

// The parts of Supabase that the setup script relies on.
const supabaseStandIn = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role authenticated nologin;
  create role anon nologin;
  grant usage on schema public, auth to authenticated, anon;
  insert into auth.users (id) values ('${ALICE}'), ('${BOB}');

  -- A minimal stand-in for Supabase Storage's schema.
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  grant usage on schema storage to authenticated, anon;
  grant select, insert, delete on storage.objects to authenticated;
  grant select on storage.objects to anon;
`;

let db: PGlite;

/** A backend that acts as one signed-in person, or as a visitor when null. */
function backendFor(userId: string | null): GarageBackend {
  async function asUser<T>(
    run: (query: PGlite["query"]) => Promise<T>,
  ): Promise<T> {
    return db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
        userId ?? "",
      ]);
      await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
      return run(tx.query.bind(tx) as PGlite["query"]);
    });
  }

  return {
    select(table, where = {}) {
      const columns = Object.keys(where);
      const filter = columns
        .map((column, index) => `${column} = $${index + 1}`)
        .join(" and ");
      return asUser(async (query) => {
        const result = await query(
          `select * from ${table}${filter ? ` where ${filter}` : ""}`,
          Object.values(where),
        );
        return result.rows;
      });
    },
    async applyOps(ops: GarageOp[]) {
      await asUser((query) =>
        query("select apply_garage_ops($1::jsonb)", [JSON.stringify(ops)]),
      );
    },
  };
}

function serviceFor(userId: string) {
  const repo = new RemoteGarageRepository(backendFor(userId));
  return { repo, service: createGarageService(repo) };
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(supabaseStandIn);
  // The starting scripts, in order, then every migration added since. Each
  // migration is run twice, because they promise to be safe to repeat.
  for (const script of [
    "0001_init.sql",
    "0002_photos.sql",
    "0003_chat.sql",
    "0004_rig_dates.sql",
    "0005_chat_own_key.sql",
    "0006_sharing.sql",
  ]) {
    await db.exec(
      readFileSync(new URL(`../supabase/${script}`, import.meta.url), "utf8"),
    );
  }
  const migrations = new URL("../../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(migrations).sort()) {
    const sql = readFileSync(new URL(file, migrations), "utf8");
    await db.exec(sql);
    await db.exec(sql);
  }
});

/** Runs raw SQL as one signed-in person, with the access rules applied. */
/** Runs SQL as one signed-in person, or as a visitor when the id is null. */
async function sqlAs<Row = Record<string, unknown>>(
  userId: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<Row[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
      userId ?? "",
    ]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return (await tx.query<Row>(sql, params)).rows;
  });
}

describe("remote garage repository on the real database setup", () => {
  it("runs the full garage workflow for a signed-in person", async () => {
    const { repo, service } = serviceFor(ALICE);

    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "XR5",
      type: "car",
      specs: { Battery: "6S" },
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Stock ESC",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "ESC",
      name: "Max4 ESC",
      source: "chat",
    });
    await service.updateVehicle({
      vehicleId: rig.id,
      name: "XR5 Race",
      type: "car",
      specs: { Battery: "8S" },
    });
    const note = await service.addNote({
      vehicleId: rig.id,
      type: "maintenance",
      summary: "Rebult diffs",
    });
    await service.updateEntry({
      eventId: note.id,
      summary: "Rebuilt diffs",
      occurredAt: "2026-11-01T19:00:00.000Z",
    });

    const profile = await service.getVehicleProfile(rig.id);
    expect(profile?.vehicle).toMatchObject({
      name: "XR5 Race",
      ownerId: ALICE,
      specs: { Battery: "8S" },
    });
    expect(profile?.components.map((c) => c.name)).toEqual(["Max4 ESC"]);
    expect(profile?.history.map((e) => e.type).sort()).toEqual([
      "created",
      "maintenance",
      "part_installed",
      "part_installed",
      "spec_changed",
      "spec_changed",
    ]);
    const swap = profile?.history.find((e) => e.after === "Max4 ESC");
    expect(swap).toMatchObject({ before: "Stock ESC", source: "chat" });
    const edited = profile?.history.find((e) => e.id === note.id);
    expect(edited?.summary).toBe("Rebuilt diffs");
    expect(edited?.occurredAt).toBe("2026-11-01T19:00:00.000Z");
    expect(edited?.editedAt).not.toBeNull();

    const [part] = profile?.components ?? [];
    if (!part) throw new Error("expected a part");
    await service.removePart({ vehicleId: rig.id, componentId: part.id });
    await service.deleteEntry(note.id);

    const all = await repo.loadAll();
    expect(all.vehicles).toHaveLength(1);
    expect(all.components.every((c) => c.removedAt !== null)).toBe(true);
    expect(all.events.some((e) => e.id === note.id)).toBe(false);

    await service.deleteVehicle(rig.id);
    expect(await repo.loadAll()).toEqual({
      vehicles: [],
      components: [],
      events: [],
      items: [],
      gearEvents: [],
    });
  });

  it("keeps one person's garage invisible and untouchable to another", async () => {
    const alice = serviceFor(ALICE);
    const bob = serviceFor(BOB);
    const rig = await alice.service.createVehicle({
      ownerId: ALICE,
      name: "Private rig",
      type: "drone",
    });

    expect(await bob.service.listVehicles(ALICE)).toEqual([]);
    expect(await bob.service.getVehicleProfile(rig.id)).toBeNull();
    expect((await bob.repo.loadAll()).vehicles).toEqual([]);

    // Bob sends raw changes aimed at Alice's rig.
    const bobBackend = backendFor(BOB);
    await bobBackend.applyOps([
      { op: "delete_vehicle", data: { id: rig.id } },
      {
        op: "touch_vehicle",
        data: { id: rig.id, updated_at: "2030-01-01T00:00:00.000Z" },
      },
    ]);
    await expect(
      bobBackend.applyOps([
        {
          op: "insert_component",
          data: {
            id: "00000000-0000-4000-8000-0000000000c1",
            vehicle_id: rig.id,
            slot: "esc",
            name: "Planted part",
            installed_at: "2026-12-01T00:00:00.000Z",
            removed_at: null,
          },
        },
      ]),
    ).rejects.toThrow(/row-level security/);

    const profile = await alice.service.getVehicleProfile(rig.id);
    expect(profile?.vehicle.updatedAt).toBe(rig.updatedAt);
    expect(profile?.components).toEqual([]);
    await alice.service.deleteVehicle(rig.id);
  });

  it("always records the signed-in person as owner", async () => {
    const backend = backendFor(ALICE);
    const id = "00000000-0000-4000-8000-0000000000d1";
    await backend.applyOps([
      {
        op: "insert_vehicle",
        data: {
          id,
          owner_id: BOB,
          name: "Mislabelled",
          type: "boat",
          make: null,
          model: null,
          notes: null,
          specs: {},
          created_at: "2026-12-01T00:00:00.000Z",
          updated_at: "2026-12-01T00:00:00.000Z",
        },
      },
    ]);
    const repo = new RemoteGarageRepository(backend);
    expect((await repo.getVehicle(id))?.ownerId).toBe(ALICE);
    await repo.deleteVehicle(id);
  });

  it("saves a batch completely or not at all", async () => {
    const backend = backendFor(ALICE);
    const id = "00000000-0000-4000-8000-0000000000e1";
    await expect(
      backend.applyOps([
        {
          op: "insert_vehicle",
          data: {
            id,
            name: "Half saved",
            type: "car",
            make: null,
            model: null,
            notes: null,
            specs: {},
            created_at: "2026-12-01T00:00:00.000Z",
            updated_at: "2026-12-01T00:00:00.000Z",
          },
        },
        {
          op: "insert_event",
          data: { id, vehicle_id: id, type: "not_a_type" },
        },
      ]),
    ).rejects.toThrow();
    expect(await new RemoteGarageRepository(backend).getVehicle(id)).toBeNull();
  });

  it("sends nothing when the work inside a transaction fails", async () => {
    const { repo, service } = serviceFor(ALICE);
    await expect(
      service.installPart({
        vehicleId: "00000000-0000-4000-8000-0000000000f1",
        slot: "esc",
        name: "Orphan",
      }),
    ).rejects.toThrow();
    expect((await repo.loadAll()).components).toEqual([]);
  });

  it("gives visitors who are not signed in no access", async () => {
    const visitor = backendFor(null);
    await expect(visitor.select("vehicles")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      visitor.applyOps([{ op: "delete_vehicle", data: { id: ALICE } }]),
    ).rejects.toThrow(/permission denied/);
  });

  it("keeps photo records and photo files private to their owner", async () => {
    const { service } = serviceFor(ALICE);
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Photo rig",
      type: "truck",
    });
    const path = `${ALICE}/${rig.id}/one.webp`;
    const insertPhoto =
      "insert into vehicle_photos (vehicle_id, path, width, height) values ($1, $2, 1600, 1200)";
    const insertFile =
      "insert into storage.objects (bucket_id, name) values ('rig-photos', $1)";

    await sqlAs(ALICE, insertPhoto, [rig.id, path]);
    await sqlAs(ALICE, insertFile, [path]);
    expect(await sqlAs(ALICE, "select path from vehicle_photos")).toEqual([
      { path },
    ]);

    // Bob sees neither the record nor the file, and cannot add to either.
    expect(await sqlAs(BOB, "select * from vehicle_photos")).toEqual([]);
    expect(await sqlAs(BOB, "select * from storage.objects")).toEqual([]);
    await expect(
      sqlAs(BOB, insertPhoto, [rig.id, `${BOB}/${rig.id}/two.webp`]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      sqlAs(BOB, insertFile, [`${ALICE}/${rig.id}/planted.webp`]),
    ).rejects.toThrow(/row-level security/);
    await sqlAs(BOB, "delete from storage.objects");
    expect(await sqlAs(ALICE, "select name from storage.objects")).toEqual([
      { name: path },
    ]);

    // Deleting the rig removes its photo records.
    await service.deleteVehicle(rig.id);
    expect(await sqlAs(ALICE, "select * from vehicle_photos")).toEqual([]);
  });

  it("keeps chats private, and keeps a chat when its rig is deleted", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Chat rig",
      type: "car",
    });
    const thread = "00000000-0000-4000-8000-0000000000c1";
    await sqlAs(
      ALICE,
      "insert into threads (id, title, vehicle_id) values ($1, 'About the rig', $2)",
      [thread, rig.id],
    );
    const insertMessage =
      "insert into messages (thread_id, role, content, proposal, proposal_status) values ($1, 'assistant', 'Ready', $2::jsonb, $3)";
    await sqlAs(ALICE, insertMessage, [thread, '[{"kind":"x"}]', "pending"]);

    // Another person can neither read the chat nor write into it.
    expect(await sqlAs(BOB, "select * from threads")).toEqual([]);
    expect(await sqlAs(BOB, "select * from messages")).toEqual([]);
    await expect(
      sqlAs(BOB, insertMessage, [thread, null, null]),
    ).rejects.toThrow();
    // Only the three known statuses are accepted.
    await expect(
      sqlAs(ALICE, insertMessage, [thread, null, "saved"]),
    ).rejects.toThrow();

    // Messages are not marked as sent with a person's own key by default.
    expect(await sqlAs(ALICE, "select own_key from messages")).toEqual([
      { own_key: false },
    ]);
    await sqlAs(ALICE, "update messages set proposal_status = 'confirmed'");
    await service.deleteVehicle(rig.id);
    expect(
      await sqlAs(
        ALICE,
        "select vehicle_id, title from threads where id = $1",
        [thread],
      ),
    ).toEqual([{ vehicle_id: null, title: "About the rig" }]);
    expect(await sqlAs(ALICE, "select proposal_status from messages")).toEqual([
      { proposal_status: "confirmed" },
    ]);
  });

  it("saves and clears a rig's purchase and sell dates", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Dated rig",
      type: "truck",
      purchasedOn: "2024-03-05",
    });
    expect((await service.getVehicleProfile(rig.id))?.vehicle).toMatchObject({
      purchasedOn: "2024-03-05",
      soldOn: null,
    });

    await service.updateVehicle({
      vehicleId: rig.id,
      name: "Dated rig",
      type: "truck",
      purchasedOn: "",
      soldOn: "2026-11-30",
    });
    expect((await service.getVehicleProfile(rig.id))?.vehicle).toMatchObject({
      purchasedOn: null,
      soldOn: "2026-11-30",
    });

    // The database refuses a sale dated before the purchase.
    await expect(
      sqlAs(
        ALICE,
        "update vehicles set purchased_on = '2026-12-01' where id = $1",
        [rig.id],
      ),
    ).rejects.toThrow();
  });

  it("shares one rig by link, without the owner's private details", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Show rig",
      type: "truck",
      notes: "Paid cash, do not tell anyone",
      specs: { Battery: "8S" },
    });
    const other = await service.createVehicle({
      ownerId: ALICE,
      name: "Private rig",
      type: "car",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Max4 ESC",
      brand: "Hobbywing",
    });
    const path = `${ALICE}/${rig.id}/shared.webp`;
    const privatePath = `${ALICE}/${other.id}/private.webp`;
    for (const [vehicleId, file] of [
      [rig.id, path],
      [other.id, privatePath],
    ]) {
      await sqlAs(
        ALICE,
        "insert into storage.objects (bucket_id, name) values ('rig-photos', $1)",
        [file],
      );
      await sqlAs(
        ALICE,
        "insert into vehicle_photos (vehicle_id, path, width, height) values ($1, $2, 10, 10)",
        [vehicleId, file],
      );
    }
    const visitorFiles = () => sqlAs(null, "select name from storage.objects");
    expect(await visitorFiles()).toEqual([]);

    // Someone else cannot share a rig that is not theirs.
    await expect(
      sqlAs(BOB, "insert into vehicle_shares (vehicle_id) values ($1)", [
        rig.id,
      ]),
    ).rejects.toThrow();

    const [share] = await sqlAs<{ token: string }>(
      ALICE,
      "insert into vehicle_shares (vehicle_id) values ($1) returning token",
      [rig.id],
    );
    const token = share?.token ?? "";
    expect(token).toMatch(/^[0-9a-f]{32}$/);

    const view = async (value: string) =>
      (
        await sqlAs<{ rig: Record<string, unknown> | null }>(
          null,
          "select get_shared_rig($1) as rig",
          [value],
        )
      )[0]?.rig;
    const shared = await view(token);
    expect(shared).toMatchObject({
      name: "Show rig",
      type: "truck",
      specs: { Battery: "8S" },
      parts: [{ slot: "esc", name: "Max4 ESC", brand: "Hobbywing" }],
      photos: [{ path }],
    });
    expect((shared?.history as unknown[]).length).toBe(2);
    // No notes, no owner, and nothing from the other rig.
    const text = JSON.stringify(shared);
    expect(text).not.toContain("Paid cash");
    expect(text).not.toContain("owner");
    expect(text).not.toContain("Private rig");

    // A visitor can open the shared rig's photo and no other file.
    expect(await visitorFiles()).toEqual([{ name: path }]);
    // A visitor cannot read the tables, list shares, or guess with a prefix.
    await expect(sqlAs(null, "select * from vehicle_shares")).rejects.toThrow();
    await expect(sqlAs(null, "select * from vehicles")).rejects.toThrow();
    expect(await view(token.slice(0, 8))).toBeNull();
    expect(await view("")).toBeNull();
    // Another signed-in person sees no share rows either.
    expect(await sqlAs(BOB, "select * from vehicle_shares")).toEqual([]);

    await sqlAs(ALICE, "update vehicle_shares set include_history = false");
    expect((await view(token))?.history).toBeNull();

    // Turning sharing off kills the link and the photo access with it.
    await sqlAs(ALICE, "delete from vehicle_shares where vehicle_id = $1", [
      rig.id,
    ]);
    expect(await view(token)).toBeNull();
    expect(await visitorFiles()).toEqual([]);
  });

  it("takes feedback from anyone and shows it to no one", async () => {
    const send =
      "insert into feedback (kind, message, page) values ('idea', $1, '/garage')";
    await sqlAs(null, send, ["From a guest"]);
    await sqlAs(ALICE, send, ["From Alice"]);

    // Nobody can read it back, change it or delete it through the app.
    for (const who of [null, ALICE, BOB]) {
      await expect(sqlAs(who, "select * from feedback")).rejects.toThrow();
      await expect(sqlAs(who, "delete from feedback")).rejects.toThrow();
    }
    // Nobody can send feedback under someone else's account.
    await expect(
      sqlAs(
        BOB,
        "insert into feedback (kind, message, user_id) values ('bug', 'Fake', $1)",
        [ALICE],
      ),
    ).rejects.toThrow();
    await expect(sqlAs(ALICE, send, ["x"])).rejects.toThrow();

    // The owner of the project, reading in the dashboard, sees who sent what.
    const rows = await db.query<{ message: string; user_id: string | null }>(
      "select message, user_id from feedback order by created_at",
    );
    expect(rows.rows).toEqual([
      { message: "From a guest", user_id: null },
      { message: "From Alice", user_id: ALICE },
    ]);
  });

  it("saves a part's brand, and loads parts that have none", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Branded rig",
      type: "truck",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Max6",
      brand: "Hobbywing",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "motor",
      name: "Stock motor",
    });
    const parts = (await service.getVehicleProfile(rig.id))?.components ?? [];
    expect(
      parts
        .map((part) => ({ slot: part.slot, brand: part.brand }))
        .sort((a, b) => a.slot.localeCompare(b.slot)),
    ).toEqual([
      { slot: "esc", brand: "Hobbywing" },
      { slot: "motor", brand: null },
    ]);
  });

  it("stores runs and reminders, and keeps reminders when an older page saves", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Run rig",
      type: "drone",
    });
    const run = await service.logRun({ vehicleId: rig.id, packs: 3 });
    expect(run).toMatchObject({ type: "run", summary: "Flew 3 packs" });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Check props",
      everyRuns: 10,
    });
    const stored = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(stored?.reminders).toEqual([reminder]);

    // A page loaded before this change saves a rig without reminders.
    await backendFor(ALICE).applyOps([
      {
        op: "update_vehicle",
        data: {
          id: rig.id,
          name: "Run rig",
          type: "drone",
          specs: {},
          updated_at: new Date().toISOString(),
        },
      },
    ]);
    const kept = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(kept?.reminders).toHaveLength(1);

    await service.completeReminder({
      vehicleId: rig.id,
      reminderId: reminder.id,
    });
    const history = (await service.getVehicleProfile(rig.id))?.history ?? [];
    expect(history.map((e) => e.type)).toContain("maintenance");
    // Bob can see none of it.
    expect(
      await new RemoteGarageRepository(backendFor(BOB)).getVehicle(rig.id),
    ).toBeNull();
  });

  it("stores a rig's to-do list", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Todo rig",
      type: "boat",
    });
    const todo = await service.addTodo({ vehicleId: rig.id, text: "New prop" });
    await service.toggleTodo({ vehicleId: rig.id, todoId: todo.id });
    const stored = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(stored?.todos).toMatchObject([{ text: "New prop", done: true }]);
    // Reminders and to-dos are saved side by side without disturbing each other.
    await service.addReminder({
      vehicleId: rig.id,
      title: "Grease shaft",
      everyRuns: 3,
    });
    const both = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(both?.todos).toHaveLength(1);
    expect(both?.reminders).toHaveLength(1);
  });

  it("stores prices, and keeps them when an older page saves", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Priced rig",
      type: "car",
      purchasePrice: 399.5,
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "motor",
      name: "Hackmoto",
      price: 74.99,
    });
    const profile = await service.getVehicleProfile(rig.id);
    expect(profile?.vehicle.purchasePrice).toBe(399.5);
    expect(profile?.vehicle.soldPrice).toBeNull();
    expect(profile?.components[0]?.price).toBe(74.99);

    await backendFor(ALICE).applyOps([
      {
        op: "update_vehicle",
        data: {
          id: rig.id,
          name: "Priced rig",
          type: "car",
          specs: {},
          updated_at: new Date().toISOString(),
        },
      },
    ]);
    expect(
      (await service.getVehicleProfile(rig.id))?.vehicle.purchasePrice,
    ).toBe(399.5);
    // Clearing the price on purpose still works.
    const cleared = await service.updateVehicle({
      vehicleId: rig.id,
      name: "Priced rig",
      type: "car",
      purchasePrice: "",
    });
    expect(cleared.purchasePrice).toBeNull();
    expect(
      (await service.getVehicleProfile(rig.id))?.vehicle.purchasePrice,
    ).toBe(null);
  });

  it("keeps each person's parts bin private", async () => {
    const alice = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const bob = createGarageService(
      new RemoteGarageRepository(backendFor(BOB)),
    );
    const rig = await alice.createVehicle({
      ownerId: ALICE,
      name: "Bin rig",
      type: "crawler",
    });
    await alice.installPart({
      vehicleId: rig.id,
      slot: "servo",
      name: "DS3225",
      price: 29.99,
    });
    const part = (await alice.getVehicleProfile(rig.id))?.components[0];
    if (!part) throw new Error("part missing");
    await alice.removePart({
      vehicleId: rig.id,
      componentId: part.id,
      keep: true,
    });
    // The client cannot choose the owner: this one claims to be Bob's.
    const spare = await alice.addSpare({
      ownerId: BOB,
      slot: "esc",
      name: "Spare ESC",
    });

    const mine = (await alice.exportGarage(ALICE)).items;
    expect(mine.map((i) => i.name).sort()).toEqual(["DS3225", "Spare ESC"]);
    expect(mine.find((i) => i.name === "DS3225")).toMatchObject({
      origin: "Bin rig",
      price: 29.99,
      cycles: 0,
    });
    expect((await bob.exportGarage(BOB)).items).toEqual([]);
    await expect(bob.deleteItem(spare.id)).rejects.toThrow();
    // A visitor who is not signed in cannot read the table at all.
    await expect(
      sqlAs(null, "select count(*)::int as n from inventory_items"),
    ).rejects.toThrow();

    await alice.fitSpare({ itemId: spare.id, vehicleId: rig.id });
    const whole = await new RemoteGarageRepository(backendFor(ALICE)).loadAll();
    expect(whole.items.map((i) => i.name)).toEqual(["DS3225"]);
  });

  it("still loads a garage when the gear table cannot be read", async () => {
    const backend = backendFor(ALICE);
    const repo = new RemoteGarageRepository({
      ...backend,
      select: (table, where) =>
        table === "inventory_items"
          ? Promise.reject(new Error("relation does not exist"))
          : backend.select(table, where),
    });
    const data = await repo.loadAll();
    expect(data.items).toEqual([]);
    expect(data.vehicles.length).toBeGreaterThan(0);
  });

  it("stores batteries and counts their cycles on a run", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Battery rig",
      type: "plane",
    });
    const pack = await service.addBattery({
      ownerId: ALICE,
      name: "Wing pack",
      cells: 4,
      capacityMah: 2200,
      price: 32,
    });
    await service.logRun({
      vehicleId: rig.id,
      packs: 1,
      batteryIds: [pack.id],
    });
    await service.updateBattery({
      itemId: pack.id,
      name: "Wing pack",
      cells: 4,
      capacityMah: 2200,
      cycles: 1,
      price: 32,
      retired: true,
    });
    const stored = (await service.exportGarage(ALICE)).items.find(
      (item) => item.id === pack.id,
    );
    expect(stored).toMatchObject({
      kind: "battery",
      cells: 4,
      capacityMah: 2200,
      cycles: 1,
      price: 32,
    });
    expect(stored?.retiredOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("stores saved setups", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Setup rig",
      type: "car",
      specs: { Pinion: "21T" },
    });
    const saved = await service.saveSetup({ vehicleId: rig.id, name: "Base" });
    await service.updateVehicle({
      vehicleId: rig.id,
      name: "Setup rig",
      type: "car",
      specs: { Pinion: "25T" },
    });
    expect(
      await service.applySetup({ vehicleId: rig.id, setupId: saved.id }),
    ).toBe(1);
    const stored = (await service.getVehicleProfile(rig.id))?.vehicle;
    expect(stored?.specs).toEqual({ Pinion: "21T" });
    expect(stored?.setups).toMatchObject([{ name: "Base" }]);
  });

  it("local-first: recorded batches rebuild the same garage in the database", async () => {
    const CAROL = "00000000-0000-4000-8000-00000000000c";
    await db.query("insert into auth.users (id) values ($1)", [CAROL]);
    const backend = backendFor(CAROL);
    const local = new MemoryGarageRepository();
    const batches: GarageOp[][] = [];
    const service = createGarageService(
      createLocalFirstRepository(local, (ops) => batches.push(ops)),
    );

    // A day at the track with no signal: nothing reaches the database.
    const rig = await service.createVehicle({
      ownerId: CAROL,
      name: "Offline rig",
      type: "truck",
      specs: { Pinion: "18T" },
      purchasePrice: 400,
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Stock",
    });
    await service.installPart({
      vehicleId: rig.id,
      slot: "esc",
      name: "Max6",
      brand: "Hobbywing",
      price: 159.99,
      keepReplaced: true,
    });
    const pack = await service.addBattery({ ownerId: CAROL, name: "6S #1" });
    await service.logRun({
      vehicleId: rig.id,
      packs: 2,
      batteryIds: [pack.id],
    });
    const reminder = await service.addReminder({
      vehicleId: rig.id,
      title: "Diff oil",
      everyRuns: 2,
    });
    await service.completeReminder({
      vehicleId: rig.id,
      reminderId: reminder.id,
    });
    await service.addTodo({ vehicleId: rig.id, text: "Order arms" });
    await service.saveSetup({ vehicleId: rig.id, name: "Base" });
    const note = await service.addNote({ vehicleId: rig.id, summary: "Typo" });
    await service.updateEntry({
      eventId: note.id,
      summary: "Fixed",
      occurredAt: note.occurredAt,
    });
    const copy = await service.duplicateVehicle({ vehicleId: rig.id });
    await service.deleteVehicle(copy.id);
    // A change that fails validation leaves no trace in either place.
    const before = batches.length;
    await expect(
      service.installPart({ vehicleId: rig.id, slot: "", name: "" }),
    ).rejects.toThrow();
    await expect(service.deleteVehicle("missing")).rejects.toThrow();
    expect(batches).toHaveLength(before);
    expect(await new RemoteGarageRepository(backend).loadAll()).toMatchObject({
      vehicles: [],
    });

    // Back in range: the batches are sent in order.
    for (const ops of batches) await backend.applyOps(ops);

    const sortById = (data: GarageData): GarageData => ({
      vehicles: [...data.vehicles].sort((a, b) => a.id.localeCompare(b.id)),
      components: [...data.components].sort((a, b) => a.id.localeCompare(b.id)),
      events: [...data.events].sort((a, b) => a.id.localeCompare(b.id)),
      items: [...data.items].sort((a, b) => a.id.localeCompare(b.id)),
      gearEvents: [...data.gearEvents].sort((a, b) => a.id.localeCompare(b.id)),
    });
    const stored = await new RemoteGarageRepository(backend).loadAll();
    expect(sortById(stored)).toEqual(sortById(local.getData()));
    expect(stored.vehicles).toHaveLength(1);
    expect(stored.items).toHaveLength(2);
  });

  it("keeps each person's gear history private", async () => {
    const alice = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const bob = createGarageService(
      new RemoteGarageRepository(backendFor(BOB)),
    );
    const before = (await alice.exportGarage(ALICE)).gearEvents.length;
    await alice.addBattery({ ownerId: ALICE, name: "History pack" });
    const mine = (await alice.exportGarage(ALICE)).gearEvents;
    expect(mine).toHaveLength(before + 1);
    expect(mine.map((e) => e.summary)).toContain(
      "Added the battery History pack",
    );
    expect(
      (await bob.exportGarage(BOB)).gearEvents.map((e) => e.summary),
    ).not.toContain("Added the battery History pack");
    await expect(
      sqlAs(null, "select count(*)::int as n from gear_events"),
    ).rejects.toThrow();

    // Clearing removes only the caller's own.
    await bob.addBattery({ ownerId: BOB, name: "Bob pack" });
    await alice.clearGearHistory(ALICE);
    expect((await alice.exportGarage(ALICE)).gearEvents).toEqual([]);
    expect((await bob.exportGarage(BOB)).gearEvents.length).toBeGreaterThan(0);
  });

  it("stores a favourite, and keeps it when an older page saves", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const rig = await service.createVehicle({
      ownerId: ALICE,
      name: "Starred rig",
      type: "car",
    });
    await service.setFavorite({ vehicleId: rig.id, favorite: true });
    await backendFor(ALICE).applyOps([
      {
        op: "update_vehicle",
        data: {
          id: rig.id,
          name: "Starred rig",
          type: "car",
          specs: {},
          updated_at: new Date().toISOString(),
        },
      },
    ]);
    expect((await service.getVehicleProfile(rig.id))?.vehicle.favorite).toBe(
      true,
    );
    await service.setFavorite({ vehicleId: rig.id, favorite: false });
    expect((await service.getVehicleProfile(rig.id))?.vehicle.favorite).toBe(
      false,
    );
  });

  it("stores the newer gear fields, and keeps them when an older page saves", async () => {
    const service = createGarageService(
      new RemoteGarageRepository(backendFor(ALICE)),
    );
    const pack = await service.addBattery({
      ownerId: ALICE,
      name: "Detailed pack",
      cells: 6,
      cRating: 120,
      connector: "QS8",
      internalResistance: 2.75,
      purchasedOn: "2026-02-03",
    });
    const spare = await service.addSpare({
      ownerId: ALICE,
      slot: "bearings",
      name: "5x11x4",
      quantity: 10,
      partNumber: "AR610035",
    });
    const stored = async () => (await service.exportGarage(ALICE)).items;
    expect((await stored()).find((i) => i.id === pack.id)).toMatchObject({
      cRating: 120,
      connector: "QS8",
      internalResistance: 2.75,
      purchasedOn: "2026-02-03",
      quantity: 1,
    });
    expect((await stored()).find((i) => i.id === spare.id)).toMatchObject({
      quantity: 10,
      partNumber: "AR610035",
    });

    // A page loaded before this change saves the battery without the fields.
    await backendFor(ALICE).applyOps([
      {
        op: "update_item",
        data: {
          id: pack.id,
          kind: "battery",
          name: "Detailed pack",
          cells: 6,
          cycles: 4,
          updated_at: new Date().toISOString(),
        },
      },
    ]);
    expect((await stored()).find((i) => i.id === pack.id)).toMatchObject({
      cycles: 4,
      cRating: 120,
      connector: "QS8",
      internalResistance: 2.75,
    });
    // Clearing a field on purpose still works.
    await service.updateBattery({ itemId: pack.id, name: "Detailed pack" });
    expect((await stored()).find((i) => i.id === pack.id)).toMatchObject({
      connector: null,
      internalResistance: null,
      irMeasuredOn: null,
    });
  });

  it("counts chat use so that a burst cannot outrun it, and it cannot be undone", async () => {
    const DAVE = "00000000-0000-4000-8000-00000000000d";
    const ERIN = "00000000-0000-4000-8000-00000000000e";
    await db.query("insert into auth.users (id) values ($1), ($2)", [
      DAVE,
      ERIN,
    ]);
    const since = "2000-01-01T00:00:00Z";
    const used = async (who: string) =>
      (
        await sqlAs<{ used: number }>(
          who,
          "select chat_uses_since($1) as used",
          [since],
        )
      )[0]?.used;
    const claim = async (who: string) =>
      (
        await sqlAs<{ id: string }>(
          who,
          "insert into chat_usage (own_key, pending) values (false, true) returning id",
        )
      )[0]?.id;

    // Three claims at once all count straight away.
    const [first] = await Promise.all([claim(DAVE), claim(DAVE), claim(DAVE)]);
    expect(await used(DAVE)).toBe(3);
    // Answering one does not count it twice.
    await sqlAs(
      DAVE,
      "insert into chat_usage (own_key, reservation) values (false, $1)",
      [first],
    );
    expect(await used(DAVE)).toBe(3);
    // A reply on the person's own key is not counted.
    await sqlAs(DAVE, "insert into chat_usage (own_key) values (true)");
    expect(await used(DAVE)).toBe(3);

    // A claim cannot be cancelled by pointing an uncounted row at it.
    const second = await claim(DAVE);
    await sqlAs(
      DAVE,
      "insert into chat_usage (own_key, reservation) values (true, $1)",
      [second],
    );
    await sqlAs(
      DAVE,
      "insert into chat_usage (own_key, pending, reservation) values (false, true, $1)",
      [second],
    );
    expect(await used(DAVE)).toBe(5);
    await db.query("delete from chat_usage where id = $1 or reservation = $1", [
      second,
    ]);
    expect(await used(DAVE)).toBe(3);

    // A claim that never got an answer stops counting after two minutes.
    await db.query("alter table chat_usage disable trigger chat_usage_stamp");
    await db.query(
      "insert into chat_usage (owner_id, own_key, pending, created_at) values ($1, false, true, now() - interval '3 minutes')",
      [DAVE],
    );
    await db.query("alter table chat_usage enable trigger chat_usage_stamp");
    expect(await used(DAVE)).toBe(3);

    // Imports are counted the same way.
    const importsUsed = async () =>
      (await sqlAs<{ used: number }>(DAVE, "select import_uses() as used"))[0]
        ?.used;
    const held = (
      await sqlAs<{ id: string }>(
        DAVE,
        "insert into garage_imports (own_key, pending) values (false, true) returning id",
      )
    )[0]?.id;
    expect(await importsUsed()).toBe(1);
    await sqlAs(
      DAVE,
      "insert into garage_imports (own_key, rigs, reservation) values (true, 3, $1)",
      [held],
    );
    expect(await importsUsed()).toBe(1);
    await sqlAs(
      DAVE,
      "insert into garage_imports (own_key, rigs, reservation) values (false, 3, $1)",
      [held],
    );
    expect(await importsUsed()).toBe(1);

    // The count is each person's own.
    expect(await used(ERIN)).toBe(0);
    expect(await sqlAs(ERIN, "select * from chat_usage")).toEqual([]);

    // It cannot be deleted, changed, back-dated or pinned on someone else.
    await expect(sqlAs(DAVE, "delete from chat_usage")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      sqlAs(DAVE, "update chat_usage set pending = false"),
    ).rejects.toThrow(/permission denied/);
    await sqlAs(
      DAVE,
      "insert into chat_usage (own_key, created_at) values (false, '1999-01-01')",
    );
    expect(await used(DAVE)).toBe(4);
    await sqlAs(
      DAVE,
      "insert into chat_usage (own_key, owner_id) values (false, $1)",
      [ERIN],
    );
    expect(await used(ERIN)).toBe(0);
    expect(await used(DAVE)).toBe(5);
  });

  it("stops photo files piling up past the limit", async () => {
    const DAVE = "00000000-0000-4000-8000-0000000000d1";
    const ERIN = "00000000-0000-4000-8000-0000000000e1";
    await db.query("insert into auth.users (id) values ($1), ($2)", [
      DAVE,
      ERIN,
    ]);
    const insertFile =
      "insert into storage.objects (bucket_id, name) values ('rig-photos', $1)";
    await sqlAs(
      DAVE,
      `insert into storage.objects (bucket_id, name)
       select 'rig-photos', $1 || '/loose/' || n || '.webp'
       from generate_series(1, 399) n`,
      [DAVE],
    );
    await sqlAs(DAVE, insertFile, [`${DAVE}/loose/400.webp`]);
    await expect(
      sqlAs(DAVE, insertFile, [`${DAVE}/loose/401.webp`]),
    ).rejects.toThrow(/row-level security/);
    // Someone else's limit is their own.
    await sqlAs(ERIN, insertFile, [`${ERIN}/loose/1.webp`]);
  });

  it("lets a person delete their own account, and only their own", async () => {
    const FRAN = "00000000-0000-4000-8000-0000000000f1";
    const GREG = "00000000-0000-4000-8000-0000000000f2";
    await db.query("insert into auth.users (id) values ($1), ($2)", [
      FRAN,
      GREG,
    ]);
    const fran = serviceFor(FRAN).service;
    const greg = serviceFor(GREG).service;
    await fran.createVehicle({ ownerId: FRAN, name: "Going", type: "truck" });
    await greg.createVehicle({ ownerId: GREG, name: "Staying", type: "truck" });
    await sqlAs(FRAN, "insert into chat_usage (own_key) values (false)");

    // Nobody signed in can use it.
    await expect(sqlAs(null, "select delete_my_account()")).rejects.toThrow(
      /permission denied/,
    );

    await sqlAs(FRAN, "select delete_my_account()");
    const left = async (table: string, owner: string) =>
      (await db.query(`select 1 from ${table} where owner_id = $1`, [owner]))
        .rows.length;
    expect(
      (await db.query("select 1 from auth.users where id = $1", [FRAN])).rows,
    ).toEqual([]);
    expect(await left("vehicles", FRAN)).toBe(0);
    expect(await left("chat_usage", FRAN)).toBe(0);
    // The other person is untouched.
    expect(
      (await db.query("select 1 from auth.users where id = $1", [GREG])).rows,
    ).toHaveLength(1);
    expect(await left("vehicles", GREG)).toBe(1);
  });

  it("notes unlisted models for their owner only", async () => {
    const HAL = "00000000-0000-4000-8000-0000000000a1";
    const IDA = "00000000-0000-4000-8000-0000000000a2";
    await db.query("insert into auth.users (id) values ($1), ($2)", [HAL, IDA]);
    await sqlAs(
      HAL,
      "insert into model_requests (make, model, type) values ('Redcat', 'Gen 8', 'crawler')",
    );
    // A row cannot be pinned on someone else.
    await sqlAs(
      HAL,
      "insert into model_requests (owner_id, model, type) values ($1, 'X', 'car')",
      [IDA],
    );
    expect(await sqlAs(HAL, "select model from model_requests")).toHaveLength(
      2,
    );
    expect(await sqlAs(IDA, "select model from model_requests")).toEqual([]);
    await expect(
      sqlAs(
        null,
        "insert into model_requests (model, type) values ('Y', 'car')",
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(sqlAs(HAL, "delete from model_requests")).rejects.toThrow(
      /permission denied/,
    );
  });
});
