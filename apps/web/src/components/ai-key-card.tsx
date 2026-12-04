"use client";

import { brand } from "@rc-fleets/core";
import {
  Button,
  Card,
  SectionHeading,
  SelectField,
  TextField,
  toast,
} from "@rc-fleets/ui";
import { IconTrash } from "@tabler/icons-react";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import {
  aiProviderIds,
  aiProviders,
  ownKeySchema,
  type AiProviderId,
} from "@/lib/ai-providers";
import { track } from "@/lib/analytics";
import { textValue, type FormStatusState } from "@/lib/forms";
import { removeOwnKey, saveOwnKey, useOwnKey } from "@/lib/own-key";
import { FormStatus } from "./form-status";

const providerOptions = aiProviderIds.map((id) => ({
  value: id,
  label: aiProviders[id].label,
}));

/**
 * Lets a person run the assistant on their own AI account, past the free
 * daily messages. The key is kept in this browser only.
 */
export function AiKeyCard() {
  const saved = useOwnKey();
  const [provider, setProvider] = useState<AiProviderId | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<FormStatusState | null>(null);

  const card = useRef<HTMLDivElement>(null);

  // Links from chat point here. The card appears after the page has loaded,
  // too late for the browser to jump to it by itself.
  useEffect(() => {
    if (window.location.hash === "#ai-key") card.current?.scrollIntoView();
  }, []);

  const chosen = aiProviders[provider ?? saved?.provider ?? "groq"];

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = ownKeySchema.safeParse({
      provider: chosen.id,
      apiKey: textValue(form, "apiKey"),
      model: textValue(form, "model") || undefined,
    });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(
        field === "model"
          ? "Model names use letters, numbers, dots, dashes and slashes only."
          : "Paste the whole key, with no spaces.",
      );
      setStatus({ tone: "error", message: "Not saved. Check the fields." });
      return;
    }
    if (!saveOwnKey(parsed.data)) {
      setStatus({
        tone: "error",
        message:
          "This browser would not save the key. Check that storage is allowed.",
      });
      return;
    }
    track("Own AI Key Saved", { provider: chosen.id });
    setError(undefined);
    setReplacing(false);
    toast(`Saved. Chat now uses your ${chosen.label} key.`);
  }

  return (
    <Card ref={card} id="ai-key" className="flex scroll-mt-24 flex-col gap-4">
      <SectionHeading>Your own AI key</SectionHeading>
      <p className="text-fg-muted">
        Chat comes with free messages each day. To go past them, add a key from
        your own AI account. Replies are then made, and billed if your plan
        charges, on that account. With your own key the assistant can also
        search the web when your garage and the maker&rsquo;s manual don&rsquo;t
        have the answer, and lists the pages it used. Each search counts toward
        your AI account&rsquo;s usage. On Groq this needs a gpt-oss model.
      </p>

      {saved && !replacing ? (
        <>
          <p>
            Chat is using your{" "}
            <span className="font-semibold">
              {aiProviders[saved.provider].label}
            </span>{" "}
            key ending in{" "}
            <span className="font-semibold">{saved.apiKey.slice(-4)}</span>
            {saved.model ? `, with the model ${saved.model}` : ""}.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setReplacing(true);
                setStatus(null);
              }}
            >
              Change key
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                removeOwnKey();
                track("Own AI Key Removed");
                setProvider(null);
                toast("Key removed. Chat is back on the free messages.");
              }}
            >
              <IconTrash aria-hidden className="size-5" />
              Remove key
            </Button>
          </div>
        </>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-5"
        >
          <SelectField
            label="AI service"
            name="provider"
            options={providerOptions}
            value={chosen.id}
            onChange={(event) => {
              setProvider(event.target.value as AiProviderId);
            }}
          />
          <TextField
            label="API key"
            name="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required
            hint={`Create one at ${chosen.keysPage}.`}
            error={error}
          />
          <TextField
            label="Model (optional)"
            name="model"
            autoComplete="off"
            spellCheck={false}
            maxLength={120}
            hint={`Leave empty to use ${chosen.defaultModel}.`}
            defaultValue={
              saved?.provider === chosen.id ? (saved.model ?? "") : ""
            }
            key={chosen.id}
          />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="confirm">
              Save key
            </Button>
            {saved ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setReplacing(false);
                  setError(undefined);
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      )}
      <FormStatus status={status} />
      <p className="text-sm text-fg-muted">
        Your key is saved in this browser only, never in your {brand.name}{" "}
        account. It is sent with each chat message so the reply can be made,
        then forgotten. Add it again on each device you use, and remove it on
        any device you share.
      </p>
    </Card>
  );
}
