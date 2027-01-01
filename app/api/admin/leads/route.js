// app/api/admin/leads/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, handleError } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const q = searchParams.get("q") || "";
        const tenantId = searchParams.get("tenant_id");
        const status = searchParams.get("status") || "";
        const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
        const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
        const offset = (page - 1) * limit;

        let where = "WHERE 1=1";
        const params = [];
        if (q) {
            where += " AND (l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)";
            params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
        }
        if (tenantId) {
            where += " AND l.tenant_id = ?";
            params.push(tenantId);
        }
        if (status) {
            where += " AND l.status = ?";
            params.push(status);
        }

        const [rows] = await db.execute(
            `SELECT l.*, t.name AS tenant_name,
                    u.name AS assigned_name,
                    p.name AS pipeline_name
             FROM leads l
             INNER JOIN tenants t ON t.id = l.tenant_id
             LEFT JOIN users u ON u.id = l.assigned_to
             LEFT JOIN pipelines p ON p.id = l.pipeline_id
             ${where}
             ORDER BY l.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM leads l ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}