// app/api/admin/subscriptions/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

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
            where += " AND s.status = ?";
            params.push(status);
        }

        const [rows] = await db.execute(
            `SELECT s.*, t.name AS tenant_name, t.slug AS tenant_slug
             FROM subscriptions s
             INNER JOIN tenants t ON t.id = s.tenant_id
             ${where}
             ORDER BY s.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM subscriptions s ${where}`,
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
        const { tenant_id, plan = "free", status = "active", monthly_limit = 100,
            max_pipelines, max_agents, max_users, expires_at } = body;

        if (!tenant_id) return fail("tenant_id is required");

        const [result] = await db.execute(
            `INSERT INTO subscriptions
             (tenant_id, plan, status, monthly_limit, max_pipelines, max_agents, max_users, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [tenant_id, plan, status, monthly_limit, max_pipelines, max_agents, max_users, expires_at || null]
        );

        return ok({ id: result.insertId }, 201);
    } catch (err) {
        return handleError(err);
    }
}