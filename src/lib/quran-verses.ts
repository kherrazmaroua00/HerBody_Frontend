"use client";

import { useEffect, useState } from "react";

/*
 * Verses received by push on this device. The service worker (public/sw.js)
 * saves them in IndexedDB; the page reads the latest one and listens for new
 * ones while it is open.
 */

export interface QuranVerse {
  arabicText: string | null;
  translation: string | null;
  reference: string | null;
  surahName: string | null;
  translationName: string | null;
  receivedAt: string;
}

const DB_NAME = "herbody";
const DB_VERSION = 1;
const STORE = "quran-verses";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function toVerse(value: unknown): QuranVerse | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" && (record[key] as string).trim() ? (record[key] as string).trim() : null);
  const verse: QuranVerse = {
    arabicText: text("arabicText"),
    translation: text("translation") ?? text("body"),
    reference: text("reference"),
    surahName: text("surahName"),
    translationName: text("translationName"),
    receivedAt: text("receivedAt") ?? new Date(0).toISOString(),
  };
  return verse.arabicText || verse.translation ? verse : null;
}

export async function readLatestVerse(): Promise<QuranVerse | null> {
  return (await readStoredVerses())[0] ?? null;
}

/** All verses received by push on this device, newest first. */
export async function readStoredVerses(): Promise<QuranVerse[]> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const db = await openDb();
    const all = await new Promise<unknown[]>((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    const verses = all.map(toVerse).filter((verse): verse is QuranVerse => verse !== null);
    verses.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    return verses;
  } catch {
    return [];
  }
}

/** Removes the verses saved on this device (used on sign-out). */
export async function clearStoredVerses(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Nothing stored.
  }
}

/** The latest verse received on this device; `undefined` while loading. */
export function useLatestVerse(): QuranVerse | null | undefined {
  const [verse, setVerse] = useState<QuranVerse | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void readLatestVerse().then((latest) => {
      if (active) setVerse(latest);
    });

    if (!("serviceWorker" in navigator)) return () => { active = false; };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; verse?: unknown } | null;
      if (data?.type !== "herbody-quran-verse") return;
      const next = toVerse(data.verse);
      if (next && active) setVerse(next);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  return verse;
}
