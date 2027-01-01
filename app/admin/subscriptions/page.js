// app/admin/subscriptions/page.jsx
"use client";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi } from "@/lib/use-admin-api";

export default function SubscriptionsPage() {
    const { data, loading } = useAdminApi(`/api/admin/subscriptions?limit=50`);
    const items = data?.items ?? [];

    const columns = [
        { key: "id", label: "ID" },
        { key: "tenant_name", label: "Tenant" },
        { key: "plan", label: "Plan" },
        { key: "status", label: "Status" },
        { key: "monthly_limit", label: "Monthly Limit" },
        { key: "leads_used_this_cycle", label: "Leads Used" },
        {
            key: "expires_at",
            label: "Expires",
            render: (r) =>
                r.expires_at ? new Date(r.expires_at).toLocaleDateString() : "—",
        },
    ];

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold">Subscriptions</h1>
            <DataTable columns={columns} rows={items} loading={loading} />
        </div>
    );
}