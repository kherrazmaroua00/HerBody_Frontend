"use client";

import { useEffect, useState } from "react";
import { clearAccessToken, getAccessToken } from "@/lib/api/auth";

/*
 * Admin: reliable medical resources used by the AI organ companions.
 * Backend: /api/admin/access and /api/admin/knowledge-documents
 * (admins are the emails listed in ADMIN_EMAILS on the server).
 */

export type ResourceStatus = "pending" | "processing" | "indexed" | "failed";

export interface KnowledgeResource {
  id: string;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  documentType: string;
  processingStatus: ResourceStatus;
  organIds: string[];
  chunkCount: number;
  createdAt: string | null;
}

export interface NewKnowledgeResource {
  title: string;
  sourceUrl: string;
  description: string;
  organIds: string[];
  file: File;
}

type ApiRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function baseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const token = getAccessToken();
  if (!token) throw new Error("Please sign in again.");
  if (!baseUrl()) throw new Error("API configuration is missing.");

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new Error("Unable to reach the server. Check your connection and try again.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (response.status === 401) {
    clearAccessToken();
    throw new Error("Your session has expired. Please sign in again.");
  }
  if (!response.ok) {
    const details = isRecord(payload) && Array.isArray(payload.errors)
      ? payload.errors.filter((item): item is string => typeof item === "string").join(" ")
      : "";
    const message = isRecord(payload) && typeof payload.message === "string" ? payload.message : "";
    throw new Error(details || message || `The request failed (${response.status}).`);
  }
  return isRecord(payload) ? payload.data : null;
}

export async function getAdminAccess(): Promise<boolean> {
  try {
    const data = await request("/api/admin/access");
    return isRecord(data) && data.isAdmin === true;
  } catch {
    return false;
  }
}

/** true when the signed-in user is an admin; false while loading or otherwise. */
export function useIsAdmin(): boolean {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    if (!getAccessToken()) return;
    void getAdminAccess().then((value) => {
      if (active) setIsAdmin(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return isAdmin;
}

function toResource(value: unknown): KnowledgeResource | null {
  if (!isRecord(value)) return null;
  const id = value.id;
  if (typeof id !== "number" && typeof id !== "string") return null;
  const text = (key: string) => (typeof value[key] === "string" && (value[key] as string).trim() ? (value[key] as string).trim() : null);
  const status = text("processingStatus") ?? text("processing_status") ?? "pending";
  return {
    id: String(id),
    title: text("title") ?? "Untitled resource",
    description: text("description"),
    sourceUrl: text("sourceUrl") ?? text("source_url"),
    documentType: text("documentType") ?? text("document_type") ?? "other",
    processingStatus: (["pending", "processing", "indexed", "failed"].includes(status) ? status : "pending") as ResourceStatus,
    organIds: Array.isArray(value.organIds) ? value.organIds.filter((item): item is string => typeof item === "string") : [],
    chunkCount: Number(value.chunkCount ?? 0) || 0,
    createdAt: text("createdAt") ?? text("created_at"),
  };
}

export async function listKnowledgeResources(): Promise<KnowledgeResource[]> {
  const data = await request("/api/admin/knowledge-documents");
  if (!Array.isArray(data)) throw new Error("The server returned resources in an unsupported format.");
  return data.map(toResource).filter((item): item is KnowledgeResource => item !== null);
}

export async function addKnowledgeResource(input: NewKnowledgeResource): Promise<void> {
  const body = new FormData();
  body.append("title", input.title);
  body.append("sourceUrl", input.sourceUrl);
  if (input.description.trim()) body.append("description", input.description.trim());
  body.append("organIds", JSON.stringify(input.organIds));
  body.append("file", input.file);
  await request("/api/admin/knowledge-documents", { method: "POST", body });
}

export async function reindexKnowledgeResource(id: string): Promise<void> {
  await request(`/api/admin/knowledge-documents/${encodeURIComponent(id)}/reindex`, { method: "POST" });
}

export async function deleteKnowledgeResource(id: string): Promise<void> {
  await request(`/api/admin/knowledge-documents/${encodeURIComponent(id)}`, { method: "DELETE" });
}
