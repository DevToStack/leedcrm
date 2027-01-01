// app/api/admin/tenants/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const q = searchParams.get("q") || "";
        const plan = searchParams.get("plan") || "";
        const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
        const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
        const offset = (page - 1) * limit;

        let where = "WHERE 1=1";
        const params = [];
        if (q) {
            where += " AND (t.name LIKE ? OR t.slug LIKE ? OR t.industry LIKE ?)";
            params.push(`%${q}%`, `%${q}%`, `%${q}%`);
        }
        if (plan) {
            where += " AND t.plan = ?";
            params.push(plan);
        }

        const [rows] = await db.execute(
            `SELECT t.*,
                    (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id) AS user_count,
                    (SELECT COUNT(*) FROM leads l WHERE l.tenant_id = t.id) AS lead_count,
                    (SELECT COUNT(*) FROM pipelines p WHERE p.tenant_id = t.id) AS pipeline_count,
                    s.status AS subscription_status,
                    s.expires_at AS subscription_expires_at
             FROM tenants t
             LEFT JOIN subscriptions s ON s.tenant_id = t.id
             ${where}
             ORDER BY t.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM tenants t ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(request) {
    try {
        await requireAdmin();
        const body = await parseJson(request);
        const { name, slug, industry, plan = "free" } = body;

        if (!name || !slug) return fail("name and slug are required");

        const [result] = await db.execute(
            `INSERT INTO tenants (name, slug, industry, plan) VALUES (?, ?, ?, ?)`,
            [name, slug, industry || null, plan]
        );

        return ok({ id: result.insertId }, 201);
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") return fail("Slug already exists", 409);
        return handleError(err);
    }
}