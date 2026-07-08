"use client";

import type { CurrentUser, CompanySettings } from "@timesheet/core";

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
