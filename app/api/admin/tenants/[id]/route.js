// app/api/admin/tenants/[id]/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function GET(_, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;

        const [[tenant]] = await db.execute(
            `SELECT * FROM tenants WHERE id = ?`,
            [id]
        );
        if (!tenant) return fail("Tenant not found", 404);

        const [users] = await db.execute(
            `SELECT id, name, email, role, is_active, created_at
             FROM users WHERE tenant_id = ? ORDER BY id`,
            [id]
        );
        const [subscription] = await db.execute(
            `SELECT * FROM subscriptions WHERE tenant_id = ? LIMIT 1`,
            [id]
        );
        const [pipelines] = await db.execute(
            `SELECT * FROM pipelines WHERE tenant_id = ? ORDER BY position`,
            [id]
        );

        return ok({ tenant, users, subscription: subscription[0] || null, pipelines });
    } catch (err) {
        return handleError(err);
    }
}

export async function PATCH(request, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;
        const body = await parseJson(request);
        const fields = [];
        const values = [];
        for (const key of ["name", "slug", "industry", "plan"]) {
            if (body[key] !== undefined) {
                fields.push(`${key} = ?`);
                values.push(body[key]);
            }
        }
        if (!fields.length) return fail("No fields to update");
        values.push(id);

        await db.execute(`UPDATE tenants SET ${fields.join(", ")} WHERE id = ?`, values);

        return ok({ updated: true });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(_, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;

        const [[count]] = await db.execute(
            `SELECT COUNT(*) AS c FROM users WHERE tenant_id = ?`,
            [id]
        );
        if (count.c > 0) return fail("Cannot delete tenant with users", 409);

        await db.execute(`DELETE FROM tenants WHERE id = ?`, [id]);
        return ok({ deleted: true });
    } catch (err) {
        return handleError(err);
    }
}