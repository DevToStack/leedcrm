// app/admin/leads/page.jsx
"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi } from "@/lib/use-admin-api";

export default function LeadsPage() {
    const searchParams = useSearchParams();
    const initialQ = searchParams.get("q") || "";
    const [q, setQ] = useState(initialQ);
    const [page, setPage] = useState(1);
    const limit = 20;

    // Sync if user lands with a new ?q=
    useEffect(() => {
        const paramQ = searchParams.get("q") || "";
        setQ(paramQ);
        setPage(1);
    }, [searchParams]);

    const { data, loading } = useAdminApi(
        `/api/admin/leads?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`
    );
    const items = data?.items ?? [];
    const total = data?.total ?? 0;

    const columns = [
        { key: "id", label: "ID" },
        {
            key: "name",
            label: "Name",
            render: (r) =>
                [r.first_name, r.last_name].filter(Boolean).join(" ") || "—",
        },
        { key: "email", label: "Email" },
        { key: "company", label: "Company" },
        { key: "tenant_name", label: "Tenant" },
        { key: "status", label: "Status" },
        { key: "assigned_name", label: "Assigned" },
        {
            key: "value",
            label: "Value",
            render: (r) => `$${Number(r.value).toLocaleString()}`,
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h1 className="text-xl font-semibold tracking-tight text-white">
                    Leads
                </h1>
                <input
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setPage(1);
                    }}
                    placeholder="Search leads..."
                    className="admin-input w-64"
                />
            </div>
            <DataTable
                columns={columns}
                rows={items}
                loading={loading}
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