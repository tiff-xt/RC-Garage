"use client";

import { selectHistory, selectVehicles } from "@rc-fleets/core";
import {
  Button,
  buttonStyles,
  Card,
  Dialog,
  PageHeader,
  SectionHeading,
  TextField,
  toast,
} from "@rc-fleets/ui";
import {
  IconDownload,
  IconLogout,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { deleteAccount } from "@/lib/account";
import { track } from "@/lib/analytics";
import { getAuthClient } from "@/lib/auth";
import { todayInputValue } from "@/lib/dates";
import { downloadFile } from "@/lib/download";
import type { FormStatusState } from "@/lib/forms";
import { useSession } from "@/lib/session";
import { clearGarage, garageService, useGarage } from "@/lib/use-garage";
import { AiKeyCard } from "./ai-key-card";
import { FormStatus } from "./form-status";
import { GarageLoading } from "./garage-states";

/** The word a person types to show they mean it. */
const CONFIRM_WORD = "delete";

function DeleteAccount({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = typed.trim().toLowerCase() === CONFIRM_WORD;

  function close() {
    if (working) return;
    setOpen(false);
    setTyped("");
    setFailed(false);
  }

  async function handleDelete() {
    if (!ready || working) return;
    setWorking(true);
    setFailed(false);
    const done = await deleteAccount(userId);
    setWorking(false);
    if (!done) {
      setFailed(true);
      return;
    }
    track("Account Deleted");
    toast("Account deleted.");
    router.push("/");
  }

  return (
    <>
      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <p className="text-sm text-fg-muted">
          Deleting your account removes your login and everything saved to it:
          rigs, history, gear, photos and chats.
        </p>
        <Button
          variant="danger"
          size="sm"
          className="self-start"
          onClick={() => {
            setOpen(true);
          }}
        >
          <IconTrash aria-hidden className="size-4" />
          Delete account
        </Button>
      </div>

      <Dialog open={open} onClose={close} title="Delete your account?">
        <p>
          This permanently deletes your login and every rig, history entry,
          battery, spare, photo and chat saved to it. It cannot be undone, and
          we cannot get it back for you.
        </p>
        <p className="text-fg-muted">
          Want a copy first? Close this and use Download backup below.
        </p>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleDelete();
          }}
        >
          <TextField
            label={`Type ${CONFIRM_WORD} to confirm`}
            value={typed}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
          <FormStatus
            status={
              failed
                ? {
                    tone: "error",
                    message:
                      "Your account could not be deleted. Your photos may already be removed; everything else is untouched. Try again, or email us.",
                  }
                : null
            }
          />
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              variant="danger"
              aria-disabled={!ready || working}
            >
              {working ? "Deleting…" : "Delete my account"}
            </Button>
            <Button type="button" variant="ghost" onClick={close}>
              Keep my account
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

function AccountCard() {
  const session = useSession();
  const router = useRouter();

  if (session.status === "user") {
    return (
      <Card className="flex flex-col gap-4">
        <SectionHeading>Account</SectionHeading>
        <p>
          Signed in as <span className="font-semibold">{session.email}</span>.
          Your garage is saved to your account and follows you to any device.
        </p>
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => {
            void getAuthClient()
              .signOut()
              .then(() => {
                router.push("/");
              });
          }}
        >
          <IconLogout aria-hidden className="size-5" />
          Log out
        </Button>
        <DeleteAccount userId={session.userId} />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionHeading>Account</SectionHeading>
      <p>
        You are using guest mode. Your garage is saved in this browser on this
        device only, so clearing your browser data would erase it.
      </p>
      <p className="text-fg-muted">
        An account backs it up, lets you open it on any device, and unlocks the
        chat assistant.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className={buttonStyles()}>
          Create an account
        </Link>
        <Link href="/login" className={buttonStyles({ variant: "ghost" })}>
          Log in
        </Link>
      </div>
    </Card>
  );
}

export function SettingsScreen() {
  const garage = useGarage();
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  if (!garage) return <GarageLoading />;

  const { ownerId } = garage;
  const isGuest = garage.mode === "guest";
  const rigCount = selectVehicles(garage.data, ownerId).length;
  const entryCount = selectHistory(garage.data, ownerId).length;
  const rigs = rigCount === 1 ? "1 rig" : `${rigCount} rigs`;
  const entries =
    entryCount === 1 ? "1 history entry" : `${entryCount} history entries`;
  const where = isGuest ? "this browser" : "your account";

  async function handleExport() {
    const backup = await garageService().exportGarage(ownerId);
    downloadFile(
      `rc-fleets-backup-${todayInputValue()}.json`,
      JSON.stringify(backup, null, 2),
      "application/json",
    );
    track("Backup Downloaded");
    toast("Backup file downloaded.");
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const added = await garageService().importGarage(
        ownerId,
        JSON.parse(await file.text()),
      );
      track("Backup Loaded", { rigs: added });
      toast(
        added === 0
          ? "Nothing new to add. Every rig in that file is already here."
          : added === 1
            ? "Added 1 rig from the backup."
            : `Added ${added} rigs from the backup.`,
      );
    } catch {
      setStatus({
        tone: "error",
        message:
          "That file could not be loaded. Choose a backup file downloaded from this page.",
      });
    }
  }

  async function handleClear() {
    setConfirmingClear(false);
    try {
      await clearGarage();
      toast("All data deleted.");
    } catch {
      setStatus({
        tone: "error",
        message: "Not everything could be deleted. Try again.",
      });
    }
  }

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <PageHeader title="Settings" />

      <AccountCard />

      {/* Chat needs an account, so the key only matters once signed in. */}
      {isGuest ? null : <AiKeyCard />}

      <Card className="flex flex-col gap-4">
        <SectionHeading>Your data</SectionHeading>
        <p className="text-fg-muted">
          {rigs} and {entries} in {where}. Your data is yours: download it any
          time, and load it somewhere else.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void handleExport()}>
            <IconDownload aria-hidden className="size-5" />
            Download backup
          </Button>
          <Button
            variant="secondary"
            onClick={() => fileInput.current?.click()}
          >
            <IconUpload aria-hidden className="size-5" />
            Load a backup file
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Backup file"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => void handleImport(event)}
          />
        </div>
        <FormStatus status={status} />
      </Card>

      <Card className="flex flex-col gap-4">
        <SectionHeading>Delete everything</SectionHeading>
        <p className="text-fg-muted">
          Removes every rig and all history from {where}. Download a backup
          first if you might want it back.
        </p>
        <Button
          variant="danger"
          className="self-start"
          onClick={() => {
            setConfirmingClear(true);
          }}
        >
          <IconTrash aria-hidden className="size-5" />
          Delete all data
        </Button>
      </Card>

      <p className="flex gap-4 text-sm text-fg-muted">
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>
      </p>

      <Dialog
        open={confirmingClear}
        onClose={() => {
          setConfirmingClear(false);
        }}
        title="Delete all data?"
      >
        <p>
          This permanently deletes {rigs} and {entries} from {where}. This
          cannot be undone.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => void handleClear()}>
            Delete everything
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirmingClear(false);
            }}
          >
            Keep my data
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
