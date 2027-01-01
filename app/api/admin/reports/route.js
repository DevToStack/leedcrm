// app/api/admin/reports/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, handleError } from "@/lib/api-helpers";

export async function GET(request) {
    try {
        await requireAdmin();
        const { searchParams } = new URL(request.url);
        const range = searchParams.get("range") || "30d"; // 7d | 30d | 90d | 1y

        const days =
            range === "7d" ? 7 :
                range === "90d" ? 90 :
                    range === "1y" ? 365 : 30;

        // ---- Radar dimensions (normalized 0–100) ----
        // Each metric is scaled against a "target" so the radar looks meaningful.
        const [[tenants]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)) AS recent
             FROM tenants`,
            [days]
        );
        const [[users]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(is_active = 1) AS active,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)) AS recent
             FROM users`,
            [days]
        );
        const [[leads]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(status = 'won') AS won,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)) AS recent
             FROM leads`,
            [days]
        );
        const [[revenue]] = await db.execute(
            `SELECT COALESCE(SUM(amount), 0) AS total
             FROM payment_orders
             WHERE status = 'PAID'
               AND paid_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
            [days]
        );
        const [[affiliates]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(total_earned), 0) AS earned
             FROM affiliates`
        );
        const [[subscriptions]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(status = 'active') AS active
             FROM subscriptions`
        );
        const [[payouts]] = await db.execute(
            `SELECT COUNT(*) AS pending,
                    COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END), 0) AS pending_amount
             FROM affiliate_payouts`
        );

        // Normalize each metric to 0–100 relative to a soft target.
        const pct = (v, target) =>
            Math.min(100, Math.round((Number(v) || 0) / target * 100));

        const radar = [
            { key: "tenants", label: "Tenants", value: pct(tenants.total, 50) },
            { key: "users", label: "Users", value: pct(users.active, 200) },
            { key: "leads", label: "Leads", value: pct(leads.total, 100) },
            { key: "revenue", label: "Revenue", value: pct(revenue.total, 10000) },
            { key: "affiliates", label: "Affiliates", value: pct(affiliates.total, 50) },
            { key: "subscriptions", label: "Subscriptions", value: pct(subscriptions.active, 50) },
        ];

        // ---- 30-day time series for line/area chart ----
        const [revenueSeries] = await db.execute(
            `SELECT DATE_FORMAT(paid_at, '%Y-%m-%d') AS day,
                    COALESCE(SUM(amount), 0) AS amount
             FROM payment_orders
             WHERE status = 'PAID'
               AND paid_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
             GROUP BY day
             ORDER BY day ASC`,
            [days]
        );
        const [signupSeries] = await db.execute(
            `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
                    COUNT(*) AS count
             FROM users
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
             GROUP BY day
             ORDER BY day ASC`,
            [days]
        );
        const [leadSeries] = await db.execute(
            `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
                    COUNT(*) AS count
             FROM leads
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
             GROUP BY day
             ORDER BY day ASC`,
            [days]
        );

        // ---- Breakdowns ----
        const [leadByStatus] = await db.execute(
            `SELECT status, COUNT(*) AS count
             FROM leads GROUP BY status ORDER BY count DESC`
        );
        const [tenantsByPlan] = await db.execute(
            `SELECT plan, COUNT(*) AS count
             FROM tenants GROUP BY plan ORDER BY count DESC`
        );
        const [topTenants] = await db.execute(
            `SELECT t.id, t.name, t.plan,
                    (SELECT COUNT(*) FROM leads l WHERE l.tenant_id = t.id) AS leads,
                    (SELECT COALESCE(SUM(amount), 0) FROM payment_orders po
                     WHERE po.tenant_id = t.id AND po.status = 'PAID') AS revenue
             FROM tenants t
             ORDER BY revenue DESC
             LIMIT 10`
        );

        return ok({
            range,
            radar,
            kpis: {
                tenants: tenants.total,
                users: users.active,
                leads: leads.total,
                wonLeads: leads.won,
                revenue: revenue.total,
                affiliates: affiliates.total,
                subscriptions: subscriptions.active,
                pendingPayouts: payouts.pending,
                pendingPayoutAmount: payouts.pending_amount,
            },
            series: {
                revenue: revenueSeries,
                signups: signupSeries,
                leads: leadSeries,
            },
            breakdowns: {
                leadByStatus,
                tenantsByPlan,
                topTenants,
            },
        });
    } catch (err) {
        return handleError(err);
    }
}