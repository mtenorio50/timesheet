"use client";

import type { CurrentUser, CompanySettings } from "@timesheet/core";
import type { AdminOverview } from "./admin-entries";

async function asJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(problem?.error ?? `Request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

const jsonHeaders = { "content-type": "application/json" };

export function fetchUsers(): Promise<CurrentUser[]> {
  return fetch("/api/admin/users").then(asJson<CurrentUser[]>);
}

export function createUser(input: {
  name: string;
  email: string;
  password: string;
  role: "worker" | "admin";
}): Promise<CurrentUser> {
  return fetch("/api/admin/users", {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(input),
  }).then(asJson<CurrentUser>);
}

export function setUserActive(
  id: string,
  active: boolean,
): Promise<CurrentUser> {
  return fetch(`/api/admin/users/${id}`, {
    method: "PATCH",
    headers: jsonHeaders,
    body: JSON.stringify({ active }),
  }).then(asJson<CurrentUser>);
}

export function fetchOverview(period: string): Promise<AdminOverview> {
  return fetch(`/api/admin/entries?period=${period}`).then(asJson<AdminOverview>);
}

type EntryFields =
  | { timeIn: string; timeOut: string; notes?: string | null }
  | { kind: "annual_leave" | "sick" | "public_holiday" | "unpaid"; notes?: string | null };

/** Admin creates an entry for a worker on a given day. */
export function adminCreateEntry(
  userId: string,
  date: string,
  fields: EntryFields,
): Promise<unknown> {
  return fetch("/api/admin/entries", {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({ userId, date, ...fields }),
  }).then(asJson);
}

/** Admin edits any existing entry by id. */
export function adminUpdateEntry(id: string, fields: EntryFields): Promise<unknown> {
  return fetch(`/api/entries/${id}`, {
    method: "PATCH",
    headers: jsonHeaders,
    body: JSON.stringify(fields),
  }).then(asJson);
}

export async function adminDeleteEntry(id: string): Promise<void> {
  const response = await fetch(`/api/entries/${id}`, { method: "DELETE" });
  if (!response.ok && response.status !== 204) {
    await asJson(response);
  }
}

export function fetchSettings(): Promise<CompanySettings> {
  return fetch("/api/settings").then(asJson<CompanySettings>);
}

export function saveSettings(
  change: Partial<CompanySettings>,
): Promise<CompanySettings> {
  return fetch("/api/settings", {
    method: "PUT",
    headers: jsonHeaders,
    body: JSON.stringify(change),
  }).then(asJson<CompanySettings>);
}
