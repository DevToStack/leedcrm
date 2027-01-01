// app/admin/affiliates/page.jsx
"use client";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi } from "@/lib/use-admin-api";

export default function AffiliatesPage() {
    const { data, loading } = useAdminApi(`/api/admin/affiliates?limit=50`);
    const items = data?.items ?? [];

    const columns = [
        { key: "id", label: "ID" },
        { key: "user_name", label: "Name" },
        { key: "user_email", label: "Email" },
        { key: "tenant_name", label: "Tenant" },
        { key: "referral_code", label: "Code" },
        { key: "status", label: "Status" },
        { key: "commission_rate", label: "Rate %" },
        { key: "referral_count", label: "Referrals" },
        {
            key: "total_earned",
            label: "Total Earned",
            render: (r) => `$${Number(r.total_earned).toLocaleString()}`,
        },
        {
            key: "total_paid",
            label: "Total Paid",
            render: (r) => `$${Number(r.total_paid).toLocaleString()}`,
        },
    ];

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold">Affiliates</h1>
            <DataTable columns={columns} rows={items} loading={loading} />
        </div>
    );
}