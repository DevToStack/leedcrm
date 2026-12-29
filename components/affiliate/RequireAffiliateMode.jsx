// components/affiliate/RequireAffiliateMode.jsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAffiliateMode } from "@/hooks/useAffiliateMode";

export default function RequireAffiliateMode({ userId, children }) {
    const router = useRouter();
    const { enabled, ready } = useAffiliateMode(userId);
    const [checked, setChecked] = useState(false);

    useEffect(() => {
        if (!ready) return;
        if (!enabled) {
            router.replace("/dashboard");
            return;
        }
        setChecked(true);
    }, [ready, enabled, router]);

    if (!checked) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
                <div className="h-64 animate-pulse rounded-2xl bg-white" />
            </div>
        );
    }

    return children;
}