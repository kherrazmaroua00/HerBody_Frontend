/* HerBody service worker: shows Quranic Web Push notifications and keeps the
 * verses received on this device so the Home page can display the latest one.
 * Verse text comes only from the backend's approved library; nothing here
 * creates or changes it. */

const DB_NAME = "herbody";
const DB_VERSION = 1;
const STORE = "quran-verses";
const KEEP = 30;
const HOME_URL = "/health-journey";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function openDb() {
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

async function saveVerse(verse) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.add(verse);
    // Keep only the most recent verses.
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      const all = keys.result;
      for (const key of all.slice(0, Math.max(0, all.length - KEEP))) store.delete(key);
    };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function text(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

/** Reads the push payload in camelCase or snake_case, flat or nested. */
function normalize(raw) {
  const root = raw && typeof raw === "object" ? raw : {};
  const sources = [root, root.data, root.passage, root.verse, root.payload, root.data && root.data.passage, root.data && root.data.verse]
    .filter((item) => item && typeof item === "object");
  const get = (...keys) => {
    for (const source of sources) {
      for (const key of keys) {
        const value = text(source[key]);
        if (value) return value;
      }
    }
    return null;
  };
  return {
    arabicText: get("arabicText", "arabic_text", "arabic", "textArabic", "ayahText"),
    translation: get("translation", "englishTranslation", "english_translation", "translationText"),
    reference: get("reference", "passageReference", "passage_reference", "verseReference", "verse_reference"),
    surahName: get("surahName", "surah_name"),
    translationName: get("translationName", "translation_name"),
    title: get("title"),
    body: get("body", "message"),
    url: get("url", "link"),
    receivedAt: new Date().toISOString(),
  };
}

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let raw = {};
    try {
      raw = event.data ? event.data.json() : {};
    } catch {
      raw = { body: event.data ? event.data.text() : "" };
    }
    const verse = normalize(raw);
    const isVerse = Boolean(verse.arabicText || verse.translation);

    if (isVerse) {
      try {
        await saveVerse(verse);
      } catch {
        // Storage unavailable: the notification is still shown.
      }
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) client.postMessage({ type: "herbody-quran-verse", verse });
    }

    // The lock-screen text never mentions mood, cycle or health details.
    const title = verse.title || "HerBody · A moment for you";
    // Arabic verse first, then the English translation and the reference.
    const english = [verse.translation || verse.body, verse.reference && `(${verse.reference})`]
      .filter(Boolean)
      .join(" ");
    const lines = [verse.arabicText, english].filter(Boolean);
    await self.registration.showNotification(title, {
      body: lines.join("\n") || "A new reminder is waiting for you in HerBody.",
      dir: "auto",
      icon: "/herbody_logo.png",
      badge: "/herbody_logo.png",
      tag: "herbody-quran",
      renotify: true,
      data: { url: verse.url || HOME_URL },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || HOME_URL, self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
