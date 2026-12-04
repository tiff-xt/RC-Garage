"use client";

import { MessageSources } from "./message-sources";
import { brand } from "@rc-fleets/core";
import { Button, buttonStyles, cn, Skeleton } from "@rc-fleets/ui";
import {
  IconArrowLeft,
  IconCircleCheck,
  IconPlus,
  IconSend2,
  IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type SyntheticEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  chatErrorMessage,
  deleteThread,
  listMessages,
  listThreads,
  ownKeyWouldHelp,
  sendMessage,
  setProposalStatus,
  type ChatMessage,
  type ChatThread,
} from "@/lib/chat";
import {
  savesItself,
  describeProposal,
  type ChatProposal,
} from "@/lib/chat-types";
import { aiProviders } from "@/lib/ai-providers";
import { track } from "@/lib/analytics";
import { formatDate } from "@/lib/dates";
import { useOwnKey } from "@/lib/own-key";
import { garageService, useGarage } from "@/lib/use-garage";

export interface ChatPanelProps {
  /** Limits the panel to one rig's conversations and starts new ones on it. */
  vehicleId?: string;
  vehicleName?: string;
  /** A shorter panel, for use inside a dialog. */
  compact?: boolean;
  /**
   * A message typed before the panel opened, such as in the dock on a rig's
   * page. It is sent once the panel has found the conversation to carry on.
   */
  initialMessage?: string;
}

type View = { kind: "list" } | { kind: "thread"; threadId: string | null };

/** Writes one confirmed proposal to the garage, marked as coming from chat. */
/** Takes a saved change back. Null when the change cannot be undone. */
type Undo = (() => Promise<void>) | null;

/** Saves one proposed change, and says how to undo it if that is possible. */
async function applyProposal(
  proposal: ChatProposal,
  ownerId: string,
): Promise<Undo> {
  const service = garageService();
  switch (proposal.kind) {
    case "add_rig": {
      const rig = await service.createVehicle({
        ownerId,
        name: proposal.name,
        type: proposal.type,
        ...(proposal.make ? { make: proposal.make } : {}),
        ...(proposal.model ? { model: proposal.model } : {}),
        ...(proposal.notes ? { notes: proposal.notes } : {}),
        ...(proposal.purchasedOn ? { purchasedOn: proposal.purchasedOn } : {}),
        ...(proposal.purchasePrice === undefined
          ? {}
          : { purchasePrice: proposal.purchasePrice }),
      });
      for (const part of proposal.parts ?? []) {
        await service.installPart({
          vehicleId: rig.id,
          slot: part.slot,
          name: part.name,
          ...(part.brand ? { brand: part.brand } : {}),
          source: "chat",
        });
      }
      return () => service.deleteVehicle(rig.id);
    }
    case "install_part":
      await service.installPart({
        vehicleId: proposal.vehicleId,
        slot: proposal.slot,
        name: proposal.name,
        ...(proposal.brand ? { brand: proposal.brand } : {}),
        ...(proposal.price === undefined ? {} : { price: proposal.price }),
        keepReplaced: proposal.keepReplaced ?? false,
        ...(proposal.note ? { note: proposal.note } : {}),
        source: "chat",
      });
      return null;
    case "remove_part":
      await service.removePart({
        vehicleId: proposal.vehicleId,
        componentId: proposal.componentId,
        keep: proposal.keep ?? false,
        source: "chat",
      });
      return null;
    case "log_entry": {
      const entry = await service.addNote({
        vehicleId: proposal.vehicleId,
        summary: proposal.summary,
        ...(proposal.detail ? { detail: proposal.detail } : {}),
        type: proposal.entryKind,
        source: "chat",
      });
      return () => service.deleteEntry(entry.id);
    }
    case "log_run": {
      const run = await service.logRun({
        vehicleId: proposal.vehicleId,
        packs: proposal.packs,
        batteryIds: proposal.batteries?.map((battery) => battery.id) ?? [],
        ...(proposal.note ? { note: proposal.note } : {}),
        source: "chat",
      });
      // Deleting the entry would not take back battery cycles.
      return proposal.batteries?.length
        ? null
        : () => service.deleteEntry(run.id);
    }
    case "add_todo": {
      const todo = await service.addTodo({
        vehicleId: proposal.vehicleId,
        text: proposal.text,
      });
      return () =>
        service.deleteTodo({ vehicleId: proposal.vehicleId, todoId: todo.id });
    }
    case "add_reminder": {
      const reminder = await service.addReminder({
        vehicleId: proposal.vehicleId,
        title: proposal.title,
        ...(proposal.everyRuns ? { everyRuns: proposal.everyRuns } : {}),
        ...(proposal.everyDays ? { everyDays: proposal.everyDays } : {}),
      });
      return () =>
        service.deleteReminder({
          vehicleId: proposal.vehicleId,
          reminderId: reminder.id,
        });
    }
    case "complete_reminder":
      await service.completeReminder({
        vehicleId: proposal.vehicleId,
        reminderId: proposal.reminderId,
      });
      return null;
    case "fit_spare":
      await service.fitSpare({
        itemId: proposal.itemId,
        vehicleId: proposal.vehicleId,
        source: "chat",
      });
      return null;
  }
}

/*
 * How to take back changes saved without asking, by the reply they came
 * from. Held outside the panel so closing and reopening the chat keeps the
 * Undo. It lasts for this visit: after a reload, changes are removed by hand.
 */
const undoSteps = new Map<string, (() => Promise<void>)[]>();

interface ProposalCardProps {
  message: ChatMessage;
  /** Who new rigs are added for. */
  ownerId: string;
  onSettled: () => void;
  /** Present while a change saved in this visit can still be taken back. */
  onUndo?: (() => Promise<void>) | undefined;
}

/**
 * The assistant never changes the garage itself. It prepares a change, and
 * this card is where the person saves or drops it.
 */
function ProposalCard({
  message,
  ownerId,
  onSettled,
  onUndo,
}: ProposalCardProps) {
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function handleConfirm() {
    setWorking(true);
    setProblem(null);
    let saved = 0;
    try {
      for (const proposal of message.proposals) {
        await applyProposal(proposal, ownerId);
        saved += 1;
      }
      await setProposalStatus(message.id, "confirmed");
      track("Chat Change Saved", { changes: saved, auto: false });
      onSettled();
    } catch {
      if (saved > 0) {
        // Part of it is in the history now, so close the card to stop a
        // second press saving that part twice.
        await setProposalStatus(message.id, "confirmed").catch(() => undefined);
        onSettled();
      }
      setProblem(
        saved > 0
          ? "Only part of this could be saved. Check the rig's history."
          : "This could not be saved. The rig or part may have changed since, or a detail may be missing.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function handleDismiss() {
    setWorking(true);
    try {
      await setProposalStatus(message.id, "dismissed");
      track("Chat Change Dismissed");
      onSettled();
    } catch {
      setProblem("This could not be dismissed. Try again.");
    } finally {
      setWorking(false);
    }
  }

  // To-dos and reminders are saved to the rig, not written to its history.
  const adds = message.proposals.filter((p) => p.kind === "add_rig").length;
  const toHistory = message.proposals.some(
    (proposal) =>
      proposal.kind !== "add_todo" &&
      proposal.kind !== "add_reminder" &&
      proposal.kind !== "add_rig",
  );
  const saveLabel =
    adds > 0 && adds === message.proposals.length
      ? adds === 1
        ? "Add rig"
        : `Add ${adds} rigs`
      : toHistory
        ? "Save to history"
        : "Save";
  const savedLabel =
    adds > 0 && adds === message.proposals.length
      ? adds === 1
        ? "Added to your garage"
        : `${adds} rigs added to your garage`
      : toHistory
        ? "Saved to history"
        : "Saved";

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-card border border-control bg-surface-raised/60 p-4 text-fg">
      <ul className="flex flex-col gap-1.5">
        {message.proposals.map((proposal) => (
          <li key={describeProposal(proposal)} className="font-semibold">
            {describeProposal(proposal)}
          </li>
        ))}
      </ul>
      {message.proposalStatus === "pending" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="confirm"
            disabled={working}
            onClick={() => void handleConfirm()}
          >
            {saveLabel}
          </Button>
          <Button
            variant="ghost"
            disabled={working}
            onClick={() => void handleDismiss()}
          >
            Dismiss
          </Button>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-sm text-fg-muted">
          {message.proposalStatus === "confirmed" ? (
            <>
              <IconCircleCheck aria-hidden className="size-5" />
              {savedLabel}
            </>
          ) : (
            "Nothing was saved"
          )}
          {message.proposalStatus === "confirmed" && onUndo ? (
            <Button
              variant="ghost"
              className="ml-auto text-fg"
              disabled={working}
              onClick={() => {
                setWorking(true);
                setProblem(null);
                void onUndo()
                  .catch(() => {
                    setProblem("This could not be undone. Remove it by hand.");
                  })
                  .finally(() => {
                    setWorking(false);
                  });
              }}
            >
              Undo
            </Button>
          ) : null}
        </p>
      )}
      <p role="status" className={problem ? "text-danger-text" : "sr-only"}>
        {problem}
      </p>
    </div>
  );
}

// The person's words sit in a bubble on the right. The assistant's replies
// run the full width with no box around them, which keeps long answers and
// confirm cards from being squeezed into a column.
const mine =
  "max-w-[85%] self-end rounded-3xl rounded-br-md bg-fg px-4 py-2.5 font-medium break-words whitespace-pre-wrap text-bg";
const theirs = "w-full self-start break-words whitespace-pre-wrap";

/**
 * The Chat page's two panes: earlier chats down the side and the open one
 * beside them. On small screens only one shows at a time.
 */
function PageLayout({
  list,
  listOpen,
  children,
}: {
  list: ReactNode;
  /** On small screens, show the list instead of the conversation. */
  listOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <aside
        aria-label="Chats"
        className={cn("flex-col", listOpen ? "flex" : "hidden lg:flex")}
      >
        {list}
      </aside>
      <div
        className={cn(
          "min-w-0 rounded-card border border-border bg-surface p-4 sm:p-5",
          listOpen && "hidden lg:block",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Conversations with the assistant: a list of earlier ones and the one that
 * is open. The same panel serves the Chat page and the Ask dialog on a rig.
 */
export function ChatPanel({
  vehicleId,
  vehicleName,
  compact,
  initialMessage,
}: ChatPanelProps) {
  const garage = useGarage();
  const [threads, setThreads] = useState<ChatThread[] | null>(null);
  const [view, setView] = useState<View>({ kind: "thread", threadId: null });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [undoable, setUndoable] = useState<ReadonlySet<string>>(
    () => new Set(undoSteps.keys()),
  );
  const [draft, setDraft] = useState("");
  // A message typed before opening shows at once, while the panel loads.
  const [sending, setSending] = useState<string | null>(initialMessage ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  /** Shown under a problem that a trip to Settings can sort out. */
  const [keyLink, setKeyLink] = useState<string | null>(null);
  const ownKey = useOwnKey();
  const provider = ownKey
    ? aiProviders[ownKey.provider].label
    : brand.legal.aiProvider;
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
  const inputId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  /** The conversation on screen, so a slow load of another one is ignored. */
  const openThread = useRef<string | null>(null);

  const rigNames = new Map(
    (garage?.data.vehicles ?? []).map((vehicle) => [vehicle.id, vehicle.name]),
  );

  async function showThread(threadId: string): Promise<ChatMessage[]> {
    openThread.current = threadId;
    try {
      const loaded = await listMessages(threadId);
      if (openThread.current === threadId) setMessages(loaded);
      return loaded;
    } catch {
      if (openThread.current === threadId) {
        setProblem("This chat could not be loaded. Try again.");
      }
      return [];
    }
  }

  /**
   * Saves a reply's changes without asking, when every one of them can be
   * undone. Only ever called for the reply that has just arrived, so opening
   * an old conversation never saves anything by itself.
   */
  async function saveAtOnce(reply: ChatMessage, threadId: string) {
    if (!garage) return;
    const taken: Undo[] = [];
    try {
      for (const proposal of reply.proposals) {
        taken.push(await applyProposal(proposal, garage.ownerId));
      }
    } catch {
      // Nothing saved: leave the card asking, so it can be tried by hand.
      if (taken.length === 0) return;
      setProblem("Only part of that could be saved. Check the garage.");
    }
    await setProposalStatus(reply.id, "confirmed").catch(() => undefined);
    track("Chat Change Saved", { changes: taken.length, auto: true });
    undoSteps.set(
      reply.id,
      taken.filter((undo) => undo !== null),
    );
    setUndoable(new Set(undoSteps.keys()));
    await showThread(threadId);
  }

  async function handleUndo(messageId: string, threadId: string) {
    const steps = undoSteps.get(messageId) ?? [];
    // Newest first, so a rig's own entries go before anything they rest on.
    for (const undo of [...steps].reverse()) await undo();
    undoSteps.delete(messageId);
    setUndoable(new Set(undoSteps.keys()));
    await setProposalStatus(messageId, "dismissed");
    track("Chat Change Undone");
    await showThread(threadId);
  }

  // Keep the newest message in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  function refreshThreads() {
    listThreads(vehicleId)
      .then(setThreads)
      .catch(() => undefined);
  }

  function handleOpen(threadId: string) {
    setProblem(null);
    setMessages([]);
    setView({ kind: "thread", threadId });
    void showThread(threadId);
  }

  function handleNew() {
    openThread.current = null;
    setProblem(null);
    setMessages([]);
    setView({ kind: "thread", threadId: null });
  }

  async function handleDelete(threadId: string) {
    try {
      await deleteThread(threadId);
      setConfirmingDelete(null);
      const left = (threads ?? []).filter((thread) => thread.id !== threadId);
      setThreads(left);
      if (left.length === 0) handleNew();
    } catch {
      setProblem("That chat could not be deleted. Try again.");
    }
  }

  async function handleSend(
    text: string,
    threadId = view.kind === "thread" ? view.threadId : null,
  ) {
    setSending(text);
    setDraft("");
    setProblem(null);
    setKeyLink(null);
    const result = await sendMessage({
      message: text,
      ...(threadId ? { threadId } : vehicleId ? { vehicleId } : {}),
    });
    if (!result.ok) {
      if (result.error === "daily_limit" || result.error === "busy") {
        track("Chat Limit Reached", {
          limit: result.error === "busy" ? "shared quota" : "daily",
        });
      }
      setProblem(chatErrorMessage(result.error, result.limit));
      setKeyLink(
        ownKeyWouldHelp(result.error)
          ? "Keep going with your own AI key"
          : result.error.startsWith("own_key")
            ? "Open your AI key settings"
            : null,
      );
      setDraft(text);
      setSending(null);
      return;
    }
    track("Chat Message Sent", {
      from: vehicleId ? "rig" : "chat page",
      ownKey: ownKey !== null,
    });
    setRemaining(result.remainingToday);
    setView({ kind: "thread", threadId: result.threadId });
    const loaded = await showThread(result.threadId);
    const reply = loaded.at(-1);
    if (
      reply?.role === "assistant" &&
      reply.proposalStatus === "pending" &&
      reply.proposals.length > 0 &&
      reply.proposals.every(savesItself)
    ) {
      await saveAtOnce(reply, result.threadId);
    }
    setSending(null);
    refreshThreads();
  }

  // Sends the message the panel was opened with, into the conversation the
  // first load settled on. Says whether there was one to send.
  const sendFirst = useEffectEvent((threadId: string | null): boolean => {
    if (!initialMessage) return false;
    void handleSend(initialMessage, threadId);
    return true;
  });

  // First load: carry on the latest conversation about this rig, or show
  // the list. With no earlier chats, start a new one.
  useEffect(() => {
    let cancelled = false;
    listThreads(vehicleId)
      .then((loaded) => {
        if (cancelled) return;
        setThreads(loaded);
        const latest = loaded[0];
        if (latest && vehicleId) {
          setView({ kind: "thread", threadId: latest.id });
          void showThread(latest.id).then(() => {
            if (!cancelled) sendFirst(latest.id);
          });
        } else if (!sendFirst(null) && latest && compact) {
          // Nothing to send and earlier chats exist: show the list. The
          // Chat page keeps the list beside a new chat instead.
          setView({ kind: "list" });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setThreads([]);
        setSending(null);
        setProblem("Your chats could not be loaded. Try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleId, compact]);

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (text && !sending) void handleSend(text);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line.
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  // In the sheet on a rig's page the conversation takes most of the screen.
  const height = compact ? "h-[58dvh] sm:h-[52dvh]" : "h-[min(60dvh,38rem)]";

  // With a message already on its way, skip the loading line and show it.
  if (threads === null && !sending) {
    return (
      <div className="flex flex-col gap-3 py-2">
        <p role="status" className="sr-only">
          Loading your chats
        </p>
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
        <Skeleton className="h-11 w-2/3" />
      </div>
    );
  }

  const known = threads ?? [];

  // Earlier chats, newest first, with the way to start another.
  const listPane = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-fg-muted">
          {vehicleName ? `Chats about ${vehicleName}` : "Your chats"}
        </h2>
        <Button size="sm" variant="secondary" onClick={handleNew}>
          <IconPlus aria-hidden className="size-4" />
          New chat
        </Button>
      </div>
      {known.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Nothing here yet. Your chats are kept so you can pick one up again.
        </p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {known.map((thread) => {
            const rig = thread.vehicleId
              ? rigNames.get(thread.vehicleId)
              : undefined;
            return (
              <li
                key={thread.id}
                className={cn(
                  "flex items-center gap-1 rounded-control pr-1 transition-colors hover:bg-surface-raised",
                  view.kind === "thread" &&
                    view.threadId === thread.id &&
                    "bg-surface-raised",
                )}
              >
                {confirmingDelete === thread.id ? (
                  <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-1.5 pl-3 text-sm">
                    <p className="font-semibold">Delete this chat?</p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDelete(thread.id)}
                      >
                        Delete
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setConfirmingDelete(null);
                        }}
                      >
                        Keep
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleOpen(thread.id);
                      }}
                      aria-current={
                        view.kind === "thread" && view.threadId === thread.id
                          ? "true"
                          : undefined
                      }
                      className="flex min-h-11 min-w-0 flex-1 flex-col justify-center rounded-control py-1.5 pl-3 text-left text-sm"
                    >
                      <span className="truncate font-semibold">
                        {thread.title}
                      </span>
                      <span className="text-xs text-fg-muted">
                        {rig ? `${rig}, ` : ""}
                        <time dateTime={thread.updatedAt}>
                          {formatDate(thread.updatedAt)}
                        </time>
                      </span>
                    </button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="w-8 shrink-0 px-0 text-fg-muted hover:text-danger-text"
                      aria-label={`Delete chat: ${thread.title}`}
                      onClick={() => {
                        setConfirmingDelete(thread.id);
                      }}
                    >
                      <IconTrash aria-hidden className="size-4" />
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  if (view.kind === "list") {
    const status = (
      <p role="status" className={problem ? "text-danger-text" : "sr-only"}>
        {problem}
      </p>
    );
    if (compact) {
      return (
        <div className="flex flex-col gap-3">
          {listPane}
          {status}
        </div>
      );
    }
    return (
      <PageLayout list={listPane} listOpen>
        <div className="flex flex-col items-start gap-3">
          <p className="text-fg-muted">
            Pick a chat to carry on, or start a new one.
          </p>
          <Button onClick={handleNew}>
            <IconPlus aria-hidden className="size-5" />
            New chat
          </Button>
          {status}
        </div>
      </PageLayout>
    );
  }

  const isNew = view.threadId === null && !sending;
  const examples = vehicleName
    ? [
        "I ran 2 packs today",
        `What is due on ${vehicleName}?`,
        `What did I change last on ${vehicleName}?`,
      ]
    : garage && garage.data.vehicles.length === 0
      ? [
          "Help me add my rigs",
          "How do I pick a pinion for more top speed?",
          "What does the KV rating on a motor mean?",
        ]
      : [
          "What maintenance is due across my rigs?",
          "Which battery has the most cycles?",
          "How do I pick a pinion for more top speed?",
        ];

  const conversation = (
    <div className="flex flex-col gap-3">
      {known.length > 0 ? (
        <div
          className={cn(
            "-my-1 flex flex-wrap items-center justify-between gap-2",
            // On the Chat page at this width the list is always beside it.
            !compact && "lg:hidden",
          )}
        >
          <Button
            variant="ghost"
            className="-ml-3 text-fg-muted"
            onClick={() => {
              openThread.current = null;
              setConfirmingDelete(null);
              setView({ kind: "list" });
            }}
          >
            <IconArrowLeft aria-hidden className="size-5" />
            {vehicleName ? `Chats about ${vehicleName}` : "All chats"}
          </Button>
          {view.threadId ? (
            <Button variant="ghost" className="-mr-3" onClick={handleNew}>
              <IconPlus aria-hidden className="size-5" />
              New chat
            </Button>
          ) : null}
        </div>
      ) : null}

      <div
        ref={scroller}
        // Scrollable regions need to be reachable by keyboard.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="log"
        aria-label="Conversation"
        className={cn(
          "-mx-1 flex flex-col gap-5 overflow-y-auto px-1 py-2",
          height,
        )}
      >
        {isNew ? (
          <div className="m-auto flex max-w-sm flex-col items-center gap-4 text-center">
            <p className="text-fg-muted">
              {vehicleName
                ? `Tell me what you did to ${vehicleName}, or ask anything about it. I can see its parts, history, reminders, to-dos and costs.`
                : garage && garage.data.vehicles.length === 0
                  ? "List the rigs you own and I will add them all at once. A name or model each is enough to start."
                  : "Tell me what you changed on a rig, or ask anything. I can see every rig, battery and spare part in your garage."}
            </p>
            <ul className="flex flex-col gap-2">
              {examples.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!sending) void handleSend(example);
                    }}
                    className="min-h-10 w-full rounded-full bg-surface-raised px-4 py-2 text-[0.9375rem] font-medium transition-colors hover:bg-border-strong/25"
                  >
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {messages.map((message) => (
          <div
            key={message.id}
            className={message.role === "user" ? mine : theirs}
          >
            <span className="sr-only">
              {message.role === "user" ? "You: " : "Assistant: "}
            </span>
            {message.content}
            <MessageSources sources={message.sources} />
            {message.proposals.length > 0 ? (
              <ProposalCard
                message={message}
                ownerId={garage?.ownerId ?? ""}
                onUndo={
                  view.threadId && undoable.has(message.id)
                    ? () => handleUndo(message.id, view.threadId ?? "")
                    : undefined
                }
                onSettled={() => {
                  if (view.threadId) void showThread(view.threadId);
                }}
              />
            ) : null}
          </div>
        ))}
        {sending ? (
          <>
            <div className={mine}>
              <span className="sr-only">You: </span>
              {sending}
            </div>
            <div className={cn(theirs, "text-fg-muted")}>Working on it…</div>
          </>
        ) : null}
      </div>

      <p role="status" className={problem ? "text-danger-text" : "sr-only"}>
        {problem}
      </p>
      {problem && keyLink ? (
        <Link
          href="/settings#ai-key"
          className={buttonStyles({
            variant: "secondary",
            className: "self-start",
          })}
        >
          {keyLink}
        </Link>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-1 rounded-[1.75rem] border border-control bg-surface-raised/60 p-1.5 transition-colors has-[textarea:focus-visible]:border-secondary has-[textarea:focus-visible]:shadow-[inset_0_0_0_1px_var(--color-secondary)]"
      >
        <label htmlFor={inputId} className="sr-only">
          Message
        </label>
        <textarea
          id={inputId}
          rows={1}
          maxLength={2000}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          // Opened empty from a rig's page, the next thing to do is type.
          // Opened with a message, the reply is what matters, so the phone
          // keyboard stays out of its way.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={compact && !initialMessage}
          placeholder={vehicleName ? `Message about ${vehicleName}` : "Message"}
          // Grows with what is typed, up to about five lines.
          // The pill around it shows focus on its own edge, so the box inside has none.
          className="field-sizing-content max-h-36 min-h-11 w-full min-w-0 resize-none rounded-3xl bg-transparent px-3 py-2.5 text-base text-fg shadow-none outline-none placeholder:text-fg-muted focus-visible:shadow-none"
        />
        <Button
          type="submit"
          aria-label="Send"
          className="w-11 shrink-0 rounded-full px-0"
          disabled={!draft.trim() || sending !== null}
        >
          <IconSend2 aria-hidden className="size-5" />
        </Button>
      </form>
      <p className="text-center text-xs text-fg-muted">
        {remaining !== null && remaining <= 5
          ? `${String(remaining)} ${remaining === 1 ? "message" : "messages"} left today. `
          : ""}
        {ownKey ? `Using your own ${provider} key. ` : ""}
        Your message and garage details go to {provider} to write the answer.{" "}
        <Link href="/privacy" className="text-secondary underline">
          Privacy
        </Link>
      </p>
    </div>
  );

  if (compact) return conversation;
  return <PageLayout list={listPane}>{conversation}</PageLayout>;
}
