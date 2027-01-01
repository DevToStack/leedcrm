// app/api/admin/users/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        const actor = await requireAdmin();
        const { searchParams } = new URL(request.url);
        const q = searchParams.get("q") || "";
        const tenantId = searchParams.get("tenant_id");
        const role = searchParams.get("role") || "";
        const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
        const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));
        const offset = (page - 1) * limit;

        let where = "WHERE 1=1";
        const params = [];
        if (actor.role !== "owner") {
            where += " AND u.tenant_id = ?";
            params.push(actor.tenant_id);
        }
        if (q) {
            where += " AND (u.name LIKE ? OR u.email LIKE ?)";
            params.push(`%${q}%`, `%${q}%`);
        }
        if (tenantId) {
            where += " AND u.tenant_id = ?";
            params.push(tenantId);
        }
        if (role) {
            where += " AND u.role = ?";
            params.push(role);
        }

        const [rows] = await db.execute(
            `SELECT u.id, u.tenant_id, u.name, u.email, u.role, u.is_active,
                    u.created_at, t.name AS tenant_name, t.plan AS tenant_plan
             FROM users u
             INNER JOIN tenants t ON t.id = u.tenant_id
             ${where}
             ORDER BY u.created_at DESC
             LIMIT ${limit} OFFSET ${offset}`,
            params
        );

        const [[{ total }]] = await db.execute(
            `SELECT COUNT(*) AS total FROM users u ${where}`,
            params
        );

        return ok({ items: rows, total, page, limit });
    } catch (err) {
        return handleError(err);
    }
}

export async function POST(request) {
    try {
        const actor = await requireAdmin();
        const body = await parseJson(request);
        const { tenant_id, name, email, password_hash, role = "agent" } = body;

        if (!tenant_id || !name || !email || !password_hash) {
            return fail("tenant_id, name, email, password_hash are required");
        }

        if (actor.role !== "owner" && Number(tenant_id) !== Number(actor.tenant_id)) {
            return fail("Cannot create users in other tenants", 403);
        }

        const [result] = await db.execute(
            `INSERT INTO users (tenant_id, name, email, password_hash, role)
             VALUES (?, ?, ?, ?, ?)`,
            [tenant_id, name, email, password_hash, role]
        );

        return ok({ id: result.insertId }, 201);
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") return fail("Email already exists", 409);
        return handleError(err);
    }
}