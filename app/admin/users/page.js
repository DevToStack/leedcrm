// app/admin/users/page.jsx
"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi } from "@/lib/use-admin-api";

const ROLE_STYLES = {
    owner: "bg-purple-500/15 text-purple-400 border-purple-500/20",
    admin: "bg-blue-500/15 text-blue-400 border-blue-500/20",
    agent: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
    affiliate: "bg-amber-500/15 text-amber-400 border-amber-500/20",
};

function RolePill({ role }) {
    const cls =
        ROLE_STYLES[role] ??
        "bg-white/[0.06] text-neutral-400 border-white/[0.1]";
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}
        >
            {role}
        </span>
    );
}

function StatusPill({ active }) {
    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${active
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/20"
                    : "bg-red-500/15 text-red-400 border-red-500/20"
                }`}
        >
            {active ? "Active" : "Inactive"}
        </span>
    );
}

export default function UsersPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialQ = searchParams.get("q") || "";

    const [q, setQ] = useState(initialQ);
    const [page, setPage] = useState(1);
    const limit = 20;

    // Sync when arriving via global search (?q=...)
    useEffect(() => {
        const paramQ = searchParams.get("q") || "";
        setQ(paramQ);
        setPage(1);
    }, [searchParams]);

    const { data, loading } = useAdminApi(
        `/api/admin/users?q=${encodeURIComponent(q)}&page=${page}&limit=${limit}`
    );
    const items = data?.items ?? [];
    const total = data?.total ?? 0;

    const columns = [
        { key: "id", label: "ID", width: "60px" },
        {
            key: "name",
            label: "Name",
            render: (r) => (
                <span className="text-neutral-100 font-medium">{r.name}</span>
            ),
        },
        { key: "email", label: "Email" },
        { key: "tenant_name", label: "Tenant" },
        {
            key: "role",
            label: "Role",
            render: (r) => <RolePill role={r.role} />,
        },
        {
            key: "is_active",
            label: "Status",
            render: (r) => <StatusPill active={Boolean(r.is_active)} />,
        },
        {
            key: "created_at",
            label: "Created",
            render: (r) => new Date(r.created_at).toLocaleDateString(),
        },
    ];

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-white">
                        Users
                    </h1>
                    <p className="text-sm text-neutral-500 mt-1">
                        Click a row to view details.
                    </p>
                </div>
                <input
                    value={q}
                    onChange={(e) => {
                        setQ(e.target.value);
                        setPage(1);
                    }}
                    placeholder="Search users..."
                    className="admin-input w-64"
                />
            </div>

            <DataTable
                columns={columns}
                rows={items}
                loading={loading}
                emptyText="No users match your search"
                onRowClick={(row) => router.push(`/admin/users/${row.id}`)}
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