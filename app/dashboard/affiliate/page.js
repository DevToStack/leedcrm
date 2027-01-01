"use client";

import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AffiliateDashboard from "@/components/affiliate/AffiliateDashboard";
import { ArrowLeft } from "lucide-react";

export default function AffiliatePage() {
    return (
        <div className="space-y-6">
            <PageHeader
                title="Affiliate"
                description="Referrals, earnings, and your referral pipeline."
                action={
                    <Link
                        href="/dashboard"
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to dashboard
                    </Link>
                }
            />
            <AffiliateDashboard />
        </div>
    );
}