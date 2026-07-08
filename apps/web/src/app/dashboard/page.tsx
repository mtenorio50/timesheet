"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CurrentUser } from "@timesheet/core";
import { authClient } from "../../lib/auth-client";

export default function DashboardPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me")
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/");
          return null;
        }
        if (!response.ok) {
          throw new Error(`Could not load your profile (${response.status}).`);
        }
        return (await response.json()) as CurrentUser;
      })
      .then((loadedUser) => {
        if (!cancelled && loadedUser) setCurrentUser(loadedUser);
      })
      .catch((profileError: Error) => {
        if (!cancelled) setLoadError(profileError.message);
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSignOut() {
    await authClient.signOut();
    router.replace("/");
  }

  if (loadError) {
    return <main style={{ padding: 24, color: "#b3261e" }}>{loadError}</main>;
  }
  if (!currentUser) {
    return <main style={{ padding: 24 }}>Loading…</main>;
  }

  return (
    <main style={{ maxWidth: 720, margin: "5vh auto", padding: 24 }}>
      <h1 style={{ fontSize: 22 }}>Welcome, {currentUser.name}</h1>
      <p>
        Signed in as <strong>{currentUser.email}</strong> — role:{" "}
        <strong>{currentUser.role}</strong>
      </p>
      {currentUser.role === "admin" ? (
        <nav style={{ display: "flex", gap: 16, margin: "16px 0" }}>
          <Link href="/dashboard/overview">Fortnight overview</Link>
          <Link href="/dashboard/users">Manage workers</Link>
          <Link href="/dashboard/settings">Company settings</Link>
        </nav>
      ) : (
        <p style={{ color: "#5f6368" }}>
          Log your time in the Royal Glass Timesheet app on your phone.
        </p>
      )}
      <button onClick={handleSignOut} style={{ padding: 8 }}>
        Sign out
      </button>
    </main>
  );
}
