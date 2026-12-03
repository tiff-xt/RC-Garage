"use client";

import { Button, Dialog } from "@rc-fleets/ui";
import { IconCopy, IconLinkOff, IconShare2 } from "@tabler/icons-react";
import { useId, useState } from "react";
import { track } from "@/lib/analytics";
import type { FormStatusState } from "@/lib/forms";
import {
  getShare,
  setIncludeHistory,
  shareUrl,
  startSharing,
  stopSharing,
  type RigShare,
} from "@/lib/sharing";
import { FormStatus } from "./form-status";

export interface ShareRigProps {
  vehicleId: string;
  vehicleName: string;
}

type Sharing = "loading" | "failed" | RigShare | null;

/**
 * The Share button on a rig and the dialog behind it. A rig is private
 * until its owner creates a link here, and private again the moment they
 * stop sharing.
 */
export function ShareRig({ vehicleId, vehicleName }: ShareRigProps) {
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState<Sharing>("loading");
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const linkId = useId();
  const historyId = useId();

  function handleOpen() {
    setOpen(true);
    setStatus(null);
    setSharing("loading");
    getShare(vehicleId).then(setSharing, () => {
      setSharing("failed");
    });
  }

  /** Runs one change, keeping the buttons from being pressed twice. */
  async function run(change: () => Promise<void>, failure: string) {
    setWorking(true);
    try {
      await change();
    } catch {
      setStatus({ tone: "error", message: failure });
    } finally {
      setWorking(false);
    }
  }

  const share = typeof sharing === "object" ? sharing : null;
  const link = share ? shareUrl(share.token) : "";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      track("Share Link Copied");
      setStatus({ tone: "success", message: "Link copied." });
    } catch {
      setStatus({
        tone: "error",
        message: "Could not copy. Select the link and copy it yourself.",
      });
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={handleOpen}>
        <IconShare2 aria-hidden className="size-4" />
        Share
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={`Share ${vehicleName}`}
      >
        {sharing === "loading" ? (
          <p role="status" className="text-fg-muted">
            Checking…
          </p>
        ) : sharing === "failed" ? (
          <p className="text-danger-text">
            Sharing could not be loaded. Close this and try again.
          </p>
        ) : share ? (
          <>
            <p>
              Anyone with this link can see this rig. They cannot change
              anything, and they do not need an account.
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={linkId} className="text-sm font-semibold">
                Link
              </label>
              <input
                id={linkId}
                readOnly
                value={link}
                onFocus={(event) => {
                  event.currentTarget.select();
                }}
                className="min-h-11 w-full min-w-0 rounded-control border border-border-strong bg-surface px-3 text-base text-fg"
              />
            </div>
            <Button className="self-start" onClick={() => void handleCopy()}>
              <IconCopy aria-hidden className="size-5" />
              Copy link
            </Button>
            <div className="flex items-start gap-3">
              <input
                id={historyId}
                type="checkbox"
                checked={share.includeHistory}
                disabled={working}
                onChange={(event) => {
                  const include = event.target.checked;
                  // Show the change at once, and put it back if it fails.
                  setSharing({ ...share, includeHistory: include });
                  void run(async () => {
                    try {
                      await setIncludeHistory(vehicleId, include);
                    } catch (error) {
                      setSharing(share);
                      throw error;
                    }
                    setStatus({
                      tone: "success",
                      message: include
                        ? "The history now shows on the shared page."
                        : "The history is now hidden on the shared page.",
                    });
                  }, "That could not be changed. Try again.");
                }}
                className="mt-0.5 size-5 shrink-0 accent-secondary"
              />
              <label htmlFor={historyId}>
                Include the history log, with its notes and maintenance entries
              </label>
            </div>
            <Button
              variant="danger"
              className="self-start"
              disabled={working}
              onClick={() =>
                void run(async () => {
                  await stopSharing(vehicleId);
                  track("Sharing Stopped");
                  setSharing(null);
                  setStatus({
                    tone: "success",
                    message: "Sharing stopped. The old link no longer works.",
                  });
                }, "Sharing could not be stopped. Try again.")
              }
            >
              <IconLinkOff aria-hidden className="size-5" />
              Stop sharing
            </Button>
          </>
        ) : (
          <>
            <p>
              {vehicleName} is private. Create a link to show it to anyone you
              send it to, with no account needed on their side.
            </p>
            <div className="flex flex-col gap-2">
              <p className="font-semibold">People with the link will see</p>
              <ul className="list-disc pl-5 text-fg-muted">
                <li>its name, type, make and model</li>
                <li>its photos, current parts and specs</li>
                <li>its history log, unless you switch that off</li>
              </ul>
              <p className="text-fg-muted">
                They will not see your notes on the rig, your other rigs, or who
                you are. You can stop sharing at any time.
              </p>
            </div>
            <Button
              className="self-start"
              disabled={working}
              onClick={() =>
                void run(async () => {
                  setSharing(await startSharing(vehicleId));
                  track("Share Link Created");
                  setStatus({ tone: "success", message: "Link created." });
                }, "The link could not be created. Try again.")
              }
            >
              Create share link
            </Button>
          </>
        )}
        <FormStatus status={status} />
      </Dialog>
    </>
  );
}
