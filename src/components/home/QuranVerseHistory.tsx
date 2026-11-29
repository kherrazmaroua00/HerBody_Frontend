"use client";

import { Amiri } from "next/font/google";
import { useCallback, useEffect, useState } from "react";
import CheckInMoodIcon, { CHECKIN_MOOD_LABELS } from "@/components/home/CheckInMoodIcon";
import { getQuranicVerseHistory, type LatestQuranicVerse } from "@/lib/api/quranic";
import { DAILY_CHECKIN_MOODS, type DailyCheckinMood } from "@/lib/api/check-ins";
import { readStoredVerses } from "@/lib/quran-verses";

const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"] });

const SHOWN_AT_FIRST = 3;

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

/** All the verses chosen for the user's check-ins, newest first. */
export default function QuranVerseHistory({ className = "" }: { className?: string }) {
  const [items, setItems] = useState<LatestQuranicVerse[] | undefined>(undefined);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    const fromServer = await getQuranicVerseHistory(30);
    if (fromServer) {
      setItems(fromServer);
      return;
    }
    // Backend history not available yet: use the verses received on this device.
    const stored = await readStoredVerses();
    setItems(stored.map((verse) => ({ mood: null, checkinDate: null, verse })));
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    const refresh = () => void load();
    window.addEventListener("herbody-checkin-created", refresh);
    const onMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === "herbody-quran-verse") refresh();
    };
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("herbody-checkin-created", refresh);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [load]);

  const visible = showAll ? items ?? [] : (items ?? []).slice(0, SHOWN_AT_FIRST);

  return (
    <section
      aria-labelledby="verse-history-title"
      className={`rounded-3xl border border-[#eadcf4] bg-white p-4 shadow-[0_3px_12px_rgba(80,43,108,0.04)] sm:p-5 ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="verse-history-title" className="text-base font-bold text-ink">Your verse history</h2>
          <p className="mt-0.5 text-xs text-ink/55">The verses chosen for your check-ins, newest first.</p>
        </div>
        {items && items.length > 0 && (
          <span className="rounded-full bg-lavender/60 px-2.5 py-1 text-[11px] font-semibold text-brand-purple">
            {items.length} {items.length === 1 ? "verse" : "verses"}
          </span>
        )}
      </div>

      {items === undefined ? (
        <div className="mt-4 grid gap-2" role="status" aria-label="Loading your verse history">
          {[0, 1].map((i) => <span key={i} className="h-16 animate-pulse rounded-2xl bg-lavender/40" />)}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[#fcf9fe] px-4 py-5 text-center text-sm text-ink/60">
          Your verses will collect here after each check-in.
        </p>
      ) : (
        <>
          <ol className="mt-4 grid gap-2.5">
            {visible.map((item, index) => (
              <li
                key={`${item.verse.reference ?? ""}-${item.verse.receivedAt}-${index}`}
                className="grid gap-3 rounded-2xl border border-[#f1e6f8] bg-[#fdfaff] p-3.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:p-4"
              >
                <div className="flex flex-row flex-wrap items-center gap-2 sm:flex-col sm:items-start">
                  <span className="text-xs font-bold text-ink">{dayLabel(item)}</span>
                  {isMood(item.mood) && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/60 px-2.5 py-1 text-[11px] font-semibold text-brand-purple">
                      <CheckInMoodIcon mood={item.mood} className="size-4" />
                      {CHECKIN_MOOD_LABELS[item.mood]}
                    </span>
                  )}
                  {index === 0 && (
                    <span className="rounded-full bg-brand-pink/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-pink">
                      Latest
                    </span>
                  )}
                </div>
                <figure className="min-w-0">
                  {item.verse.arabicText && (
                    <p lang="ar" dir="rtl" className={`${amiri.className} text-xl leading-[1.9] text-ink`}>
                      {item.verse.arabicText}
                    </p>
                  )}
                  {item.verse.translation && (
                    <blockquote className={`${amiri.className} mt-1 text-sm italic leading-6 text-ink/70`}>
                      {item.verse.translation}
                    </blockquote>
                  )}
                  {(item.verse.reference || item.verse.translationName) && (
                    <figcaption className="mt-2 flex flex-wrap gap-2 text-[11px] text-ink/50">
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
            ))}
          </ol>
          {items.length > SHOWN_AT_FIRST && (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((value) => !value)}
              className="mt-3 inline-flex min-h-9 items-center rounded-full border border-brand-purple/30 px-4 text-xs font-semibold text-brand-purple transition hover:bg-lavender/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple"
            >
              {showAll ? "Show fewer" : `Show all ${items.length} verses`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
