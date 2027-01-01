// app/api/admin/stats/route.js
import db from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { ok, handleError } from "@/lib/api-helpers";

export async function GET() {
    try {
        await requireAdmin();

        // ---- Aggregate counts ----
        const [[tenants]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(plan != 'free') AS paid,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS new_30d
             FROM tenants`
        );
        const [[users]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(is_active = 1) AS active,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS new_30d
             FROM users`
        );
        const [[leads]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(status = 'new') AS new_leads,
                    SUM(status = 'won') AS won,
                    SUM(created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) AS new_30d,
                    COALESCE(SUM(value), 0) AS value
             FROM leads`
        );
        const [[revenue]] = await db.execute(
            `SELECT COALESCE(SUM(amount), 0) AS total,
                    COALESCE(SUM(CASE WHEN paid_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN amount END), 0) AS last_30d,
                    COALESCE(SUM(CASE WHEN paid_at >= DATE_SUB(NOW(), INTERVAL 60 DAY)
                                       AND paid_at < DATE_SUB(NOW(), INTERVAL 30 DAY) THEN amount END), 0) AS prev_30d
             FROM payment_orders WHERE status = 'PAID'`
        );
        const [[affiliates]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(total_earned), 0) AS earned,
                    COALESCE(SUM(total_paid), 0) AS paid,
                    COALESCE(SUM(total_earned - total_paid), 0) AS unpaid
             FROM affiliates`
        );
        const [[subscriptions]] = await db.execute(
            `SELECT COUNT(*) AS total,
                    SUM(status = 'active') AS active,
                    SUM(status = 'cancelled') AS cancelled,
                    SUM(cancel_at_period_end = 1) AS canceling
             FROM subscriptions`
        );

        // ---- Revenue trend (last 12 weeks, grouped by week) ----
        const [revenueTrend] = await db.execute(
            `SELECT DATE_FORMAT(paid_at, '%Y-%m-%d') AS day,
                    COALESCE(SUM(amount), 0) AS amount
             FROM payment_orders
             WHERE status = 'PAID'
               AND paid_at >= DATE_SUB(NOW(), INTERVAL 90 DAY)
             GROUP BY day
             ORDER BY day ASC`
        );

        // ---- New signups trend (last 30 days) ----
        const [signupTrend] = await db.execute(
            `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
                    COUNT(*) AS count
             FROM users
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
             GROUP BY day
             ORDER BY day ASC`
        );

        // ---- Lead status breakdown ----
        const [leadBreakdown] = await db.execute(
            `SELECT status, COUNT(*) AS count
             FROM leads
             GROUP BY status
             ORDER BY count DESC
             LIMIT 10`
        );

        // ---- Plan distribution across tenants ----
        const [planBreakdown] = await db.execute(
            `SELECT plan, COUNT(*) AS count
             FROM tenants
             GROUP BY plan
             ORDER BY count DESC`
        );

        // ---- Recent tenants ----
        const [recentTenants] = await db.execute(
            `SELECT id, name, slug, plan, created_at
             FROM tenants
             ORDER BY created_at DESC
             LIMIT 5`
        );

        // ---- Recent users ----
        const [recentUsers] = await db.execute(
            `SELECT u.id, u.name, u.email, u.role, u.created_at,
                    t.name AS tenant_name
             FROM users u
             INNER JOIN tenants t ON t.id = u.tenant_id
             ORDER BY u.created_at DESC
             LIMIT 5`
        );

        // ---- Recent leads ----
        const [recentLeads] = await db.execute(
            `SELECT l.id, l.first_name, l.last_name, l.email, l.status, l.value,
                    l.created_at, t.name AS tenant_name
             FROM leads l
             INNER JOIN tenants t ON t.id = l.tenant_id
             ORDER BY l.created_at DESC
             LIMIT 5`
        );

        // ---- Recent payment orders ----
        const [recentPayments] = await db.execute(
            `SELECT po.id, po.order_id, po.plan, po.amount, po.status, po.created_at,
                    t.name AS tenant_name
             FROM payment_orders po
             INNER JOIN tenants t ON t.id = po.tenant_id
             ORDER BY po.created_at DESC
             LIMIT 5`
        );

        // ---- Pending payouts ----
        const [[payouts]] = await db.execute(
            `SELECT COUNT(*) AS pending,
                    COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END), 0) AS pending_amount
             FROM affiliate_payouts`
        );

        // ---- Top affiliates ----
        const [topAffiliates] = await db.execute(
            `SELECT a.id, a.referral_code, a.total_earned, a.total_paid,
                    a.total_referrals, u.name AS user_name
             FROM affiliates a
             INNER JOIN users u ON u.id = a.user_id
             ORDER BY a.total_earned DESC
             LIMIT 5`
        );

        return ok({
            tenants,
            users,
            leads,
            revenue,
            affiliates,
            subscriptions,
            payouts,
            revenueTrend,
            signupTrend,
            leadBreakdown,
            planBreakdown,
            recentTenants,
            recentUsers,
            recentLeads,
            recentPayments,
            topAffiliates,
        });
    } catch (err) {
        return handleError(err);
    }
}