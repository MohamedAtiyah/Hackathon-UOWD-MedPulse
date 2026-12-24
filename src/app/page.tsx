import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { connection } from "next/server";
import { getInsights } from "@/lib/insights";
import { listPatients } from "@/lib/patients";
import { maxLevel } from "@/lib/types";
import { OutcomeBadge, PageHeader, SEVERITY_STYLES, StatStrip, StatTile, VitalsGrid, scoreLevel } from "@/components/ui";

export const metadata: Metadata = { title: "Command Centre" };

const SCORE_BLOCK = {
  CRITICAL: "bg-red-600 text-white",
  HIGH: "bg-orange-100 text-orange-900",
  MODERATE: "bg-amber-100 text-amber-900",
  LOW: "bg-emerald-50 text-emerald-900",
} as const;

export default async function CommandCentre() {
  await connection();
  const [patients, insights] = await Promise.all([listPatients(), getInsights()]);
  const t = insights.totals;

  return (
    <>
      <PageHeader title="Command Centre" subtitle="Patients ranked by diagnostic risk. Vitals and documented findings are re-scored on every load.">
        <Link href="/patients/new" className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
          <UserPlus className="size-4" aria-hidden />
          Admit patient
        </Link>
      </PageHeader>

      <StatStrip className="grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Patients" value={t.patients} />
        <StatTile label="Critical" value={t.critical} tone="red" />
        <StatTile label="High risk (70+)" value={t.highRisk} tone="orange" />
        <StatTile label="Readmitted" value={t.readmitted} tone="purple" />
        <StatTile label="Upcoming appointments" value={t.upcomingAppointments} tone="teal" />
        <StatTile label="Triage runs" value={t.triageSessions} />
      </StatStrip>

      <p className="mb-3 text-xs text-zinc-600">
        The score is the higher of the clinician score on record and the live rule-engine score.
      </p>

      <ol className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        {patients.map((p) => {
          const level = maxLevel(p.risk.level, scoreLevel(p.effectiveRiskScore));
          const flags = p.risk.flags.slice(0, 2);
          const more = p.risk.flags.length - flags.length;
          return (
            <li key={p.id} className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]">
              <div className={`flex flex-col items-center justify-start pt-5 ${SCORE_BLOCK[level]}`}>
                <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                  <span className="sr-only">Risk score </span>
                  {p.effectiveRiskScore}
                </span>
                <span className="mt-1 text-[11px] font-semibold">{level}</span>
              </div>

              <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold tracking-tight">
                      <Link href={`/patients/${p.id}`} className="text-zinc-900 underline-offset-4 hover:text-teal-700 hover:underline">
                        {p.name}
                      </Link>
                    </h2>
                    <OutcomeBadge status={p.outcomeStatus} />
                  </div>
                  <p className="text-xs text-zinc-600">
                    {p.mrn}, {p.age}y, {p.gender}, {p.bloodType}
                    {p.cohortCategory && `, ${p.cohortCategory}`}
                  </p>

                  <div className="mt-3 text-sm">
                    {flags.length > 0 ? (
                      <ul className="space-y-1">
                        {flags.map((f, j) => (
                          <li key={j} className="text-zinc-600">
                            <span className={`font-semibold ${SEVERITY_STYLES[f.severity].text}`}>{f.label}</span>: {f.reason}
                          </li>
                        ))}
                        {more > 0 && <li className="text-xs text-zinc-500">+{more} more on the record</li>}
                      </ul>
                    ) : p.flaggedConditions.length > 0 ? (
                      <p className="text-zinc-600">
                        <span className="font-semibold">Documented:</span> {p.flaggedConditions[0]}
                      </p>
                    ) : (
                      <p className="text-zinc-500">No active flags.</p>
                    )}
                  </div>

                  <Link href={`/agent?patientId=${p.id}`} className="mt-3 inline-flex text-sm font-semibold text-teal-700 underline-offset-4 hover:underline">
                    Run triage agent<span className="sr-only"> for {p.name}</span>
                  </Link>
                </div>

                <div className="self-start">
                  <VitalsGrid vitals={p.vitals} compact />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
