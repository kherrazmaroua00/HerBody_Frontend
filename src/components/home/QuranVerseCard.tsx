"use client";

import { Amiri } from "next/font/google";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CheckInMoodIcon, { CHECKIN_MOOD_LABELS } from "@/components/home/CheckInMoodIcon";
import QuranVerseHistoryButton from "@/components/home/QuranVerseHistory";
import { getDailyCheckins, type DailyCheckin } from "@/lib/api/check-ins";
import { getLatestQuranicVerse } from "@/lib/api/quranic";
import { getPushState, type PushState } from "@/lib/api/web-push";
import { useLatestVerse, type QuranVerse } from "@/lib/quran-verses";

const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"] });

function receivedLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  if (sameDay) return `Received today at ${time}`;
  return `Received ${new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(date)}`;
}

/** "today", "yesterday" or "November 28" for a YYYY-MM-DD check-in date. */
function checkinDayLabel(value: string): string {
  const day = value.slice(0, 10);
  const now = new Date();
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  if (day === iso(now)) return "today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day === iso(yesterday)) return "yesterday";
  const date = new Date(`${day}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? day
    : `on ${new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(date)}`;
}

function latestCheckin(checkins: DailyCheckin[]): DailyCheckin | null {
  return (
    [...checkins].sort((a, b) =>
      (b.checkinDate + (b.createdAt ?? "")).localeCompare(a.checkinDate + (a.createdAt ?? "")),
    )[0] ?? null
  );
}

/**
 * The newest of the verse the backend chose (GET /api/quranic/latest) and the
 * verse received by push on this device. `undefined` while still loading.
 */
function newestVerse(
  fromServer: QuranVerse | null | undefined,
  fromPush: QuranVerse | null | undefined,
): QuranVerse | null | undefined {
  const known = [fromServer, fromPush].filter((item): item is QuranVerse => Boolean(item));
  if (known.length === 0) return fromServer === undefined || fromPush === undefined ? undefined : null;
  return known.sort((a, b) => (Date.parse(b.receivedAt) || 0) - (Date.parse(a.receivedAt) || 0))[0];
}

function Sparkle({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2.5c.4 0 .7.3.8.7l.9 3.6a5 5 0 0 0 3.5 3.5l3.6.9c.4.1.7.4.7.8s-.3.7-.7.8l-3.6.9a5 5 0 0 0-3.5 3.5l-.9 3.6c-.1.4-.4.7-.8.7s-.7-.3-.8-.7l-.9-3.6a5 5 0 0 0-3.5-3.5l-3.6-.9a.8.8 0 0 1 0-1.6l3.6-.9a5 5 0 0 0 3.5-3.5l.9-3.6c.1-.4.4-.7.8-.7Z" />
    </svg>
  );
}

/** The verse chosen for the latest check-in (from the backend, or received by push). */
export default function QuranVerseCard({ className = "" }: { className?: string }) {
  const pushVerse = useLatestVerse();
  const [serverVerse, setServerVerse] = useState<QuranVerse | null | undefined>(undefined);
  const verse = newestVerse(serverVerse, pushVerse);
  const [pushState, setPushState] = useState<PushState | null>(null);
  const [checkin, setCheckin] = useState<DailyCheckin | null>(null);

  // The mood of the latest check-in (shown first) and the verse chosen for it.
  const loadCheckin = useCallback(async () => {
    const [checkins, latest] = await Promise.all([
      getDailyCheckins().catch(() => null),
      getLatestQuranicVerse(),
    ]);
    if (checkins) setCheckin(latestCheckin(checkins));
    setServerVerse(latest?.verse ?? null);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadCheckin);
    const onCreated = () => void loadCheckin();
    window.addEventListener("herbody-checkin-created", onCreated);
    return () => window.removeEventListener("herbody-checkin-created", onCreated);
  }, [loadCheckin]);

  useEffect(() => {
    let active = true;
    void getPushState().then((state) => {
      if (active) setPushState(state);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Your Quranic reminder"
      className={`relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#2f1c33_0%,#1d1220_60%,#2a1830_100%)] px-5 py-6 text-[#fbf1ea] shadow-[0_10px_30px_rgba(46,22,48,0.25)] sm:px-8 sm:py-7 ${className}`}
    >
      {/* Soft glow behind the verse */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(244,179,203,0.16)_0%,rgba(244,179,203,0)_70%)]" />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f4b3cb]">
          <Sparkle className="size-3" />
          A moment for you
        </span>
        <div className="flex items-center gap-3">
          {verse && <span className="hidden text-[11px] text-white/55 sm:inline">{receivedLabel(verse.receivedAt)}</span>}
          <QuranVerseHistoryButton />
        </div>
      </div>

      {checkin && (
        <div className="relative mx-auto mt-5 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full border border-white/10 bg-white/[0.06] py-1.5 pl-1.5 pr-4 text-sm text-white/85">
          <span className="grid size-8 place-items-center rounded-full bg-[#f4b3cb]/20 text-[#f4b3cb]">
            <CheckInMoodIcon mood={checkin.mood} className="size-5" />
          </span>
          <span>
            You felt{" "}
            <b className="font-semibold text-white">
              {checkin.mood === "other" ? "something in your own words" : CHECKIN_MOOD_LABELS[checkin.mood].toLowerCase()}
            </b>{" "}
            {checkinDayLabel(checkin.checkinDate)}
          </span>
        </div>
      )}

      {verse === undefined ? (
        <div className="relative mx-auto mt-6 flex max-w-xl flex-col items-center gap-3" role="status" aria-label="Loading your reminder">
          <span className="h-8 w-3/4 animate-pulse rounded-full bg-white/10" />
          <span className="h-4 w-1/2 animate-pulse rounded-full bg-white/10" />
        </div>
      ) : verse ? (
        <figure className="relative mx-auto mt-5 max-w-3xl text-center">
          {verse.arabicText && (
            <p
              lang="ar"
              dir="rtl"
              className={`${amiri.className} text-[28px] leading-[1.9] text-[#fbf1ea] sm:text-[36px]`}
            >
              {verse.arabicText}
            </p>
          )}
          {verse.translation && (
            <blockquote className={`${amiri.className} mt-3 text-base italic leading-7 text-white/85 sm:text-lg`}>
              {verse.translation}
            </blockquote>
          )}
          <figcaption className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-white/60">
            {(verse.surahName || verse.reference) && (
              <span className="rounded-full border border-[#f4b3cb]/30 px-3 py-1 font-semibold text-[#f4b3cb]">
                {[verse.surahName, verse.reference].filter(Boolean).join(" · ")}
              </span>
            )}
            {verse.translationName && <span>Translation: {verse.translationName}</span>}
          </figcaption>
        </figure>
      ) : (
        <div className="relative mx-auto mt-5 max-w-xl text-center">
          <p lang="ar" dir="rtl" className={`${amiri.className} text-[26px] leading-[1.9] text-white/30 sm:text-[30px]`} aria-hidden="true">
            ﷽
          </p>
          <p className="mt-2 text-sm leading-6 text-white/80">
            {pushState === "on"
              ? "Your next verse will appear here after your check-in."
              : "Turn on Quran notifications to receive a verse that fits how you feel after each check-in."}
          </p>
          {pushState !== "on" && (
            <Link
              href="/settings#notifications"
              className="mt-4 inline-flex min-h-9 items-center rounded-full bg-[#f4b3cb] px-4 text-xs font-semibold text-[#2f1c33] transition hover:bg-[#f7c6d8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4b3cb]"
            >
              Turn on in Settings
            </Link>
          )}
        </div>
      )}

      <p className="relative mt-5 text-center text-[10px] text-white/40">
        Spiritual comfort, not medical advice. Verses come from a reviewed library.
      </p>
    </section>
  );
}
