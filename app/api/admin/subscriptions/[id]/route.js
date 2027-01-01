// app/api/admin/subscriptions/[id]/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";

export async function PATCH(request, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;
        const body = await parseJson(request);

        const allowed = [
            "plan", "status", "expires_at", "monthly_limit",
            "max_pipelines", "max_agents", "max_users",
            "cancel_at_period_end", "cancelled_at",
        ];
        const fields = [];
        const values = [];
        for (const key of allowed) {
            if (body[key] !== undefined) {
                fields.push(`${key} = ?`);
                values.push(body[key] === true ? 1 : body[key] === false ? 0 : body[key]);
            }
        }
        if (!fields.length) return fail("No fields to update");
        values.push(id);

        await db.execute(`UPDATE subscriptions SET ${fields.join(", ")} WHERE id = ?`, values);
        return ok({ updated: true });
    } catch (err) {
        return handleError(err);
    }
}

export async function DELETE(_, { params }) {
    try {
        await requireAdmin();
        const { id } = await params;
        await db.execute(`DELETE FROM subscriptions WHERE id = ?`, [id]);
        return ok({ deleted: true });
    } catch (err) {
        return handleError(err);
    }
}