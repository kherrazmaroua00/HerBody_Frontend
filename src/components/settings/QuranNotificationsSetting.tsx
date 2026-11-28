"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, getPushState, type PushState } from "@/lib/api/web-push";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple";

const STATE_TEXT: Record<Exclude<PushState, "on" | "off">, string> = {
  unsupported: "This browser can’t receive notifications. On iPhone, add HerBody to your Home Screen first.",
  "missing-key": "Notifications are not configured yet. The public push key is missing.",
  denied: "Notifications are blocked for this site. Allow them in your browser settings, then come back.",
};

/** Switch that subscribes or unsubscribes this browser from Quranic reminders. */
export default function QuranNotificationsSetting() {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getPushState().then((current) => {
      if (active) setState(current);
    });
    return () => {
      active = false;
    };
  }, []);

  async function toggle() {
    const turningOn = state !== "on";
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (turningOn) await enablePush();
      else await disablePush();
      setMessage(
        turningOn
          ? "Quran notifications are on for this browser."
          : "Quran notifications are off. Your saved verses stay on Home.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setState(await getPushState());
      setBusy(false);
    }
  }

  const on = state === "on";
  const blocked = state === "unsupported" || state === "missing-key" || state === "denied";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Quran notifications</p>
          <p className="mt-0.5 text-xs leading-5 text-ink/55">
            After a check-in, receive a verse that fits how you feel. The latest one appears on your Home page.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Quran notifications"
          disabled={busy || state === "loading" || (blocked && !on)}
          onClick={() => void toggle()}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${
            on ? "bg-brand-purple" : "bg-[#e4d6ee]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${on ? "left-6" : "left-1"}`}
          />
        </button>
      </div>
      <p
        className={`mt-2 min-h-5 text-xs leading-5 ${error ? "text-red-700" : blocked ? "text-ink/60" : "text-brand-purple"}`}
        role={error ? "alert" : "status"}
        aria-live="polite"
      >
        {busy ? (on ? "Turning off…" : "Turning on…") : error || message || (blocked ? STATE_TEXT[state] : "")}
      </p>
      <p className="text-[11px] leading-4 text-ink/45">
        Optional and off by default. Verses come from a reviewed library; the notification never shows your mood.
      </p>
    </div>
  );
}
