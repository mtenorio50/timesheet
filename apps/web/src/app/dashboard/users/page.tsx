"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { CurrentUser } from "@timesheet/core";
import {
  fetchUsers,
  createUser,
  setUserActive,
} from "../../../lib/admin-client";

export default function UsersPage() {
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"worker" | "admin">("worker");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    try {
      setUsers(await fetchUsers());
    } catch (loadError) {
      setError((loadError as Error).message);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createUser({ name, email, password, role });
      setName("");
      setEmail("");
      setPassword("");
      setRole("worker");
      await reload();
    } catch (createError) {
      setError((createError as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(target: CurrentUser) {
    setError(null);
    try {
      await setUserActive(target.id, !target.active);
      await reload();
    } catch (toggleError) {
      setError((toggleError as Error).message);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "5vh auto", padding: 24 }}>
      <Link href="/dashboard">‹ Dashboard</Link>
      <h1 style={{ fontSize: 22 }}>Workers</h1>

      <form onSubmit={handleCreate} style={{ display: "grid", gap: 8, maxWidth: 360 }}>
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input placeholder="Temporary password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <select value={role} onChange={(e) => setRole(e.target.value as "worker" | "admin")}>
          <option value="worker">Worker</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit" disabled={busy}>
          {busy ? "Creating…" : "Add person"}
        </button>
      </form>

      {error && <p style={{ color: "#b3261e" }}>{error}</p>}

      <table style={{ width: "100%", marginTop: 24, borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((person) => (
            <tr key={person.id} style={{ borderBottom: "1px solid #eee" }}>
              <td>{person.name}</td>
              <td>{person.email}</td>
              <td>{person.role}</td>
              <td style={{ color: person.active ? "#1e8e3e" : "#b3261e" }}>
                {person.active ? "active" : "deactivated"}
              </td>
              <td>
                <button onClick={() => toggleActive(person)}>
                  {person.active ? "Deactivate" : "Reactivate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
