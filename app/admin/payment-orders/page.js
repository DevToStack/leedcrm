// app/admin/payment-orders/page.jsx
"use client";
import DataTable from "@/components/admin/DataTable";
import { useAdminApi } from "@/lib/use-admin-api";

export default function PaymentOrdersPage() {
    const { data, loading } = useAdminApi(`/api/admin/payment-orders?limit=50`);
    const items = data?.items ?? [];

    const columns = [
        { key: "id", label: "ID" },
        { key: "order_id", label: "Order ID" },
        { key: "tenant_name", label: "Tenant" },
        { key: "user_name", label: "User" },
        { key: "plan", label: "Plan" },
        {
            key: "amount",
            label: "Amount",
            render: (r) => `$${Number(r.amount).toLocaleString()}`,
        },
        { key: "status", label: "Status" },
        {
            key: "created_at",
            label: "Created",
            render: (r) => new Date(r.created_at).toLocaleDateString(),
        },
    ];

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-bold">Payment Orders</h1>
            <DataTable columns={columns} rows={items} loading={loading} />
        </div>
    );
}