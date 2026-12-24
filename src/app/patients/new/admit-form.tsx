"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui";

// Ranges mirror the API schema in src/lib/patients.ts, which stays the authority.
const VITALS = [
  { key: "hr", label: "Heart rate (bpm)", min: 20, max: 250 },
  { key: "sbp", label: "Systolic BP (mmHg)", min: 40, max: 300 },
  { key: "dbp", label: "Diastolic BP (mmHg)", min: 20, max: 200 },
  { key: "spo2", label: "SpO₂ (%)", min: 50, max: 100 },
  { key: "temp", label: "Temperature (°C)", min: 30, max: 45 },
  { key: "wbc", label: "WBC (×10⁹/L)", min: 0, max: 100 },
  { key: "lactate", label: "Lactate (mmol/L)", min: 0, max: 30 },
];

const input = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm";
const label = "block text-sm font-medium text-zinc-700";

export function AdmitForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const str = (k: string) => String(data.get(k) ?? "").trim();
    const list = (k: string, sep: RegExp) => str(k).split(sep).map((s) => s.trim()).filter(Boolean);
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: str("name"),
          age: Number(str("age")),
          gender: str("gender"),
          bloodType: str("bloodType"),
          chronicConditions: list("chronicConditions", /,/),
          findings: list("findings", /\n/),
          // A blank vital is omitted, never sent as 0.
          vitals: Object.fromEntries(VITALS.filter((v) => str(v.key)).map((v) => [v.key, Number(str(v.key))])),
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.ok) return router.push(`/patients/${body.id}`);
      setError(body?.error ?? "The patient could not be admitted.");
    } catch {
      setError("Network error. Check the connection and try again.");
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card title="Patient">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>
            Full name
            <input name="name" required maxLength={100} autoComplete="off" className={input} />
          </label>
          <label className={label}>
            Age
            <input name="age" type="number" required min={0} max={120} className={input} />
          </label>
          <label className={label}>
            Gender
            <select name="gender" className={input}>
              {["Female", "Male", "Other"].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            Blood type
            <select name="bloodType" className={input}>
              {["Unknown", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <label className={label}>
            Chronic conditions (comma separated)
            <input name="chronicConditions" className={input} />
          </label>
        </div>
      </Card>

      <Card title="Vitals (leave blank if not measured)">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {VITALS.map((v) => (
            <label key={v.key} className={label}>
              {v.label}
              <input name={v.key} type="number" step="any" min={v.min} max={v.max} inputMode="decimal" className={input} />
            </label>
          ))}
        </div>
      </Card>

      <Card title="Findings">
        <label className={label}>
          ECG, imaging or lab findings, one per line
          <textarea name="findings" rows={3} className={input} />
        </label>
      </Card>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={saving} className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
        {saving ? "Admitting…" : "Admit patient"}
      </button>
    </form>
  );
}
