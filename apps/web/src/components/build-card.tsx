"use client";

import type { VehicleProfile } from "@rc-fleets/core";
import { Button, Dialog } from "@rc-fleets/ui";
import { IconDownload, IconPhoto, IconShare2 } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import {
  buildCardFileName,
  CARD_HEIGHT,
  CARD_WIDTH,
  renderBuildCard,
} from "@/lib/build-card";
import type { FormStatusState } from "@/lib/forms";
import { listCovers } from "@/lib/photos";
import { FormStatus } from "./form-status";

type Card =
  | { state: "drawing" }
  | { state: "ready"; file: File; url: string }
  | { state: "failed" };

/** The dialog's contents, mounted only while it is open. */
function BuildCardPreview({
  profile,
  withPhoto,
}: {
  profile: VehicleProfile;
  withPhoto: boolean;
}) {
  const [card, setCard] = useState<Card>({ state: "drawing" });
  const [status, setStatus] = useState<FormStatusState | null>(null);

  useEffect(() => {
    // An object, so the checks below see the value the cleanup sets later.
    const run = { cancelled: false };
    let url: string | undefined;
    void (async () => {
      try {
        const cover = withPhoto
          ? (await listCovers().catch(() => null))?.get(profile.vehicle.id)
          : undefined;
        const blob = await renderBuildCard(profile, cover);
        if (run.cancelled) return;
        url = URL.createObjectURL(blob);
        setCard({
          state: "ready",
          url,
          file: new File([blob], buildCardFileName(profile.vehicle.name), {
            type: "image/png",
          }),
        });
      } catch {
        if (!run.cancelled) setCard({ state: "failed" });
      }
    })();
    return () => {
      run.cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // Drawn once per opening: the rig cannot change while the dialog is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (card.state === "failed") {
    return <p role="alert">The card could not be drawn. Try again.</p>;
  }
  if (card.state === "drawing") {
    return (
      <p role="status" className="text-fg-muted">
        Drawing the card…
      </p>
    );
  }

  const canShare =
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [card.file] });

  function download() {
    if (card.state !== "ready") return;
    const link = document.createElement("a");
    link.href = card.url;
    link.download = card.file.name;
    document.body.append(link);
    link.click();
    link.remove();
    track("Build Card Saved", { how: "download" });
    setStatus({ tone: "success", message: "Card saved to your downloads." });
  }

  async function share() {
    if (card.state !== "ready") return;
    try {
      await navigator.share({
        files: [card.file],
        title: profile.vehicle.name,
      });
      track("Build Card Saved", { how: "share" });
    } catch {
      // Closing the share sheet is not an error worth reporting.
    }
  }

  return (
    <>
      {/* A picture made here in the browser, so there is nothing to optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={card.url}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        alt={`Build card for ${profile.vehicle.name}: its name, type, current parts and totals.`}
        className="h-auto w-full rounded-control border border-border"
      />
      <p className="text-[0.9375rem] text-fg-muted">
        A picture for posting in groups and chats. It shows the name, type,
        current parts and totals. Notes, prices and dates are left off.
      </p>
      <div className="flex flex-wrap gap-3">
        {canShare ? (
          <Button variant="confirm" onClick={() => void share()}>
            <IconShare2 aria-hidden className="size-5" />
            Share picture
          </Button>
        ) : null}
        <Button variant={canShare ? "secondary" : "confirm"} onClick={download}>
          <IconDownload aria-hidden className="size-5" />
          Download
        </Button>
      </div>
      <FormStatus status={status} />
    </>
  );
}

/** A button that opens a shareable picture of the rig. */
export function BuildCardButton({
  profile,
  withPhoto,
}: {
  profile: VehicleProfile;
  /** Accounts can have a cover photo. Guests have none to fetch. */
  withPhoto: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setOpen(true);
          track("Build Card Opened");
        }}
      >
        <IconPhoto aria-hidden className="size-4" />
        Build card
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={`Build card for ${profile.vehicle.name}`}
      >
        {open ? (
          <BuildCardPreview profile={profile} withPhoto={withPhoto} />
        ) : null}
      </Dialog>
    </>
  );
}
