"use client";

import {
  Button,
  buttonStyles,
  Card,
  Dialog,
  SectionHeading,
} from "@rc-garage/ui";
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
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import type { FormStatusState } from "@/lib/forms";
import {
  deletePhoto,
  listPhotos,
  MAX_PHOTOS_PER_RIG,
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
  const [viewing, setViewing] = useState<number | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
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
  const current = viewing === null ? undefined : photos?.[viewing];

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
      setStatus({ tone: "success", message: "Photo deleted." });
    } catch {
      setStatus({
        tone: "error",
        message: "The photo could not be deleted. Try again.",
      });
    }
    setConfirmingDelete(false);
    setViewing(null);
    await refresh();
  }

  function step(direction: 1 | -1) {
    if (viewing === null || count === 0) return;
    setConfirmingDelete(false);
    setViewing((viewing + direction + count) % count);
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
        <p role="status" className="text-fg-muted">
          Loading photos…
        </p>
      ) : count === 0 ? (
        <p className="text-fg-muted">
          No photos yet. Add a few of {vehicleName} to make this page yours.
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => {
                  setViewing(index);
                }}
                aria-label={`View photo ${index + 1} of ${count}`}
                className="block aspect-square w-full overflow-hidden rounded-control bg-surface-raised transition-transform duration-150 hover:scale-[1.03]"
              >
                {photo.url ? (
                  // Private, short-lived links cannot go through the image
                  // optimiser, and the files are already resized on upload.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.url}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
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
          setViewing(null);
          setConfirmingDelete(false);
        }}
        title={
          viewing === null
            ? vehicleName
            : `${vehicleName}, photo ${viewing + 1} of ${count}`
        }
        className="max-w-3xl"
      >
        {current ? (
          <>
            {current.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={current.url}
                alt={`${vehicleName}, ${(viewing ?? 0) + 1} of ${count}`}
                width={current.width}
                height={current.height}
                className="max-h-[65dvh] w-full rounded-control object-contain"
              />
            ) : (
              <p className="text-fg-muted">This photo could not be loaded.</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="w-11 rounded-full px-0"
                  aria-label="Previous photo"
                  aria-disabled={count < 2}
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
                  aria-disabled={count < 2}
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
