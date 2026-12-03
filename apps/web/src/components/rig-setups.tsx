"use client";

import { diffSpecs, type Setup, type Vehicle } from "@rc-fleets/core";
import { Button, Card, Dialog, SectionHeading, TextField } from "@rc-fleets/ui";
import { IconDeviceFloppy, IconTrash } from "@tabler/icons-react";
import { useState, type SyntheticEvent } from "react";
import { formatDate } from "@/lib/dates";
import {
  fieldErrorsFrom,
  textValue,
  type FieldErrors,
  type FormStatusState,
} from "@/lib/forms";
import { garageService } from "@/lib/use-garage";
import { FormStatus } from "./form-status";

const messages = {
  name: "Enter a name for the setup, in 1 to 60 characters.",
  notes: "Keep the notes under 1,000 characters.",
};

function SaveSetupForm({
  vehicleId,
  onDone,
  onCancel,
}: {
  vehicleId: string;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    try {
      const setup = await garageService().saveSetup({
        vehicleId,
        name: textValue(formData, "name"),
        notes: textValue(formData, "notes"),
      });
      onDone(`Saved the setup “${setup.name}”.`);
    } catch (error) {
      const fieldErrors = fieldErrorsFrom(error, messages);
      if (!fieldErrors) throw error;
      setErrors(fieldErrors);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="flex flex-col gap-4 rounded-control bg-surface-raised/60 p-4"
    >
      <TextField
        label="Setup name"
        name="name"
        hint="Such as: clay track, cold day."
        autoComplete="off"
        maxLength={60}
        required
        error={errors.name}
      />
      <TextField
        label="Notes (optional)"
        name="notes"
        autoComplete="off"
        maxLength={1000}
        error={errors.notes}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="confirm">
          Save setup
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/**
 * Named copies of the rig's specs. Each can be compared with the specs as
 * they are now, and put back.
 */
export function RigSetups({ vehicle }: { vehicle: Vehicle }) {
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Setup | null>(null);
  const [status, setStatus] = useState<FormStatusState | null>(null);
  const hasSpecs = Object.keys(vehicle.specs).length > 0;
  const done = (message: string) => {
    setSaving(false);
    setViewing(null);
    setStatus({ tone: "success", message });
  };
  const differences = viewing ? diffSpecs(viewing.specs, vehicle.specs) : [];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading>Setups</SectionHeading>
        {hasSpecs && !saving ? (
          <Button
            variant="secondary"
            onClick={() => {
              setSaving(true);
            }}
          >
            <IconDeviceFloppy aria-hidden className="size-5" />
            Save current
          </Button>
        ) : null}
      </div>
      {vehicle.setups.length === 0 && !saving ? (
        <p className="text-fg-muted">
          {hasSpecs
            ? "No setups saved. Save the specs as they are now under a name, then change things freely. You can compare or go back any time."
            : "Add some specs in Edit first. Then you can save them as a named setup to compare against or go back to."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {vehicle.setups.map((setup) => {
            const count = diffSpecs(setup.specs, vehicle.specs).length;
            return (
              <li
                key={setup.id}
                className="flex items-center justify-between gap-3 rounded-control bg-surface-raised/60 py-2 pr-1.5 pl-4"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold break-words">
                    {setup.name}
                  </span>
                  <span className="text-sm text-fg-muted">
                    Saved{" "}
                    <time dateTime={setup.savedAt}>
                      {formatDate(setup.savedAt)}
                    </time>
                    {", "}
                    {count === 0
                      ? "matches the rig now"
                      : count === 1
                        ? "1 difference from now"
                        : `${count} differences from now`}
                  </span>
                </div>
                <div className="flex shrink-0 items-center">
                  <Button
                    variant="secondary"
                    aria-label={`Compare the setup ${setup.name}`}
                    onClick={() => {
                      setViewing(setup);
                    }}
                  >
                    Compare
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-11 rounded-full px-0 text-danger-text hover:bg-danger-text/10"
                    aria-label={`Delete the setup ${setup.name}`}
                    onClick={() => {
                      void garageService()
                        .deleteSetup({
                          vehicleId: vehicle.id,
                          setupId: setup.id,
                        })
                        .then(() => {
                          done(`Deleted the setup “${setup.name}”.`);
                        });
                    }}
                  >
                    <IconTrash aria-hidden className="size-5" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {saving ? (
        <SaveSetupForm
          vehicleId={vehicle.id}
          onDone={done}
          onCancel={() => {
            setSaving(false);
          }}
        />
      ) : null}
      <FormStatus status={status} />

      <Dialog
        open={viewing !== null}
        onClose={() => {
          setViewing(null);
        }}
        title={viewing ? `Setup: ${viewing.name}` : "Setup"}
      >
        {viewing?.notes ? (
          <p className="whitespace-pre-wrap text-fg-muted">{viewing.notes}</p>
        ) : null}
        {differences.length === 0 ? (
          <p>The rig&rsquo;s specs match this setup exactly.</p>
        ) : (
          <>
            <table className="w-full text-left text-[0.9375rem]">
              <caption className="sr-only">
                Specs that differ between this setup and the rig now
              </caption>
              <thead>
                <tr className="text-sm text-fg-muted">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Spec
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    This setup
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Now
                  </th>
                </tr>
              </thead>
              <tbody>
                {differences.map((row) => (
                  <tr key={row.name} className="border-t border-border">
                    <th
                      scope="row"
                      className="py-2 pr-3 font-semibold break-words"
                    >
                      {row.name}
                    </th>
                    <td className="py-2 pr-3 break-words">
                      {row.saved ?? (
                        <span className="text-fg-muted">Not set</span>
                      )}
                    </td>
                    <td className="py-2 break-words">
                      {row.current ?? (
                        <span className="text-fg-muted">Not set</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[0.9375rem] text-fg-muted">
              Going back sets the rig&rsquo;s specs to this setup and logs each
              change in the history. Save the current specs first if you want to
              keep them.
            </p>
            <Button
              variant="confirm"
              className="self-start"
              onClick={() => {
                if (!viewing) return;
                const name = viewing.name;
                void garageService()
                  .applySetup({ vehicleId: vehicle.id, setupId: viewing.id })
                  .then((changed) => {
                    done(
                      `Went back to “${name}”. ${changed === 1 ? "1 spec" : `${changed} specs`} changed.`,
                    );
                  });
              }}
            >
              Go back to this setup
            </Button>
          </>
        )}
      </Dialog>
    </Card>
  );
}
