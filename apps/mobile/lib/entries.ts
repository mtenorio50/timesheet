import type {
  TimeEntry,
  WorkedEntryInput,
  LeaveKind,
  PayPeriodView,
  CompanySettings,
} from "@timesheet/core";
import { API_URL } from "./api";
import { authHeaders } from "./auth-client";

/** What a worker can save for a day: worked times, or a leave kind. */
export type EntrySavePayload =
  | ({ kind?: "worked" } & WorkedEntryInput)
  | { kind: LeaveKind; notes?: string | null };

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

/** The worker's fortnight; `period` is "current" or an integer index string. */
export async function fetchPeriod(
  period: string = "current",
): Promise<PayPeriodView> {
  const response = await apiFetch(`/api/entries?period=${period}`);
  return (await parseOrThrow(response)) as PayPeriodView;
}

export async function fetchSettings(): Promise<CompanySettings> {
  const response = await apiFetch("/api/settings");
  return (await parseOrThrow(response)) as CompanySettings;
}

const jsonHeaders = { "content-type": "application/json" };

/** Create an entry (worked or leave) for a specific day, or edit an existing one. */
export async function saveEntry(
  date: string,
  input: EntrySavePayload,
  existingId?: string,
): Promise<TimeEntry> {
  const response = existingId
    ? await apiFetch(`/api/entries/${existingId}`, {
        method: "PATCH",
        headers: jsonHeaders,
        body: JSON.stringify(input),
      })
    : await apiFetch("/api/entries", {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ ...input, date }),
      });
  return (await parseOrThrow(response)) as TimeEntry;
}

export async function deleteEntry(entryId: string): Promise<void> {
  const response = await apiFetch(`/api/entries/${entryId}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 204) {
    await parseOrThrow(response);
  }
}
