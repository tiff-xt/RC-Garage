"use client";

import { track } from "@/lib/analytics";
import { GUEST_OWNER_ID, selectVehicles } from "@rc-fleets/core";
import { Button, Notice } from "@rc-fleets/ui";
import {
  IconAlertTriangle,
  IconCloudOff,
  IconArrowsTransferUp,
} from "@tabler/icons-react";
import { useState } from "react";
import { useSession } from "@/lib/session";
import {
  clearGuestGarage,
  garageService,
  useGarage,
  useGuestGarage,
} from "@/lib/use-garage";

/**
 * After someone signs in on a device that already has a guest garage, this
 * offers to move it into their account. It is what makes trying the app as
 * a guest a safe first step.
 */
function GuestImportOffer({ userId }: { userId: string }) {
  const guest = useGuestGarage();
  const [state, setState] = useState<
    "idle" | "moving" | "dismissed" | "failed"
  >("idle");
  const [moved, setMoved] = useState<number | null>(null);

  const count = guest ? selectVehicles(guest.data, GUEST_OWNER_ID).length : 0;

  if (moved !== null) {
    return (
      <Notice tone="success" role="status">
        <p>
          {moved === 1
            ? "Moved 1 rig into your account."
            : `Moved ${moved} rigs into your account.`}
        </p>
      </Notice>
    );
  }
  if (!guest || count === 0 || state === "dismissed") return null;

  async function handleMove() {
    if (!guest) return;
    setState("moving");
    try {
      const added = await garageService().importGarage(userId, guest.data);
      await clearGuestGarage();
      track("Guest Garage Moved", { rigs: added });
      setMoved(added);
    } catch {
      setState("failed");
    }
  }

  return (
    <Notice icon={<IconArrowsTransferUp aria-hidden className="size-5" />}>
      <p>
        {count === 1
          ? "There is 1 rig saved on this device from guest mode."
          : `There are ${count} rigs saved on this device from guest mode.`}{" "}
        Move {count === 1 ? "it" : "them"} into your account?
      </p>
      {state === "failed" ? (
        <p className="font-medium text-danger-text">
          <span className="font-semibold">Error: </span>
          The move did not go through. Nothing was changed. Try again.
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          aria-disabled={state === "moving"}
          onClick={() => {
            if (state !== "moving") void handleMove();
          }}
        >
          {state === "moving" ? "Moving…" : "Move to my account"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setState("dismissed");
          }}
        >
          Not now
        </Button>
      </div>
    </Notice>
  );
}

/**
 * Notices that apply to every app screen: problems loading or saving the
 * garage, and the offer to move a guest garage into an account.
 */
export function GarageNotices() {
  const session = useSession();
  const garage = useGarage();

  const problems: string[] = [];
  if (garage?.loadFailed) {
    problems.push(
      "Your garage could not be loaded. Check your connection and reload the page.",
    );
  }
  if (garage?.saveFailed) {
    problems.push(
      garage.mode === "guest"
        ? "Your latest change could not be saved in this browser. Download a backup from Settings so you do not lose it."
        : "Your latest change was not saved. Check your connection and try it again.",
    );
  }
  if (garage?.startedFresh) {
    problems.push(
      "The garage saved in this browser could not be read, so a new one was started. The old data was kept aside and may be recoverable.",
    );
  }

  const pending = garage?.pendingChanges ?? 0;
  const offlineNote = garage?.offline
    ? pending === 0
      ? "No connection. You are seeing the copy of your garage saved on this device, and you can keep working."
      : `No connection. ${pending === 1 ? "1 change is" : `${pending} changes are`} saved on this device and will be sent when you are back online.`
    : null;

  const showOffer = session.status === "user" && garage !== null;
  if (problems.length === 0 && !showOffer && !offlineNote) return null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 pt-4 sm:px-6">
      {problems.map((problem) => (
        <Notice
          key={problem}
          tone="danger"
          role="alert"
          icon={<IconAlertTriangle aria-hidden className="size-5" />}
        >
          <p>{problem}</p>
        </Notice>
      ))}
      {offlineNote ? (
        <Notice
          role="status"
          icon={<IconCloudOff aria-hidden className="size-5" />}
        >
          <p>{offlineNote}</p>
        </Notice>
      ) : null}
      {session.status === "user" && garage ? (
        <GuestImportOffer userId={session.userId} />
      ) : null}
    </div>
  );
}
