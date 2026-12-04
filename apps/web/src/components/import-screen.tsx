"use client";

import {
  fitImportText,
  MAX_IMPORT_CHARS,
  vehicleTypeSchema,
  type CheckedRig,
  type VehicleType,
} from "@rc-fleets/core";
import {
  Badge,
  Button,
  buttonStyles,
  Card,
  cn,
  Notice,
  PageHeader,
  SectionHeading,
  SelectField,
  Skeleton,
  TextAreaField,
  TextField,
  toast,
} from "@rc-fleets/ui";
import {
  IconAlertTriangle,
  IconFileSpreadsheet,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { track } from "@/lib/analytics";
import { compactControl } from "@/lib/compact-control";
import { FREE_IMPORTS, type ImportErrorCode } from "@/lib/import-types";
import { useOwnKey } from "@/lib/own-key";
import {
  clearImportDraft,
  freeImportsUsed,
  IMPORT_FILE_TYPES,
  ImportFileError,
  loadImportDraft,
  readImportFile,
  requestImport,
  saveImportDraft,
} from "@/lib/rig-import";
import { useSession } from "@/lib/session";
import { garageService } from "@/lib/use-garage";
import { vehicleTypeOptions } from "@/lib/vehicle-types";

const problems: Record<ImportErrorCode, string> = {
  not_configured: "Importing is not switched on right now.",
  not_signed_in: "Log in again to import rigs.",
  invalid: "That list could not be sent. Check it is not empty and try again.",
  free_used:
    "You have used your free import. Add your own AI key in Settings to import more.",
  in_progress:
    "An import was started moments ago. Wait two minutes, then try again. This did not use up your free import.",
  nothing_found:
    "No rigs were found in that list. Check it names your vehicles, then try again. This did not use up your free import.",
  busy: "The assistant is busy right now. Wait a minute and try again. This did not use up your free import.",
  own_key_rejected:
    "Your AI key was not accepted. Check it in Settings and try again.",
  own_key_limit:
    "Your AI key has reached its provider's limit. Try again later, or check your plan with them.",
  own_key_model:
    "Your AI provider could not run that. Check the model name in Settings.",
  failed:
    "The list could not be read. Try again in a moment. This did not use up your free import.",
};

/** One rig under review: what was read, plus whether to add it. */
interface ReviewRig extends CheckedRig {
  /** A stable handle for lists, since names can be edited to match. */
  key: string;
  include: boolean;
  /** Why this rig could not be added, after a failed try. */
  error?: string;
}

function toReview(rigs: CheckedRig[]): ReviewRig[] {
  return rigs.map((rig, index) => ({
    ...rig,
    key: `${String(index)}-${rig.name}`,
    // A rig already in the garage is left out unless the person ticks it.
    include: !rig.duplicate,
  }));
}

/** Guests and people without the assistant see what this is and why not. */
function ImportLocked({ reason }: { reason: "guest" | "off" }) {
  return (
    <Card className="flex max-w-2xl flex-col items-start gap-3">
      <p>
        Paste your own list of rigs, or upload a spreadsheet, and the assistant
        reads it and sets up your garage for you to check.
      </p>
      {reason === "guest" ? (
        <>
          <p className="text-fg-muted">
            Importing needs a free account, because your list is sent to the
            assistant to be read. Everything else works without one.
          </p>
          <Link href="/signup" className={buttonStyles()}>
            Create an account
          </Link>
        </>
      ) : (
        <p className="text-fg-muted">
          Importing is not switched on right now. You can still add rigs by hand
          from the garage.
        </p>
      )}
    </Card>
  );
}

function SourceStep({
  freeLeft,
  busy,
  problem,
  onRead,
}: {
  /** Free imports left, or null while that is not known. */
  freeLeft: number | null;
  busy: boolean;
  problem: string | null;
  onRead: (text: string, source: "paste" | "file") => void;
}) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<"paste" | "file">("paste");
  const [fileNote, setFileNote] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const ownKey = useOwnKey();

  const fitted = fitImportText(text);
  const blocked = !ownKey && freeLeft !== null && freeLeft <= 0;

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFileError(null);
    try {
      const read = await readImportFile(file);
      if (read.trim() === "") {
        setFileError("That file is empty.");
        return;
      }
      setText(read);
      setSource("file");
      setFileNote(`Loaded ${file.name}. Check it below, then read it.`);
    } catch (caught) {
      setFileError(
        caught instanceof ImportFileError
          ? caught.message
          : "That file could not be read. Paste the rows instead.",
      );
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-fg-muted">
        Paste your list of rigs from a spreadsheet, a document or your notes, or
        upload a file. It does not need to be tidy. The assistant reads it and
        shows you what it found, and nothing is added until you say so.
      </p>

      <TextAreaField
        label="Your list"
        name="list"
        rows={10}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setSource("paste");
          setFileNote(null);
        }}
        placeholder={
          "Kraton 6S EXB, Hobbywing Max6, 4985 1650KV, Badlands tires\nTRX-4 Bronco, Holmes 540, stock ESC, 1.9 KM3s\n5 inch quad: T-Motor F60, Speedybee F405"
        }
        hint="Name or model, then whatever you track: motor, ESC, servo, tires, gearing, notes."
      />
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
        <p role="status">
          {fitted.truncated
            ? `Only the first ${MAX_IMPORT_CHARS.toLocaleString("en-US")} characters will be read. Import the rest another time, or trim the list.`
            : (fileNote ?? "")}
        </p>
        <p className="tabular-nums">
          {Math.min(text.trim().length, MAX_IMPORT_CHARS).toLocaleString(
            "en-US",
          )}{" "}
          of {MAX_IMPORT_CHARS.toLocaleString("en-US")} characters
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          aria-disabled={busy || blocked || text.trim() === ""}
          onClick={() => {
            if (busy || blocked || text.trim() === "") return;
            onRead(text, source);
          }}
        >
          {busy ? "Reading your list…" : "Read my list"}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={busy}
          onClick={() => {
            if (!busy) fileInput.current?.click();
          }}
        >
          <IconFileSpreadsheet aria-hidden className="size-5" />
          Upload a file
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept={IMPORT_FILE_TYPES}
          aria-label="Spreadsheet or text file to import"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => void handleFile(event)}
        />
        <span className="text-sm text-fg-muted">.xlsx, .csv or .txt</span>
      </div>
      {fileError ? (
        <p role="alert" className="text-sm font-medium text-danger-text">
          {fileError}
        </p>
      ) : null}
      {problem ? (
        <p role="alert" className="font-medium text-danger-text">
          {problem}
        </p>
      ) : null}

      {busy ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="sr-only">
            Reading your list
          </p>
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-24 rounded-card" />
        </div>
      ) : null}

      <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm text-fg-muted">
        <p>
          {ownKey
            ? "Using your own AI key, so you can import as often as you like."
            : freeLeft === null
              ? `Every account gets ${String(FREE_IMPORTS)} free import.`
              : freeLeft > 0
                ? `You have ${String(freeLeft)} free import. It is used when your list has been read, so put everything in one go.`
                : "You have used your free import."}{" "}
          {ownKey ? null : (
            <>
              <Link
                href="/settings#ai-key"
                className="text-secondary underline underline-offset-2"
              >
                Add your own AI key
              </Link>{" "}
              for as many as you like.
            </>
          )}
        </p>
        <p>
          Your list is sent to the assistant&rsquo;s AI provider to be read. It
          is not stored.{" "}
          <Link
            href="/privacy"
            className="text-secondary underline underline-offset-2"
          >
            Privacy
          </Link>
        </p>
      </div>
    </div>
  );
}

function ReviewCard({
  rig,
  onChange,
}: {
  rig: ReviewRig;
  onChange: (next: ReviewRig) => void;
}) {
  const id = useId();
  const what = rig.name.trim() || "this rig";
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-card border bg-surface p-4",
        rig.include ? "border-border shadow-card" : "border-dashed opacity-80",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-(--color-secondary)"
            checked={rig.include}
            onChange={(event) => {
              onChange({ ...rig, include: event.target.checked });
            }}
          />
          Add {what}
        </label>
        {rig.duplicate ? <Badge>Already in your garage</Badge> : null}
        {rig.unverified.length > 0 ? (
          <Badge className="bg-warning text-on-warning">Check this one</Badge>
        ) : null}
      </div>

      {rig.unverified.length > 0 ? (
        <Notice icon={<IconAlertTriangle aria-hidden className="size-5" />}>
          <p>
            Not found in your list, so check or remove before adding:{" "}
            {rig.unverified.join(", ")}.
          </p>
        </Notice>
      ) : null}
      {rig.error ? (
        <p role="alert" className="text-sm font-medium text-danger-text">
          {rig.error}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextField
          label="Name"
          name={`${id}-name`}
          autoComplete="off"
          required
          maxLength={80}
          value={rig.name}
          onChange={(event) => {
            onChange({ ...rig, name: event.target.value });
          }}
        />
        <SelectField
          label="Type"
          name={`${id}-type`}
          options={vehicleTypeOptions}
          value={rig.type}
          onChange={(event) => {
            const type = vehicleTypeSchema.safeParse(event.target.value);
            if (type.success) onChange({ ...rig, type: type.data });
          }}
        />
        <TextField
          label="Make"
          name={`${id}-make`}
          autoComplete="off"
          maxLength={80}
          value={rig.make ?? ""}
          onChange={(event) => {
            onChange({ ...rig, make: event.target.value });
          }}
        />
        <TextField
          label="Model"
          name={`${id}-model`}
          autoComplete="off"
          maxLength={80}
          value={rig.model ?? ""}
          onChange={(event) => {
            onChange({ ...rig, model: event.target.value });
          }}
        />
      </div>

      {rig.parts.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-1.5">
          <legend className="mb-1 text-sm font-semibold">Parts fitted</legend>
          <ul className="flex flex-col gap-1.5">
            {rig.parts.map((part, index) => {
              const set = (changes: Partial<typeof part>) => {
                onChange({
                  ...rig,
                  parts: rig.parts.map((other, at) =>
                    at === index ? { ...other, ...changes } : other,
                  ),
                });
              };
              const label = `${part.slot || "part"} ${String(index + 1)} on ${what}`;
              return (
                <li
                  // The inputs are controlled, so a row's place is key enough.
                  key={index}
                  className="grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)_minmax(0,1.5fr)_auto] items-center gap-1.5"
                >
                  <input
                    aria-label={`Kind of ${label}`}
                    className={cn(compactControl, "w-full px-2")}
                    maxLength={60}
                    value={part.slot}
                    onChange={(event) => {
                      set({ slot: event.target.value });
                    }}
                  />
                  <input
                    aria-label={`Brand of ${label}`}
                    placeholder="Brand"
                    className={cn(compactControl, "w-full px-2")}
                    maxLength={80}
                    value={part.brand ?? ""}
                    onChange={(event) => {
                      set({ brand: event.target.value });
                    }}
                  />
                  <input
                    aria-label={`Name of ${label}`}
                    className={cn(compactControl, "w-full px-2")}
                    maxLength={120}
                    value={part.name}
                    onChange={(event) => {
                      set({ name: event.target.value });
                    }}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-8 px-0 text-danger-text hover:bg-danger-text/10"
                    aria-label={`Remove ${label}`}
                    onClick={() => {
                      onChange({
                        ...rig,
                        parts: rig.parts.filter((_, at) => at !== index),
                      });
                    }}
                  >
                    <IconTrash aria-hidden className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ) : null}

      {rig.specs.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold">Specs</p>
          <ul className="flex flex-wrap gap-1.5">
            {rig.specs.map((spec, index) => (
              <li
                key={index}
                className="flex items-center gap-1 rounded-control bg-surface-raised py-0.5 pr-0.5 pl-2.5 text-sm"
              >
                <span className="text-fg-muted">{spec.name}:</span>
                <span className="font-semibold">{spec.value}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-7 w-7 px-0 text-fg-muted hover:text-danger-text"
                  aria-label={`Remove spec ${spec.name} from ${what}`}
                  onClick={() => {
                    onChange({
                      ...rig,
                      specs: rig.specs.filter((_, at) => at !== index),
                    });
                  }}
                >
                  <IconTrash aria-hidden className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {rig.notes !== undefined ||
      rig.purchasedOn !== undefined ||
      rig.purchasePrice !== undefined ? (
        <div className="flex flex-col gap-2">
          {rig.purchasedOn !== undefined || rig.purchasePrice !== undefined ? (
            <p className="text-sm text-fg-muted">
              {rig.purchasedOn ? `Bought on ${rig.purchasedOn}. ` : ""}
              {rig.purchasePrice !== undefined
                ? `Paid $${rig.purchasePrice.toFixed(2)}.`
                : ""}
            </p>
          ) : null}
          {rig.notes !== undefined ? (
            <TextAreaField
              label="Notes"
              name={`${id}-notes`}
              rows={2}
              maxLength={2000}
              value={rig.notes}
              onChange={(event) => {
                onChange({ ...rig, notes: event.target.value });
              }}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function ImportForAccount({ userId }: { userId: string }) {
  const router = useRouter();
  const ownKey = useOwnKey();
  const [review, setReview] = useState<ReviewRig[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [used, setUsed] = useState<number | null>(null);

  // Pick up a list that was read on an earlier visit and never dealt with.
  useEffect(() => {
    let cancelled = false;
    const draft = loadImportDraft(userId);
    void freeImportsUsed().then((count) => {
      if (cancelled) return;
      setUsed(count);
      if (draft) setReview(toReview(draft));
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleRead(text: string, source: "paste" | "file") {
    setBusy(true);
    setProblem(null);
    const result = await requestImport(text);
    setBusy(false);
    if (!result.ok) {
      track("Import Failed", { reason: result.error });
      setProblem(problems[result.error]);
      if (result.error === "free_used") setUsed(FREE_IMPORTS);
      return;
    }
    track("Import Read", {
      source,
      rigs: result.rigs.length,
      flagged: result.rigs.filter((rig) => rig.unverified.length > 0).length,
      ownKey: ownKey !== null,
    });
    saveImportDraft(userId, result.rigs);
    setReview(toReview(result.rigs));
    if (!ownKey) setUsed((count) => (count ?? 0) + 1);
  }

  function update(next: ReviewRig) {
    setReview((current) =>
      current
        ? current.map((rig) => (rig.key === next.key ? next : rig))
        : current,
    );
  }

  async function handleAdd() {
    if (!review || saving) return;
    setSaving(true);
    const service = garageService();
    const left: ReviewRig[] = [];
    let added = 0;
    for (const rig of review) {
      if (!rig.include) {
        left.push(rig);
        continue;
      }
      try {
        const specs: Record<string, string> = {};
        for (const spec of rig.specs) specs[spec.name] = spec.value;
        const created = await service.createVehicle({
          ownerId: userId,
          name: rig.name,
          type: rig.type satisfies VehicleType,
          ...(rig.make?.trim() ? { make: rig.make } : {}),
          ...(rig.model?.trim() ? { model: rig.model } : {}),
          ...(rig.notes?.trim() ? { notes: rig.notes } : {}),
          ...(rig.specs.length > 0 ? { specs } : {}),
          ...(rig.purchasedOn ? { purchasedOn: rig.purchasedOn } : {}),
          ...(rig.purchasePrice === undefined
            ? {}
            : { purchasePrice: rig.purchasePrice }),
        });
        for (const part of rig.parts) {
          if (!part.name.trim() || !part.slot.trim()) continue;
          await service.installPart({
            vehicleId: created.id,
            slot: part.slot,
            name: part.name,
            ...(part.brand?.trim() ? { brand: part.brand } : {}),
          });
        }
        added += 1;
      } catch {
        left.push({
          ...rig,
          error:
            "This rig could not be added. Check it has a name, then try again.",
        });
      }
    }
    setSaving(false);
    const failed = left.filter((rig) => rig.error !== undefined).length;
    track("Import Saved", { rigs: added, of: review.length });
    if (added > 0) {
      toast(added === 1 ? "Added 1 rig." : `Added ${String(added)} rigs.`);
    }
    if (failed > 0) {
      // Keep only what still needs attention on screen.
      const remaining = left.filter((rig) => rig.error !== undefined);
      setReview(remaining);
      saveImportDraft(userId, remaining);
      return;
    }
    clearImportDraft(userId);
    router.push("/garage");
  }

  if (review) {
    const chosen = review.filter((rig) => rig.include).length;
    const flagged = review.filter((rig) => rig.unverified.length > 0).length;
    return (
      <div className="flex flex-col gap-4 pb-24">
        <div className="flex max-w-3xl flex-col gap-1">
          <SectionHeading>
            {review.length === 1
              ? "1 rig found"
              : `${String(review.length)} rigs found`}
          </SectionHeading>
          <p className="text-fg-muted">
            Check each one against your list. Fix anything that was misread,
            untick any you do not want, then add them. Nothing has been added
            yet.
            {flagged > 0
              ? ` ${String(flagged)} ${flagged === 1 ? "has" : "have"} details that were not found in your list.`
              : ""}
          </p>
        </div>
        <ul className="flex flex-col gap-3">
          {review.map((rig) => (
            <ReviewCard key={rig.key} rig={rig} onChange={update} />
          ))}
        </ul>
        <div className="glass fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border px-4 py-3 sm:bottom-0 lg:left-(--sidebar-w)">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
            <Button
              variant="confirm"
              aria-disabled={chosen === 0 || saving}
              onClick={() => void handleAdd()}
            >
              <IconPlus aria-hidden className="size-5" />
              {saving
                ? "Adding…"
                : chosen === 1
                  ? "Add 1 rig"
                  : `Add ${String(chosen)} rigs`}
            </Button>
            <Button
              variant="ghost"
              aria-disabled={saving}
              onClick={() => {
                if (saving) return;
                clearImportDraft(userId);
                setReview(null);
                toast("Import discarded. Nothing was added.");
              }}
            >
              Discard
            </Button>
            <p role="status" className="text-sm text-fg-muted">
              {chosen} of {review.length} ticked
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <SourceStep
      freeLeft={used === null ? null : Math.max(0, FREE_IMPORTS - used)}
      busy={busy}
      problem={problem}
      onRead={(text, source) => void handleRead(text, source)}
    />
  );
}

/** Import rigs from a person's own list: paste or upload, then review. */
export function ImportScreen({
  assistantEnabled,
}: {
  /** Whether the assistant is switched on for this deployment. */
  assistantEnabled: boolean;
}) {
  const session = useSession();
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/garage"
        className="-mb-3 self-start text-sm font-medium text-secondary hover:underline"
      >
        Back to the garage
      </Link>
      <PageHeader title="Import rigs" />
      {session.status === "loading" ? (
        <div className="flex max-w-3xl flex-col gap-3">
          <p role="status" className="sr-only">
            Loading
          </p>
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-56 rounded-card" />
        </div>
      ) : !assistantEnabled ? (
        <ImportLocked reason="off" />
      ) : session.status === "guest" ? (
        <ImportLocked reason="guest" />
      ) : (
        <ImportForAccount userId={session.userId} />
      )}
    </div>
  );
}
