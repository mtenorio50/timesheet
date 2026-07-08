import type { TimeEntry, WorkedEntryInput } from "@timesheet/core";
import { API_URL } from "./api";
import { authHeaders } from "./auth-client";

/** Raised when a request cannot reach the server (offline / network). */
export class OfflineError extends Error {
  constructor() {
    super(
      "Couldn't reach the timesheet server. Check your connection and try again — your entry hasn't been saved.",
    );
    this.name = "OfflineError";
  }
}

async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...authHeaders(), ...(init.headers ?? {}) },
    });
  } catch {
    throw new OfflineError();
  }
}

async function parseOrThrow(response: Response): Promise<unknown> {
  if (response.ok) return response.json();
  const problem = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  throw new Error(problem?.error ?? `Request failed (${response.status}).`);
}

export interface TodayResult {
  date: string;
  entry: TimeEntry | null;
}

export async function fetchToday(): Promise<TodayResult> {
  const response = await apiFetch("/api/entries/today");
  return (await parseOrThrow(response)) as TodayResult;
}

export async function createTodayEntry(
  input: WorkedEntryInput,
): Promise<TimeEntry> {
  const response = await apiFetch("/api/entries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return (await parseOrThrow(response)) as TimeEntry;
}

export async function updateEntry(
  entryId: string,
  input: WorkedEntryInput,
): Promise<TimeEntry> {
  const response = await apiFetch(`/api/entries/${entryId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return (await parseOrThrow(response)) as TimeEntry;
}
