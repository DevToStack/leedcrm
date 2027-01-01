// app/admin/tenants/page.jsx
"use client";
import { useState } from "react";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi, adminPatch } from "@/lib/use-admin-api";

export default function TenantsPage() {
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const limit = 20;

    const { data, loading, reload } = useAdminApi(
        `/api/admin/tenants?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`
    );
    const items = data?.items ?? [];
    const total = data?.total ?? 0;

    async function changePlan(id, plan) {
        await adminPatch(`/api/admin/tenants/${id}`, { plan });
        reload();
    }

    const columns = [
        { key: "id", label: "ID", width: "60px" },
        { key: "name", label: "Name" },
        { key: "slug", label: "Slug" },
        { key: "industry", label: "Industry" },
        {
            key: "plan",
            label: "Plan",
            render: (row) => (
                <select
                    value={row.plan}
                    onChange={(e) => changePlan(row.id, e.target.value)}
                    className="admin-select px-2 py-1 text-xs"
                >
                    <option value="free">free</option>
                    <option value="pro">pro</option>
                    <option value="enterprise">enterprise</option>
                </select>
            ),
        },
        { key: "user_count", label: "Users" },
        { key: "lead_count", label: "Leads" },
        { key: "pipeline_count", label: "Pipelines" },
        {
            key: "created_at",
            label: "Created",
            render: (r) => new Date(r.created_at).toLocaleDateString(),
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">Tenants</h1>
                <input
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setPage(1);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && reload()}
                    placeholder="Search tenants..."
                    className="admin-input px-3 py-2 text-sm w-64"
                />
            </div>
            <DataTable
                columns={columns}
                rows={items}
                loading={loading}
                emptyText="No tenants match your search"
                emptyIcon="🏢"
                pagination={{
                    page,
                    limit,
                    total,
                    onPageChange: (p) => setPage(p),
                }}
            />
        </div>
    );
}