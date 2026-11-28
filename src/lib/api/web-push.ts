import { clearAccessToken, getAccessToken } from "@/lib/api/auth";

/*
 * Web Push for Quranic notifications.
 * The backend chooses the verse and when to send it; this module only lets the
 * browser receive it: register the service worker, ask permission, and save or
 * remove this browser's subscription (POST / DELETE /api/web-push/subscriptions).
 */

const SERVICE_WORKER_URL = "/sw.js";

export type PushState =
  | "unsupported" // the browser can't receive push (e.g. iPhone Safari outside a home-screen app)
  | "missing-key" // NEXT_PUBLIC_VAPID_PUBLIC_KEY is not configured
  | "denied" // the person blocked notifications for this site
  | "off"
  | "on";

type WebPushErrorKind = "unauthorized" | "denied" | "network" | "server" | "unsupported";
export type WebPushError = Error & { kind: WebPushErrorKind };

function pushError(kind: WebPushErrorKind, message: string): WebPushError {
  return Object.assign(new Error(message), { kind });
}

function apiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
}

function publicKey(): string {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** Registers the service worker (safe to call often). */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    return await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  } catch {
    return null;
  }
}

/** base64url VAPID key → bytes for pushManager.subscribe. */
function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const padded = `${key}${"=".repeat((4 - (key.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  return registration ? registration.pushManager.getSubscription() : null;
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (!publicKey()) return "missing-key";
  if (Notification.permission === "denied") return "denied";
  const subscription = await currentSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

async function sendSubscription(method: "POST" | "DELETE", body: object): Promise<void> {
  const token = getAccessToken();
  if (!token) throw pushError("unauthorized", "Please sign in to manage notifications.");
  if (!apiUrl()) throw pushError("server", "API configuration is missing.");

  let response: Response;
  try {
    response = await fetch(`${apiUrl()}/api/web-push/subscriptions`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw pushError("network", "Unable to reach the server. Check your connection and try again.");
  }
  if (response.status === 401) {
    clearAccessToken();
    throw pushError("unauthorized", "Your session has expired. Please sign in again.");
  }
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    const message =
      payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
        ? payload.message
        : "The notification settings could not be saved. Please try again.";
    throw pushError("server", message);
  }
}

/** Asks permission, subscribes this browser and saves the subscription on the server. */
export async function enablePush(): Promise<void> {
  if (!isPushSupported()) throw pushError("unsupported", "This browser can’t receive notifications.");
  const key = publicKey();
  if (!key) throw pushError("server", "Notifications are not configured yet (missing public key).");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw pushError("denied", "Notifications are blocked. Allow them for this site in your browser settings.");
  }

  const registration = await registerServiceWorker();
  if (!registration) throw pushError("unsupported", "The notification service could not start in this browser.");
  await navigator.serviceWorker.ready;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) }));

  try {
    await sendSubscription("POST", subscription.toJSON());
  } catch (error) {
    // Never leave the browser subscribed when the server didn't save it.
    await subscription.unsubscribe().catch(() => undefined);
    throw error;
  }
}

/** Removes the subscription on the server, then in the browser. */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await sendSubscription("DELETE", { endpoint: subscription.endpoint });
  await subscription.unsubscribe().catch(() => undefined);
}

/**
 * On sign-out: stop this device from receiving the account's reminders.
 * Best effort; never blocks signing out.
 */
export async function disablePushOnSignOut(): Promise<void> {
  try {
    const subscription = await currentSubscription();
    if (!subscription) return;
    await sendSubscription("DELETE", { endpoint: subscription.endpoint }).catch(() => undefined);
    await subscription.unsubscribe().catch(() => undefined);
  } catch {
    // Ignore: signing out must always work.
  }
}
