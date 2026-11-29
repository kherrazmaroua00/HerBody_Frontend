"use client";

import { Amiri } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import CheckInMoodIcon, { CHECKIN_MOOD_LABELS } from "@/components/home/CheckInMoodIcon";
import { getQuranicVerseHistory, type LatestQuranicVerse } from "@/lib/api/quranic";
import { DAILY_CHECKIN_MOODS, type DailyCheckinMood } from "@/lib/api/check-ins";
import { readStoredVerses } from "@/lib/quran-verses";

const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"] });

function isMood(value: string | null): value is DailyCheckinMood {
  return value !== null && (DAILY_CHECKIN_MOODS as readonly string[]).includes(value);
}

function dayLabel(item: LatestQuranicVerse): string {
  const value = item.checkinDate ?? item.verse.receivedAt;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "long", day: "numeric" }).format(date);
}

/** The user's verses from the backend, or those received on this device as a fallback. */
async function loadHistory(): Promise<LatestQuranicVerse[]> {
  const fromServer = await getQuranicVerseHistory(50);
  if (fromServer) return fromServer;
  const stored = await readStoredVerses();
  return stored.map((verse) => ({ mood: null, checkinDate: null, verse }));
}

function HistoryIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v4h4" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function VerseItem({ item, latest }: { item: LatestQuranicVerse; latest: boolean }) {
  return (
    <li className="rounded-2xl border border-[#f1e6f8] bg-[#fdfaff] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-ink">{dayLabel(item)}</span>
        {isMood(item.mood) && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/60 px-2.5 py-1 text-[11px] font-semibold text-brand-purple">
            <CheckInMoodIcon mood={item.mood} className="size-4" />
            {CHECKIN_MOOD_LABELS[item.mood]}
          </span>
        )}
        {latest && (
          <span className="rounded-full bg-brand-pink/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-pink">
            Latest
          </span>
        )}
      </div>
      <figure className="mt-3">
        {item.verse.arabicText && (
          <p lang="ar" dir="rtl" className={`${amiri.className} text-[22px] leading-[1.9] text-ink`}>
            {item.verse.arabicText}
          </p>
        )}
        {item.verse.translation && (
          <blockquote className={`${amiri.className} mt-1.5 text-[15px] italic leading-6 text-ink/70`}>
            {item.verse.translation}
          </blockquote>
        )}
        {(item.verse.reference || item.verse.translationName) && (
          <figcaption className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-ink/50">
            {item.verse.reference && (
              <span className="rounded-full border border-brand-pink/25 px-2 py-0.5 font-semibold text-brand-pink">
                {[item.verse.surahName, item.verse.reference].filter(Boolean).join(" · ")}
              </span>
            )}
            {item.verse.translationName && <span>{item.verse.translationName}</span>}
          </figcaption>
        )}
      </figure>
    </li>
  );
}

/**
 * "History" button that opens a side panel with every verse chosen for the
 * user's check-ins, newest first.
 */
export default function QuranVerseHistoryButton({ className = "" }: { className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LatestQuranicVerse[] | undefined>(undefined);

  const refresh = useCallback(async () => setItems(await loadHistory()), []);

  // Load when the panel opens, and keep it fresh while it is open.
  useEffect(() => {
    if (!open) return;
    void Promise.resolve().then(refresh);
    const onCheckin = () => void refresh();
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === "herbody-quran-verse") void refresh();
    };
    window.addEventListener("herbody-checkin-created", onCheckin);
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("herbody-checkin-created", onCheckin);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [open, refresh]);

  function show() {
    setOpen(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4b3cb] ${className}`}
      >
        <HistoryIcon className="size-4" />
        History
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="verse-history-title"
        onClose={() => setOpen(false)}
        // A click on the dimmed area (the dialog itself, outside the panel) closes it.
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        className="verse-history-panel m-0 ml-auto h-dvh max-h-none w-full max-w-md overflow-hidden bg-transparent p-0 backdrop:bg-[#2f1c33]/45 backdrop:backdrop-blur-[2px]"
      >
        <div className="flex h-full flex-col bg-white shadow-[-12px_0_40px_rgba(46,22,48,0.18)]">
          <header className="flex items-start justify-between gap-3 border-b border-[#f1e6f8] px-5 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-pink">A moment for you</p>
              <h2 id="verse-history-title" className="mt-0.5 text-lg font-bold text-ink">Your verse history</h2>
              <p className="text-xs text-ink/55">
                {items && items.length > 0
                  ? `${items.length} ${items.length === 1 ? "verse" : "verses"}, newest first`
                  : "The verses chosen for your check-ins"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close history"
              onClick={() => dialog.current?.close()}
              className="grid size-9 shrink-0 place-items-center rounded-full text-xl text-ink/60 transition hover:bg-lavender/50 hover:text-brand-purple focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple"
            >
              ×
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {items === undefined ? (
              <div className="grid gap-3" role="status" aria-label="Loading your verse history">
                {[0, 1, 2].map((i) => <span key={i} className="h-28 animate-pulse rounded-2xl bg-lavender/40" />)}
              </div>
            ) : items.length === 0 ? (
              <p className="rounded-2xl bg-[#fcf9fe] px-4 py-8 text-center text-sm text-ink/60">
                Your verses will collect here after each check-in.
              </p>
            ) : (
              <ol className="grid gap-3">
                {items.map((item, index) => (
                  <VerseItem key={`${item.verse.reference ?? ""}-${item.verse.receivedAt}-${index}`} item={item} latest={index === 0} />
                ))}
              </ol>
            )}
          </div>

          <p className="border-t border-[#f1e6f8] px-5 py-3 text-center text-[10px] text-ink/45">
            Spiritual comfort, not medical advice. Verses come from a reviewed library.
          </p>
        </div>
      </dialog>
    </>
  );
}
