// app/api/admin/affiliates/route.js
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
            where += " AND a.status = ?";
            params.push(status);
        }

        const [rows] = await db.execute(
            `SELECT a.*, u.name AS user_name, u.email AS user_email,
                    t.name AS tenant_name,
                    (SELECT COUNT(*) FROM affiliate_referrals r WHERE r.affiliate_id = a.id) AS referral_count,
                    (SELECT COUNT(*) FROM affiliate_commissions c WHERE c.affiliate_id = a.id AND c.status = 'pending') AS pending_commissions
             FROM affiliates a
             INNER JOIN users u ON u.id = a.user_id
             INNER JOIN tenants t ON t.id = a.tenant_id
             ${where}
             ORDER BY a.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM affiliates a ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}