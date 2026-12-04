"use client";

import type * as Amplitude from "@amplitude/analytics-browser";

/*
 * Product analytics: which features get used, so the next thing built is
 * the thing people want. Sent to Amplitude, and only when
 * NEXT_PUBLIC_AMPLITUDE_API_KEY is set. Without the key every call here
 * does nothing and the Amplitude code is never downloaded.
 *
 * What is sent is deliberately thin:
 * - the name of an action and a few fixed labels (a rig's type, not its name)
 * - the kind of page, never its address, because addresses contain rig ids
 *   and private share links
 * - for signed-in people, their account's random id, never their email
 * Nothing a person types is ever sent: no rig names, notes, parts, chat
 * messages or feedback. Add events to the list below, not as loose strings,
 * so that this stays true.
 */

const apiKey = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY;

/** Every event the app can send, with the labels each one may carry. */
export interface AnalyticsEvents {
  "Page Viewed": { page: string };
  /** `method` is "email" or the name of a sign-in service, like "google". */
  "Signed Up": { method: string };
  "Logged In": { method: string };
  "Social Login Started": { provider: string; from: "login" | "signup" };
  "Social Login Failed": Record<string, never>;
  "Add Rig Opened": { from: "garage" | "empty garage" };
  "Garage Filtered": { by: "favorites" | "search" | "type" | "status" };
  "Garage Sorted": { by: string };
  "Rigs Deleted Together": { rigs: number };
  "Stock Model Picked": { model: string };
  "Stock Parts Added": { parts: number };
  "Reminder Preset Added": { title: string };
  "First Steps Finished": Record<string, never>;
  "First Steps Hidden": Record<string, never>;
  "Run Logged From Garage": Record<string, never>;
  "Chat Preview Opened": Record<string, never>;
  "Backup Nudge Clicked": Record<string, never>;
  "Backup Nudge Dismissed": Record<string, never>;
  "Rig Created": { type: string; hasDates?: boolean };
  "Rig Updated": Record<string, never>;
  "Rig Deleted": Record<string, never>;
  "Gear Filtered": { tab: "batteries" | "spares"; by: string };
  "Rig Duplicated": Record<string, never>;
  "Rig Favorited": { favorite: boolean };
  "Build Card Opened": Record<string, never>;
  "Build Card Saved": { how: "download" | "share" };
  "Part Installed": { source: string; hasBrand: boolean; hasPrice: boolean };
  "Part Removed": { source: string; kept: boolean };
  "Spare Added": Record<string, never>;
  "Spare Fitted": Record<string, never>;
  "Entry Added": { kind: string; source: string };
  "Run Logged": { source: string; batteries: number };
  "Battery Added": Record<string, never>;
  "Battery Cycle Added": Record<string, never>;
  "Reminder Added": { by: "runs" | "days" | "both" };
  "Reminder Done": { wasDue: boolean };
  "Reminder Deleted": Record<string, never>;
  /** `how` is "1 week", "1 month", "3 months" or "date". */
  "Item Snoozed": { kind: "reminder" | "todo"; how: string };
  "Snooze Ended": { kind: "reminder" | "todo" };
  "Todo Added": Record<string, never>;
  "Todo Ticked": { done: boolean };
  "Entry Edited": Record<string, never>;
  "Entry Deleted": Record<string, never>;
  "Photos Added": { count: number };
  "Chat Opened": { from: "dock message" | "dock button" | "dock starter" };
  "Chat Teaser Clicked": Record<string, never>;
  "Chat Demo Used": { step: string };
  "Chat Message Sent": { from: "rig" | "chat page"; ownKey: boolean };
  "Chat Limit Reached": { limit: "daily" | "shared quota" };
  "Chat Change Saved": { changes: number; auto: boolean };
  "Chat Change Undone": Record<string, never>;
  "Chat Change Dismissed": Record<string, never>;
  "Own AI Key Saved": { provider: string };
  "Own AI Key Removed": Record<string, never>;
  "Share Link Created": Record<string, never>;
  "Share Link Copied": Record<string, never>;
  "Sharing Stopped": Record<string, never>;
  "Shared Rig Viewed": { hasPhotos: boolean; hasHistory: boolean };
  "History Filtered": { by: "search" | "rig" | "kind" | "when" };
  "Photo Details Saved": { hasCaption: boolean };
  "Import Opened": { from: "garage" | "empty garage" };
  "Chat Focused": { from: "empty garage" };
  /** `source` is how the list came in. Nothing from the list is sent. */
  "Import Read": {
    source: "paste" | "file";
    rigs: number;
    flagged: number;
    ownKey: boolean;
  };
  "Import Failed": { reason: string };
  "Import Saved": { rigs: number; of: number };
  "Backup Downloaded": Record<string, never>;
  "Account Deleted": Record<string, never>;
  "Backup Loaded": { rigs: number };
  "Guest Garage Moved": { rigs: number };
  "Feedback Opened": { from: "menu" | "prompt" };
  "Feedback Sent": { kind: string };
}

type Client = typeof Amplitude;
let loading: Promise<Client | null> | undefined;

function client(): Promise<Client | null> {
  if (!apiKey || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("@amplitude/analytics-browser").then(
    (amplitude) => {
      amplitude.init(apiKey, {
        // Only what this file sends. No automatic capture of clicks, forms,
        // page addresses or network calls, and no switching it on remotely.
        autocapture: {
          attribution: true,
          sessions: true,
          pageViews: false,
          formInteractions: false,
          fileDownloads: false,
          elementInteractions: false,
          frustrationInteractions: false,
          networkTracking: false,
          webVitals: false,
          pageUrlEnrichment: false,
        },
        remoteConfig: { fetchRemoteConfig: false },
        // No cookies, and no IP address stored with events.
        identityStorage: "localStorage",
        trackingOptions: { ipAddress: false },
      });
      return amplitude;
    },
    // A blocked or failed download must never break the app.
    () => null,
  );
  return loading;
}

export const analyticsEnabled = Boolean(apiKey);

/** Records one action. Safe to call anywhere in the browser. */
export function track<Name extends keyof AnalyticsEvents>(
  name: Name,
  ...[properties]: AnalyticsEvents[Name] extends Record<string, never>
    ? []
    : [AnalyticsEvents[Name]]
): void {
  void client().then((amplitude) => {
    amplitude?.track(name, properties);
  });
}

/** Ties what follows to an account's random id, or to no account. */
export function identify(userId: string | null): void {
  void client().then((amplitude) => {
    if (!amplitude) return;
    if (userId) amplitude.setUserId(userId);
    else if (amplitude.getUserId()) amplitude.reset();
  });
}

/**
 * The kind of page for an address, with ids and tokens taken out:
 * "/garage/3f2a..." becomes "/garage/[id]".
 */
export function pageKind(pathname: string): string {
  if (pathname.startsWith("/shared/")) return "/shared/[token]";
  const rig = /^\/garage\/(?!new$|import$)[^/]+(\/edit)?$/.exec(pathname);
  if (rig) return `/garage/[id]${rig[1] ?? ""}`;
  return pathname;
}
