// app/api/admin/users/[id]/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, fail, handleError, parseJson } from "@/lib/api-helpers";
import { canChangeRole, canDeactivateMember } from "@/lib/permissions";

async function getTarget(id) {
    const [[target]] = await db.execute(
        `SELECT * FROM users WHERE id = ? LIMIT 1`,
        [id]
    );
    return target;
}

export async function GET(_, { params }) {
    try {
        const actor = await requireAdmin();
        const { id } = await params;
        const target = await getTarget(id);
        if (!target) return fail("User not found", 404);

        // Non-owners can only see users in their own tenant
        if (actor.role !== "owner" && target.tenant_id !== actor.tenant_id) {
            return fail("Forbidden", 403);
        }

        // Tenant info
        const [[tenant]] = await db.execute(
            `SELECT id, name, slug, plan, industry, created_at
             FROM tenants WHERE id = ? LIMIT 1`,
            [target.tenant_id]
        );

        // Leads assigned to this user
        const [leads] = await db.execute(
            `SELECT id, first_name, last_name, email, company, status, value,
                    created_at
             FROM leads
             WHERE assigned_to = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [id]
        );

        // Tasks assigned to this user
        const [tasks] = await db.execute(
            `SELECT id, title, status, due_date, created_at
             FROM tasks
             WHERE assigned_to = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [id]
        );

        // Lead activity performed by this user
        const [activity] = await db.execute(
            `SELECT la.id, la.type, la.content, la.created_at,
                    l.id AS lead_id, l.first_name, l.last_name
             FROM lead_activities la
             LEFT JOIN leads l ON l.id = la.lead_id
             WHERE la.user_id = ?
             ORDER BY la.created_at DESC
             LIMIT 10`,
            [id]
        );

        // If this user is an affiliate, include their affiliate record
        const [[affiliate]] = await db.execute(
            `SELECT id, referral_code, status, commission_rate,
                    total_referrals, total_active_refs,
                    total_earned, total_paid, created_at
             FROM affiliates WHERE user_id = ? LIMIT 1`,
            [id]
        );

        // Aggregate counts
        const [[counts]] = await db.execute(
            `SELECT
                (SELECT COUNT(*) FROM leads WHERE assigned_to = ?) AS leads_count,
                (SELECT COUNT(*) FROM tasks WHERE assigned_to = ?) AS tasks_count,
                (SELECT COUNT(*) FROM lead_activities WHERE user_id = ?) AS activity_count`,
            [id, id, id]
        );

        const { password_hash, ...safeUser } = target;

        return ok({
            user: safeUser,
            tenant: tenant || null,
            affiliate: affiliate || null,
            leads,
            tasks,
            activity,
            counts,
            permissions: {
                canChangeRole: canChangeRole(actor, target),
                canDeactivate: canDeactivateMember(actor, target),
                canDelete: actor.role === "owner" && actor.id !== target.id,
                isSelf: actor.id === target.id,
            },
        });
    } catch (err) {
        return handleError(err);
    }
}

export async function PATCH(request, { params }) {
    try {
        const actor = await requireAdmin();
        const { id } = await params;
        const target = await getTarget(id);
        if (!target) return fail("User not found", 404);
        if (actor.role !== "owner" && target.tenant_id !== actor.tenant_id) {
            return fail("Forbidden", 403);
        }

        const body = await parseJson(request);
        const fields = [];
        const values = [];

        if (body.name !== undefined) {
            fields.push("name = ?");
            values.push(body.name);
        }
        if (body.email !== undefined && body.email !== target.email) {
            fields.push("email = ?");
            values.push(body.email);
        }
        if (body.role !== undefined && body.role !== target.role) {
            if (!canChangeRole(actor, target)) {
                return fail("You cannot change this user's role", 403);
            }
            fields.push("role = ?");
            values.push(body.role);
        }
        if (body.is_active !== undefined && Boolean(body.is_active) !== Boolean(target.is_active)) {
            if (!body.is_active && !canDeactivateMember(actor, target)) {
                return fail("You cannot deactivate this user", 403);
            }
            fields.push("is_active = ?");
            values.push(body.is_active ? 1 : 0);
        }
        if (body.password_hash !== undefined) {
            fields.push("password_hash = ?");
            values.push(body.password_hash);
        }

        if (!fields.length) return fail("No fields to update");
        values.push(id);
        await db.execute(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, values);

        return ok({ updated: true });
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") return fail("Email already exists", 409);
        return handleError(err);
    }
}

export async function DELETE(_, { params }) {
    try {
        const actor = await requireAdmin();
        const { id } = await params;
        const target = await getTarget(id);
        if (!target) return fail("User not found", 404);
        if (actor.id === target.id) return fail("Cannot delete yourself", 400);
        if (actor.role !== "owner") return fail("Only owner can delete users", 403);

        await db.execute(`DELETE FROM users WHERE id = ?`, [id]);
        return ok({ deleted: true });
    } catch (err) {
        return handleError(err);
    }
}