"use client";

import {
  Button,
  buttonStyles,
  Card,
  cn,
  Dialog,
  SectionHeading,
  Skeleton,
  TextField,
  toast,
} from "@rc-fleets/ui";
import {
  IconChevronLeft,
  IconChevronRight,
  IconPhotoPlus,
  IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from "react";
import { compactControl } from "@/lib/compact-control";
import { formatDay, todayInputValue } from "@/lib/dates";
import { textValue } from "@/lib/forms";
import type { FormStatusState } from "@/lib/forms";
import {
  deletePhoto,
  listPhotos,
  MAX_CAPTION_LENGTH,
  MAX_PHOTOS_PER_RIG,
  photoMatches,
  updatePhoto,
  uploadPhoto,
  type RigPhoto,
} from "@/lib/photos";
import { track } from "@/lib/analytics";
import { useSession } from "@/lib/session";
import { FormStatus } from "./form-status";

export interface RigGalleryProps {
  vehicleId: string;
  vehicleName: string;
}

/** Guests see what the feature is and how to get it. */
function GalleryLocked() {
  return (
    <Card className="flex flex-col items-start gap-4">
      <SectionHeading>Photos</SectionHeading>
      <p className="text-fg-muted">
        Photos come with an account. Add a gallery to each rig and it follows
        you to any device.
      </p>
      <Link href="/signup" className={buttonStyles({ variant: "secondary" })}>
        Create an account
      </Link>
    </Card>
  );
}

function GalleryForOwner({
  ownerId,
  vehicleId,
  vehicleName,
}: RigGalleryProps & { ownerId: string }) {
  const [photos, setPhotos] = useState<RigPhoto[] | null>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const [uploading, setUploading] = useState(false);
  // The photo open in the viewer, by id, so it stays open when a new date
  // moves it to a different place in the list.
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [query, setQuery] = useState("");
  const searchId = useId();
  const fileInput = useRef<HTMLInputElement>(null);

  const showLoadError = useCallback(() => {
    setPhotos([]);
    setStatus({
      tone: "error",
      message: "Photos could not be loaded. Reload the page to try again.",
    });
  }, []);

  // First load, and again if the page moves to a different rig.
  useEffect(() => {
    let cancelled = false;
    listPhotos(vehicleId).then(
      (loaded) => {
        if (!cancelled) setPhotos(loaded);
      },
      () => {
        if (!cancelled) showLoadError();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [vehicleId, showLoadError]);

  /** Reloads after an upload or delete. */
  async function refresh() {
    try {
      setPhotos(await listPhotos(vehicleId));
    } catch {
      showLoadError();
    }
  }

  const count = photos?.length ?? 0;
  const remaining = MAX_PHOTOS_PER_RIG - count;
  const visible = (photos ?? []).filter((photo) => photoMatches(photo, query));
  const viewing = visible.findIndex((photo) => photo.id === viewingId);
  const current = viewing < 0 ? undefined : visible[viewing];

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (chosen.length === 0) return;

    const files = chosen.slice(0, remaining);
    const skipped = chosen.length - files.length;
    setUploading(true);
    setStatus(null);
    let failed = 0;
    for (const file of files) {
      try {
        await uploadPhoto(ownerId, vehicleId, file);
      } catch {
        failed += 1;
      }
    }
    await refresh();
    setUploading(false);

    const added = files.length - failed;
    if (added > 0) track("Photos Added", { count: added });
    const parts = [
      added === 1 ? "Added 1 photo." : `Added ${added} photos.`,
      failed > 0
        ? failed === 1
          ? "1 could not be added. Use a JPEG, PNG or WebP image."
          : `${failed} could not be added. Use JPEG, PNG or WebP images.`
        : "",
      skipped > 0
        ? `${skipped} left out: a rig holds up to ${MAX_PHOTOS_PER_RIG} photos.`
        : "",
    ].filter(Boolean);
    setStatus({
      tone: failed > 0 && added === 0 ? "error" : "success",
      message: parts.join(" "),
    });
  }

  async function handleDelete() {
    if (!current) return;
    try {
      await deletePhoto(current);
      toast("Photo deleted.");
    } catch {
      setStatus({
        tone: "error",
        message: "The photo could not be deleted. Try again.",
      });
    }
    setConfirmingDelete(false);
    setViewingId(null);
    await refresh();
  }

  async function handleSave(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current) return;
    const formData = new FormData(event.currentTarget);
    try {
      await updatePhoto(current, {
        caption: textValue(formData, "caption"),
        takenOn: textValue(formData, "takenOn") || current.takenOn,
      });
      track("Photo Details Saved", {
        hasCaption: textValue(formData, "caption").trim() !== "",
      });
      toast("Photo details saved.");
      await refresh();
    } catch {
      setStatus({
        tone: "error",
        message: "The photo details could not be saved. Try again.",
      });
    }
  }

  function step(direction: 1 | -1) {
    if (viewing < 0 || visible.length === 0) return;
    setConfirmingDelete(false);
    const next = (viewing + direction + visible.length) % visible.length;
    setViewingId(visible[next]?.id ?? null);
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading>Photos</SectionHeading>
        <p className="text-sm text-fg-muted">
          {count} of {MAX_PHOTOS_PER_RIG}
        </p>
      </div>

      {photos === null ? (
        <div className="grid grid-cols-3 gap-2">
          <p role="status" className="sr-only">
            Loading photos
          </p>
          <Skeleton className="aspect-square" />
          <Skeleton className="aspect-square" />
          <Skeleton className="aspect-square" />
        </div>
      ) : count === 0 ? (
        <p className="text-fg-muted">
          No photos yet. Add a few of {vehicleName} to make this page yours.
        </p>
      ) : (
        <>
          {count >= 4 ? (
            <search>
              <label htmlFor={searchId} className="sr-only">
                Search photos
              </label>
              <input
                id={searchId}
                type="search"
                autoComplete="off"
                placeholder="Search captions and dates"
                className={cn(compactControl, "w-full px-3")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </search>
          ) : null}
          <p role="status" className="sr-only">
            {query.trim() ? `${visible.length} of ${count} photos shown` : ""}
          </p>
          {visible.length === 0 ? (
            <p className="text-fg-muted">No photos match that search.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
              {visible.map((photo) => (
                <li key={photo.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingId(photo.id);
                    }}
                    className="group flex w-full flex-col gap-1 rounded-control text-left"
                  >
                    <span className="block aspect-square w-full overflow-hidden rounded-control bg-surface-raised">
                      {photo.url ? (
                        // Private, short-lived links cannot go through the
                        // image optimiser, and the files are already resized
                        // on upload.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo.url}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-150 group-hover:scale-[1.03]"
                        />
                      ) : null}
                    </span>
                    <span className="sr-only">View photo: </span>
                    <span
                      className={cn(
                        "line-clamp-2 text-sm leading-snug break-words",
                        photo.caption ? "font-semibold" : "text-fg-muted",
                      )}
                    >
                      {photo.caption || "No caption"}
                    </span>
                    <time
                      dateTime={photo.takenOn}
                      className="text-xs text-fg-muted"
                    >
                      {formatDay(photo.takenOn)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="flex flex-col items-start gap-3">
        <Button
          variant="secondary"
          aria-disabled={uploading || remaining <= 0}
          onClick={() => {
            if (!uploading && remaining > 0) fileInput.current?.click();
          }}
        >
          <IconPhotoPlus aria-hidden className="size-5" />
          {uploading ? "Adding…" : "Add photos"}
        </Button>
        {remaining <= 0 ? (
          <p className="text-sm text-fg-muted">
            This rig has the most photos it can hold. Delete one to add another.
          </p>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-label="Photos to add"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => void handleFiles(event)}
        />
        <FormStatus status={status} />
      </div>

      <Dialog
        open={current !== undefined}
        onClose={() => {
          setViewingId(null);
          setConfirmingDelete(false);
        }}
        title={
          current
            ? `${vehicleName}, photo ${viewing + 1} of ${visible.length}`
            : vehicleName
        }
        className="max-w-3xl"
      >
        {current ? (
          <>
            {current.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.url}
                alt={current.caption || `${vehicleName}, photo ${viewing + 1}`}
                width={current.width}
                height={current.height}
                className="max-h-[65dvh] w-full rounded-control object-contain"
              />
            ) : (
              <p className="text-fg-muted">This photo could not be loaded.</p>
            )}
            {/* Keyed so the fields start from the photo being shown. */}
            <form
              key={`${current.id}:${current.caption}:${current.takenOn}`}
              onSubmit={(event) => void handleSave(event)}
              className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <TextField
                label="Caption"
                name="caption"
                autoComplete="off"
                maxLength={MAX_CAPTION_LENGTH}
                placeholder="New body"
                defaultValue={current.caption}
              />
              <TextField
                label="Taken on"
                name="takenOn"
                type="date"
                required
                max={todayInputValue()}
                defaultValue={current.takenOn}
              />
              <Button type="submit" variant="confirm">
                Save
              </Button>
            </form>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="w-11 rounded-full px-0"
                  aria-label="Previous photo"
                  aria-disabled={visible.length < 2}
                  onClick={() => {
                    step(-1);
                  }}
                >
                  <IconChevronLeft aria-hidden className="size-5" />
                </Button>
                <Button
                  variant="secondary"
                  className="w-11 rounded-full px-0"
                  aria-label="Next photo"
                  aria-disabled={visible.length < 2}
                  onClick={() => {
                    step(1);
                  }}
                >
                  <IconChevronRight aria-hidden className="size-5" />
                </Button>
              </div>
              {confirmingDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[0.9375rem]">
                    Delete this photo for good?
                  </span>
                  <Button variant="danger" onClick={() => void handleDelete()}>
                    Delete photo
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setConfirmingDelete(false);
                    }}
                  >
                    Keep
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                  aria-label="Delete this photo"
                  onClick={() => {
                    setConfirmingDelete(true);
                  }}
                >
                  <IconTrash aria-hidden className="size-5" />
                </Button>
              )}
            </div>
          </>
        ) : null}
      </Dialog>
    </Card>
  );
}

/** A rig's photo gallery. Signed-in people can add, view and delete photos. */
export function RigGallery({ vehicleId, vehicleName }: RigGalleryProps) {
  const session = useSession();
  if (session.status === "loading") return null;
  if (session.status === "guest") return <GalleryLocked />;
  return (
    <GalleryForOwner
      ownerId={session.userId}
      vehicleId={vehicleId}
      vehicleName={vehicleName}
    />
  );
}
