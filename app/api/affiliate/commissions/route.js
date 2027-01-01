import { NextResponse } from "next/server";
import db from "@/lib/db";
import { requireUser, isOwner, isAffiliate } from "@/lib/session";
import { getAffiliateByUser } from "@/lib/affiliate";

export async function GET(req) {
    let user;
    try {
        user = await requireUser();
    } catch (e) {
        return NextResponse.json({ error: e.message }, { status: e.status || 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const affiliateIdParam = searchParams.get("affiliate_id");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Number(searchParams.get("limit") || 20));
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];

    // ── Scope by role ──
    if (isAffiliate(user)) {
        const aff = await getAffiliateByUser(db, user.id);
        if (!aff) {
            return NextResponse.json({ error: "Not an affiliate" }, { status: 403 });
        }
        where.push("c.affiliate_id = ?");
        params.push(aff.id);
    } else if (isOwner(user)) {
        // owner sees all in their tenant
        where.push("a.tenant_id = ?");
        params.push(user.tenant_id);

        if (affiliateIdParam) {
            where.push("c.affiliate_id = ?");
            params.push(Number(affiliateIdParam));
        }
    } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (status) {
        where.push("c.status = ?");
        params.push(status);
    }
    if (from) {
        where.push("c.created_at >= ?");
        params.push(from + " 00:00:00");
    }
    if (to) {
        where.push("c.created_at <= ?");
        params.push(to + " 23:59:59");
    }

    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";

    const [rows] = await db.execute(
        `SELECT c.id, c.affiliate_id, c.referral_id, c.billing_period,
                c.event_type, c.plan, c.subscription_amount,
                c.commission_rate, c.commission_amount, c.currency,
                c.status, c.approved_at, c.paid_at, c.payout_id,
                c.notes, c.created_at,
                a.referral_code,
                r.referred_email, r.referred_name,
                u.email AS affiliate_email, u.name AS affiliate_name
         FROM affiliate_commissions c
         JOIN affiliates a ON a.id = c.affiliate_id
         LEFT JOIN affiliate_referrals r ON r.id = c.referral_id
         LEFT JOIN users u ON u.id = a.user_id
         ${whereSql}
         ORDER BY c.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, limit, offset]
    );

    const [[countRow]] = await db.execute(
        `SELECT COUNT(*) AS total
         FROM affiliate_commissions c
         JOIN affiliates a ON a.id = c.affiliate_id
         ${whereSql}`,
        params
    );

    const [summaryRows] = await db.execute(
        `SELECT c.status, COUNT(*) AS count,
                COALESCE(SUM(c.commission_amount), 0) AS amount
         FROM affiliate_commissions c
         JOIN affiliates a ON a.id = c.affiliate_id
         ${whereSql}
         GROUP BY c.status`,
        params
    );

    const summary = {
        pending: { count: 0, amount: 0 },
        approved: { count: 0, amount: 0 },
        paid: { count: 0, amount: 0 },
        rejected: { count: 0, amount: 0 },
    };
    for (const r of summaryRows) {
        if (summary[r.status]) {
            summary[r.status] = {
                count: Number(r.count),
                amount: Number(r.amount),
            };
        }
    }

    return NextResponse.json({
        data: rows,
        summary,
        pagination: { page, limit, total: Number(countRow.total) },
    });
}