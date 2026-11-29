import { getAccessToken } from "@/lib/api/auth";
import type { QuranVerse } from "@/lib/quran-verses";

/*
 * GET /api/quranic/latest — the verse the backend chose for the user's latest
 * check-in (returned even when the browser push was not delivered).
 */

export interface LatestQuranicVerse {
  mood: string | null;
  checkinDate: string | null;
  verse: QuranVerse;
}

type ApiRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(source: ApiRecord, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

async function getData(path: string, signal?: AbortSignal): Promise<unknown> {
  const token = getAccessToken();
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!token || !base) return null;
  try {
    const response = await fetch(`${base}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal,
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json().catch(() => null);
    return isRecord(payload) ? payload.data : null;
  } catch {
    return null;
  }
}

/** null when there is no verse yet, the user is signed out, or the endpoint isn't available. */
export async function getLatestQuranicVerse(signal?: AbortSignal): Promise<LatestQuranicVerse | null> {
  return toLatest(await getData("/api/quranic/latest", signal));
}

/**
 * GET /api/quranic/history — the user's verses, newest first.
 * null when the endpoint isn't available (e.g. backend not deployed yet).
 */
export async function getQuranicVerseHistory(limit = 30, signal?: AbortSignal): Promise<LatestQuranicVerse[] | null> {
  const data = await getData(`/api/quranic/history?limit=${limit}`, signal);
  if (!Array.isArray(data)) return null;
  return data.map(toLatest).filter((item): item is LatestQuranicVerse => item !== null);
}

function toLatest(data: unknown): LatestQuranicVerse | null {
  if (!isRecord(data)) return null;
  const verse = isRecord(data.verse) ? data.verse : data;

  const arabicText = text(verse, "arabicText", "arabic", "arabic_text");
  const translation = text(verse, "translation", "translation_text");
  if (!arabicText && !translation) return null;

  return {
    mood: text(data, "mood"),
    checkinDate: text(data, "checkinDate", "checkin_date"),
    verse: {
      arabicText,
      translation,
      reference: text(verse, "reference"),
      surahName: text(verse, "surahName", "surah_name"),
      translationName: text(verse, "translationName", "translation_name"),
      receivedAt:
        text(data, "sentAt", "sent_at", "scheduledFor", "scheduled_for") ?? new Date().toISOString(),
    },
  };
}
