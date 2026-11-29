"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import AppPageHeading from "@/components/ui/AppPageHeading";
import {
  addKnowledgeResource,
  deleteKnowledgeResource,
  getAdminAccess,
  listKnowledgeResources,
  reindexKnowledgeResource,
  type KnowledgeResource,
  type ResourceStatus,
} from "@/lib/api/admin";
import { ORGANS } from "@/lib/organs";
import type { OrganId } from "@/types/organ";

const ORGAN_IDS = Object.keys(ORGANS) as OrganId[];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple";
const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#eadcf4] bg-white px-3 text-sm font-normal text-ink outline-none placeholder:text-ink/40 focus:border-brand-purple focus:ring-2 focus:ring-brand-purple/15";

const STATUS: Record<ResourceStatus, { label: string; className: string }> = {
  indexed: { label: "Ready for the AI", className: "bg-[#e3f5ec] text-[#21704a]" },
  processing: { label: "Indexing…", className: "bg-[#fff2dc] text-[#8a5a00]" },
  pending: { label: "Waiting", className: "bg-[#f1eaf6] text-ink/70" },
  failed: { label: "Failed", className: "bg-[#fde4e8] text-[#a3263f]" },
};

function organLabel(id: string): string {
  return ORGANS[id as OrganId]?.label ?? id;
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function AddResourceForm({ onAdded }: { onAdded: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [description, setDescription] = useState("");
  const [organIds, setOrganIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function chooseFile(next: File | null) {
    setError("");
    setSuccess("");
    if (next && next.size > MAX_FILE_SIZE) {
      setError("The file is larger than 10 MB.");
      setFile(null);
      return;
    }
    if (next && !/\.(pdf|txt)$/i.test(next.name)) {
      setError("Choose a PDF or a .txt file.");
      setFile(null);
      return;
    }
    setFile(next);
    if (next && !title.trim()) setTitle(next.name.replace(/\.(pdf|txt)$/i, "").replace(/[_-]+/g, " "));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!file) return setError("Choose a PDF or .txt file.");
    if (!title.trim()) return setError("Add a title.");
    try {
      if (new URL(sourceUrl.trim()).protocol !== "https:") throw new Error();
    } catch {
      return setError("The source link must start with https:// (the official source, e.g. WHO).");
    }

    setSaving(true);
    try {
      await addKnowledgeResource({ title: title.trim(), sourceUrl: sourceUrl.trim(), description, organIds, file });
      setSuccess("Resource added. It is being indexed for the AI companions.");
      setFile(null);
      setTitle("");
      setSourceUrl("");
      setDescription("");
      setOrganIds([]);
      if (fileInput.current) fileInput.current.value = "";
      onAdded();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The resource could not be added.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-[#eadcf4] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-ink">Add a reliable resource</h2>
      <p className="mt-1 text-sm text-ink/60">
        Upload a trusted medical document (for example from the WHO). The AI organ companions will use it to answer.
      </p>

      <label className="mt-5 block text-xs font-semibold text-ink/80">
        File <span className="font-normal text-ink/50">(PDF or .txt, 10 MB max)</span>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
          className={`mt-1.5 block w-full cursor-pointer rounded-xl border border-dashed border-[#d9c8e5] bg-[#fcf9fe] px-3 py-3 text-sm text-ink/70 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-purple file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-white ${focusRing}`}
        />
      </label>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-ink/80">
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} placeholder="e.g. WHO – Female anatomy" className={inputClass} />
        </label>
        <label className="block text-xs font-semibold text-ink/80">
          Official source link
          <input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} type="url" placeholder="https://www.who.int/…" className={inputClass} />
        </label>
      </div>

      <label className="mt-4 block text-xs font-semibold text-ink/80">
        Description <span className="font-normal text-ink/50">(optional: edition, pages…)</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          rows={2}
          className="mt-1.5 w-full resize-y rounded-xl border border-[#eadcf4] bg-white px-3 py-2 text-sm text-ink outline-none placeholder:text-ink/40 focus:border-brand-purple focus:ring-2 focus:ring-brand-purple/15"
        />
      </label>

      <fieldset className="mt-4">
        <legend className="text-xs font-semibold text-ink/80">
          Organs it covers <span className="font-normal text-ink/50">(none selected = every organ)</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ORGAN_IDS.map((id) => {
            const checked = organIds.includes(id);
            return (
              <label
                key={id}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  checked ? "border-brand-purple bg-brand-purple text-white" : "border-[#eadcf4] bg-white text-brand-purple hover:bg-lavender/40"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => setOrganIds((current) => (checked ? current.filter((item) => item !== id) : [...current, id]))}
                />
                {ORGANS[id].label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full bg-brand-purple px-5 text-sm font-semibold text-white transition hover:bg-brand-purple/90 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          {saving && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
          {saving ? "Uploading…" : "Add resource"}
        </button>
        <p className={`text-sm ${error ? "text-red-700" : "text-brand-purple"}`} role={error ? "alert" : "status"} aria-live="polite">
          {error || success}
        </p>
      </div>
    </form>
  );
}

function ResourceRow({ resource, onChanged }: { resource: KnowledgeResource; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const status = STATUS[resource.processingStatus];

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <li className="rounded-2xl border border-[#f1e6f8] bg-[#fdfaff] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-bold text-ink">{resource.title}</h3>
          {resource.description && <p className="mt-0.5 text-xs leading-5 text-ink/60">{resource.description}</p>}
          {resource.sourceUrl && (
            <a href={resource.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs font-medium text-brand-purple underline-offset-2 hover:underline">
              {resource.sourceUrl}
            </a>
          )}
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${status.className}`}>
          {resource.processingStatus === "processing" && <span className="size-2 animate-pulse rounded-full bg-current" aria-hidden="true" />}
          {status.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        {resource.organIds.length === 0 ? (
          <span className="rounded-full bg-lavender/60 px-2.5 py-1 font-semibold text-brand-purple">All organs</span>
        ) : (
          resource.organIds.map((id) => (
            <span key={id} className="rounded-full bg-lavender/60 px-2.5 py-1 font-semibold text-brand-purple">{organLabel(id)}</span>
          ))
        )}
        <span className="ml-1 text-ink/50">
          {resource.documentType.toUpperCase()} · {resource.chunkCount} {resource.chunkCount === 1 ? "part" : "parts"}
          {formatDate(resource.createdAt) && ` · added ${formatDate(resource.createdAt)}`}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {resource.processingStatus !== "indexed" && (
          <button type="button" disabled={busy} onClick={() => void run(() => reindexKnowledgeResource(resource.id))}
            className={`min-h-8 rounded-full border border-brand-purple/30 px-3 text-xs font-semibold text-brand-purple transition hover:bg-lavender/40 disabled:opacity-50 ${focusRing}`}>
            Retry indexing
          </button>
        )}
        {confirming ? (
          <>
            <span className="text-xs text-ink/70">Delete this resource for every user?</span>
            <button type="button" disabled={busy} onClick={() => void run(() => deleteKnowledgeResource(resource.id))}
              className={`min-h-8 rounded-full bg-[#a3263f] px-3 text-xs font-semibold text-white disabled:opacity-50 ${focusRing}`}>
              {busy ? "Deleting…" : "Yes, delete"}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)}
              className={`min-h-8 rounded-full border border-[#eadcf4] px-3 text-xs font-semibold text-ink/70 ${focusRing}`}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => setConfirming(true)}
            className={`min-h-8 rounded-full border border-[#eadcf4] px-3 text-xs font-semibold text-ink/70 transition hover:border-[#a3263f]/40 hover:text-[#a3263f] disabled:opacity-50 ${focusRing}`}>
            Delete
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
    </li>
  );
}

export default function AdminPage() {
  const [access, setAccess] = useState<boolean | undefined>(undefined);
  const [resources, setResources] = useState<KnowledgeResource[] | undefined>(undefined);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    try {
      setResources(await listKnowledgeResources());
      setLoadError("");
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "The resources could not be loaded.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getAdminAccess().then((isAdmin) => {
      if (!active) return;
      setAccess(isAdmin);
      if (isAdmin) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  // While something is indexing, refresh every 5 seconds.
  const indexing = resources?.some((item) => item.processingStatus === "processing" || item.processingStatus === "pending");
  useEffect(() => {
    if (!indexing) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [indexing, load]);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <AppPageHeading
        icon="admin"
        eyebrow="Administration"
        title="Medical resources"
        description="Reliable documents the AI organ companions use to answer, with their sources."
      />

      {access === undefined ? (
        <p className="text-sm text-ink/60" role="status">Checking your access…</p>
      ) : !access ? (
        <section className="max-w-xl rounded-3xl border border-[#eadcf4] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink">Administrators only</h2>
          <p className="mt-1 text-sm text-ink/65">
            This page is for HerBody administrators. If you should have access, ask the team to add your email to the admin list.
          </p>
          <Link href="/health-journey" className={`mt-4 inline-flex min-h-10 items-center rounded-full bg-brand-purple px-5 text-sm font-semibold text-white ${focusRing}`}>
            Back to Home
          </Link>
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <AddResourceForm onAdded={() => void load()} />

          <section className="rounded-3xl border border-[#eadcf4] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="resources-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="resources-title" className="text-lg font-bold text-ink">Resources in the knowledge base</h2>
              {resources && <span className="text-xs text-ink/55">{resources.length} total</span>}
            </div>
            {loadError && (
              <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
                {loadError}{" "}
                <button type="button" onClick={() => void load()} className="font-semibold underline underline-offset-2">Try again</button>
              </div>
            )}
            {resources === undefined && !loadError ? (
              <div className="mt-4 grid gap-3" role="status" aria-label="Loading resources">
                {[0, 1].map((i) => <span key={i} className="h-24 animate-pulse rounded-2xl bg-lavender/40" />)}
              </div>
            ) : resources && resources.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-[#fcf9fe] px-4 py-6 text-center text-sm text-ink/60">No resources yet. Add the first one.</p>
            ) : (
              <ul className="mt-4 grid gap-3">
                {resources?.map((resource) => <ResourceRow key={resource.id} resource={resource} onChanged={() => void load()} />)}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
