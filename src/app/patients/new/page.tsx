import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { AdmitForm } from "./admit-form";

export const metadata: Metadata = { title: "Admit patient" };

export default function AdmitPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="text-sm font-medium text-teal-700 hover:underline">
        ← Command Centre
      </Link>
      <div className="mt-3">
        <PageHeader title="Admit patient" subtitle="The rule engine scores vitals and findings on admission. Use synthetic data only." />
      </div>
      <AdmitForm />
    </div>
  );
}
