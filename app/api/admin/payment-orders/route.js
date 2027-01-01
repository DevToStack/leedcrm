// app/api/admin/payment-orders/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, handleError } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const status = searchParams.get("status") || "";
        const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
        const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
        const offset = (page - 1) * limit;

        let where = "WHERE 1=1";
        const params = [];
        if (status) {
            where += " AND po.status = ?";
            params.push(status);
        }

        const [rows] = await db.execute(
            `SELECT po.*, t.name AS tenant_name, u.name AS user_name, u.email AS user_email
             FROM payment_orders po
             INNER JOIN tenants t ON t.id = po.tenant_id
             INNER JOIN users u ON u.id = po.user_id
             ${where}
             ORDER BY po.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM payment_orders po ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}