import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import DashboardChrome from "@/components/DashboardChrome";

export default function DashboardLayout({ children }) {
    return (
        <Suspense fallback={<DashboardSkeleton />}>
            <DashboardShell>{children}</DashboardShell>
        </Suspense>
    );
}

async function DashboardShell({ children }) {
    const user = await getCurrentUser();
    if (!user) redirect("/login");

    return (
        <DashboardChrome
            user={{
                id: user.id,
                tenant_id: user.tenant_id,
                name: user.name,
                email: user.email,
                role: user.role,
                tenant_name: user.tenant_name,
                tenant_plan: user.tenant_plan,
            }}
        >
            {children}
        </DashboardChrome>
    );
}

function DashboardSkeleton() {
    return (
        <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
            <aside className="hidden w-64 shrink-0 animate-pulse bg-slate-950 md:block" />
            <div className="flex-1 p-4 md:p-8">
                <div className="mx-auto max-w-7xl space-y-4">
                    <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
                    <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />
                </div>
            </div>
        </div>
    );
}