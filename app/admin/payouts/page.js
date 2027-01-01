// app/admin/payouts/page.jsx
"use client";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi, adminMutate } from "@/lib/use-admin-api";

export default function PayoutsPage() {
    const { data, loading, reload } = useAdminApi(`/api/admin/payouts?limit=50`);
    const items = data?.items ?? [];

    async function markPaid(id) {
        await adminMutate(`/api/admin/payouts/${id}`, "PATCH", {
            status: "paid",
            paid_at: new Date().toISOString(),
        });
        reload();
    }

    const columns = [
        { key: "id", label: "ID" },
        { key: "affiliate_name", label: "Affiliate" },
        {
            key: "amount",
            label: "Amount",
            render: (r) => `${r.currency} ${Number(r.amount).toLocaleString()}`,
        },
        { key: "method", label: "Method" },
        { key: "status", label: "Status" },
        {
            key: "paid_at",
            label: "Paid At",
            render: (r) =>
                r.paid_at ? new Date(r.paid_at).toLocaleDateString() : "—",
        },
        {
            key: "actions",
            label: "Actions",
            render: (r) =>
                r.status !== "paid" ? (
                    <button
                        onClick={() => markPaid(r.id)}
                        className="px-3 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-700"
                    >
                        Mark Paid
                    </button>
                ) : (
                    <span className="text-xs text-slate-400">Completed</span>
                ),
        },
    ];

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold">Payouts</h1>
            <DataTable columns={columns} rows={items} loading={loading} />
        </div>
    );
}