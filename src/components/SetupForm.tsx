"use client";

import { useState } from "react";
import { MAX_QUESTIONS, ROLES, SENIORITIES, type InterviewConfig, type Role, type Seniority } from "@/core/domain/interview";

export function SetupForm({ onStart, disabled }: { onStart: (c: InterviewConfig) => void; disabled?: boolean }) {
  const [role, setRole] = useState<Role>("Full-Stack Engineer");
  const [seniority, setSeniority] = useState<Seniority>("Mid");
  const [totalQuestions, setTotal] = useState(4);
  const [focus, setFocus] = useState("");

  const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <form
      className="mx-auto grid w-full max-w-xl gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
      onSubmit={(e) => {
        e.preventDefault();
        onStart({ role, seniority, totalQuestions, focus: focus || undefined });
      }}
    >
      <h2 className="text-lg font-semibold">Set up your interview</h2>
      <label className="grid gap-1 text-sm">
        Role
        <select className={field} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="grid gap-1 text-sm">
          Level
          <select className={field} value={seniority} onChange={(e) => setSeniority(e.target.value as Seniority)}>
            {SENIORITIES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Questions
          <select className={field} value={totalQuestions} onChange={(e) => setTotal(Number(e.target.value))}>
            {Array.from({ length: MAX_QUESTIONS }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        Focus (optional)
        <input className={field} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. React, Node.js, PostgreSQL" maxLength={200} />
      </label>
      <button disabled={disabled} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
        Start interview
      </button>
    </form>
  );
}
