// app/api/admin/search/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, handleError } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const q = (searchParams.get("q") || "").trim();

        if (q.length < 2) {
            return ok({ tenants: [], users: [], leads: [], affiliates: [], payments: [] });
        }

        const like = `%${q}%`;

        const [tenants] = await db.execute(
            `SELECT id, name, slug, plan
             FROM tenants
             WHERE name LIKE ? OR slug LIKE ? OR industry LIKE ?
             ORDER BY created_at DESC
             LIMIT 5`,
            [like, like, like]
        );

        const [users] = await db.execute(
            `SELECT u.id, u.name, u.email, u.role, t.name AS tenant_name
             FROM users u
             INNER JOIN tenants t ON t.id = u.tenant_id
             WHERE u.name LIKE ? OR u.email LIKE ?
             ORDER BY u.created_at DESC
             LIMIT 5`,
            [like, like]
        );

        const [leads] = await db.execute(
            `SELECT l.id, l.first_name, l.last_name, l.email, l.status,
                    t.name AS tenant_name
             FROM leads l
             INNER JOIN tenants t ON t.id = l.tenant_id
             WHERE l.first_name LIKE ? OR l.last_name LIKE ?
                OR l.email LIKE ? OR l.company LIKE ?
             ORDER BY l.created_at DESC
             LIMIT 5`,
            [like, like, like, like]
        );

        const [affiliates] = await db.execute(
            `SELECT a.id, a.referral_code, u.name AS user_name, u.email AS user_email
             FROM affiliates a
             INNER JOIN users u ON u.id = a.user_id
             WHERE a.referral_code LIKE ? OR u.name LIKE ? OR u.email LIKE ?
             ORDER BY a.created_at DESC
             LIMIT 5`,
            [like, like, like]
        );

        const [payments] = await db.execute(
            `SELECT po.id, po.order_id, po.plan, po.amount, po.status,
                    t.name AS tenant_name
             FROM payment_orders po
             INNER JOIN tenants t ON t.id = po.tenant_id
             WHERE po.order_id LIKE ? OR t.name LIKE ?
             ORDER BY po.created_at DESC
             LIMIT 5`,
            [like, like]
        );

        return ok({ tenants, users, leads, affiliates, payments });
    } catch (err) {
        return handleError(err);
    }
}