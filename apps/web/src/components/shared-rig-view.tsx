"use client";

import { brand, partLabel, type VehicleEvent } from "@rc-fleets/core";
import {
  Button,
  buttonStyles,
  Card,
  Dialog,
  DisplayHeading,
  SectionHeading,
  Skeleton,
} from "@rc-fleets/ui";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { formatDate } from "@/lib/dates";
import {
  fetchSharedRig,
  signSharedPhotos,
  type SharedPhoto,
  type SharedRig,
} from "@/lib/shared-rig";
import { getSupabase } from "@/lib/supabase";
import { vehicleTypeIcons, vehicleTypeLabels } from "@/lib/vehicle-types";
import { HistoryList } from "./history-list";

type Loaded =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "ready"; rig: SharedRig; photos: SharedPhoto[] };

/** The history list wants full entries. A shared rig carries the public part. */
function toEntries(rig: SharedRig): VehicleEvent[] {
  return (rig.history ?? []).map((entry) => ({
    id: entry.id,
    vehicleId: "",
    type: entry.type,
    summary: entry.summary,
    detail: entry.detail,
    before: entry.before,
    after: entry.after,
    source: "manual",
    occurredAt: entry.occurred_at,
    recordedAt: entry.occurred_at,
    editedAt: null,
  }));
}

/** Shown under every shared rig, and when a link no longer works. */
function Invitation() {
  return (
    <Card className="flex flex-col items-start gap-4">
      <SectionHeading>Keep a log like this for your own rigs</SectionHeading>
      <p className="max-w-prose text-fg-muted">
        {brand.name} tracks every part, spec and wrench turn on your cars,
        trucks, crawlers, drones, planes and boats. Free to use.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className={buttonStyles()}>
          Start your garage
        </Link>
        <Link href="/garage" className={buttonStyles({ variant: "ghost" })}>
          Try it without an account
        </Link>
      </div>
    </Card>
  );
}

/** A rig as its owner shared it: read-only, for anyone with the link. */
export function SharedRigView({ token }: { token: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [viewing, setViewing] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabase();
    const load = async (): Promise<Loaded> => {
      if (!supabase) return { state: "missing" };
      const rig = await fetchSharedRig(supabase, token);
      if (!rig) return { state: "missing" };
      const photos = await signSharedPhotos(supabase, rig.photos);
      track("Shared Rig Viewed", {
        hasPhotos: photos.length > 0,
        hasHistory: rig.history !== null,
      });
      return { state: "ready", rig, photos };
    };
    load().then(
      (result) => {
        if (!cancelled) setLoaded(result);
      },
      () => {
        if (!cancelled) setLoaded({ state: "missing" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loaded.state === "loading") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <p role="status" className="sr-only">
          Loading the rig
        </p>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-32 rounded-card" />
      </div>
    );
  }

  if (loaded.state === "missing") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-8">
        <div className="flex flex-col gap-3">
          <DisplayHeading>This rig is not shared</DisplayHeading>
          <p className="text-fg-muted">
            The link may be mistyped, or its owner has stopped sharing it. Ask
            them for a new link.
          </p>
        </div>
        <Invitation />
      </div>
    );
  }

  const { rig, photos } = loaded;
  const TypeIcon = vehicleTypeIcons[rig.type];
  const makeModel = [rig.make, rig.model].filter(Boolean).join(" ");
  const specs = Object.entries(rig.specs);
  const current = viewing === null ? undefined : photos[viewing];
  const step = (by: number) => {
    setViewing((index) =>
      index === null ? null : (index + by + photos.length) % photos.length,
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="relative overflow-hidden rounded-card border border-border bg-surface shadow-card">
        <div aria-hidden className="hazard h-1.5" />
        <TypeIcon
          aria-hidden
          stroke={1}
          className="pointer-events-none absolute right-4 -bottom-6 size-56 text-fg opacity-[0.05]"
        />
        <div className="relative flex flex-col gap-2 p-6 sm:p-8">
          <p className="flex items-center gap-2 text-sm font-semibold text-fg-muted">
            <TypeIcon aria-hidden className="size-5" />
            <span>
              {vehicleTypeLabels[rig.type]}
              {makeModel ? `, ${makeModel}` : ""}
            </span>
          </p>
          <DisplayHeading className="text-5xl break-words sm:text-7xl">
            {rig.name}
          </DisplayHeading>
          <p className="text-fg-muted">Shared from an {brand.name} garage.</p>
        </div>
      </div>

      {photos.length > 0 ? (
        <Card className="flex flex-col gap-4">
          <SectionHeading>Photos</SectionHeading>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {photos.map((photo, index) => (
              <li key={photo.url}>
                <button
                  type="button"
                  onClick={() => {
                    setViewing(index);
                  }}
                  aria-label={`View photo ${index + 1} of ${photos.length}`}
                  className="block aspect-square w-full overflow-hidden rounded-control bg-surface-raised transition-transform duration-150 hover:scale-[1.03]"
                >
                  {/* Short-lived links cannot go through the image optimiser. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <Card className="flex flex-col gap-4">
            <SectionHeading>Current parts</SectionHeading>
            {rig.parts.length === 0 ? (
              <p className="text-fg-muted">No parts listed.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {rig.parts.map((part) => (
                  <li
                    key={`${part.slot} ${part.name}`}
                    className="flex min-w-0 flex-col rounded-control bg-surface-raised/60 px-4 py-2.5"
                  >
                    <span className="text-sm text-fg-muted capitalize">
                      {part.slot}
                    </span>
                    <span className="font-semibold break-words">
                      {partLabel({
                        name: part.name,
                        brand: part.brand ?? null,
                      })}
                    </span>
                    <span className="text-sm text-fg-muted">
                      Since{" "}
                      <time dateTime={part.installed_at}>
                        {formatDate(part.installed_at)}
                      </time>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {specs.length > 0 ? (
            <Card className="flex flex-col gap-4">
              <SectionHeading>Specs</SectionHeading>
              <dl className="grid grid-cols-2 gap-2">
                {specs.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex min-w-0 flex-col rounded-control bg-surface-raised/60 px-4 py-2.5"
                  >
                    <dt className="text-sm break-words text-fg-muted">
                      {label}
                    </dt>
                    <dd className="font-semibold break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
        </div>

        {rig.history ? (
          <Card className="flex flex-col gap-6">
            <SectionHeading>History</SectionHeading>
            <HistoryList
              entries={toEntries(rig)}
              emptyMessage="No history yet."
            />
          </Card>
        ) : null}
      </div>

      <Invitation />

      <Dialog
        open={current !== undefined}
        onClose={() => {
          setViewing(null);
        }}
        title={
          viewing === null
            ? rig.name
            : `${rig.name}, photo ${viewing + 1} of ${photos.length}`
        }
        className="max-w-3xl"
      >
        {current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt={`${rig.name}, ${(viewing ?? 0) + 1} of ${photos.length}`}
              width={current.width}
              height={current.height}
              className="max-h-[65dvh] w-full rounded-control object-contain"
            />
            {photos.length > 1 ? (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="w-11 px-0"
                  aria-label="Previous photo"
                  onClick={() => {
                    step(-1);
                  }}
                >
                  <IconChevronLeft aria-hidden className="size-5" />
                </Button>
                <Button
                  variant="secondary"
                  className="w-11 px-0"
                  aria-label="Next photo"
                  onClick={() => {
                    step(1);
                  }}
                >
                  <IconChevronRight aria-hidden className="size-5" />
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </div>
  );
}
