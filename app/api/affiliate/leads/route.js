// app/api/affiliate/leads/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const stage = (searchParams.get("stage") || "").trim();
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const pageSizeRaw = Number(searchParams.get("pageSize") || 20);
    const pageSize = [10, 20, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 20;

    // Resolve affiliate for this user
    const [affRows] = await db.execute(
        `SELECT id FROM affiliates WHERE user_id = ? LIMIT 1`,
        [user.id]
    );
    const affiliate = affRows[0];
    if (!affiliate) {
        return NextResponse.json({
            success: true,
            leads: [],
            total: 0,
            page: 1,
            pageSize,
            totalPages: 1,
        });
    }

    const where = ["l.affiliate_id = ?"];
    const params = [affiliate.id];

    if (stage) {
        where.push("l.stage_key = ?");
        params.push(stage);
    }
    if (q) {
        where.push(
            "(l.first_name LIKE ? OR l.last_name LIKE ? OR l.email LIKE ? OR l.company LIKE ?)"
        );
        const like = `%${q}%`;
        params.push(like, like, like, like);
    }

    const whereSql = `WHERE ${where.join(" AND ")}`;

    const [[countRow]] = await db.execute(
        `SELECT COUNT(*) AS total FROM affiliate_leads l ${whereSql}`,
        params
    );
    const total = Number(countRow?.total) || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const [rows] = await db.execute(
        `SELECT
            l.id,
            l.affiliate_id,
            l.pipeline_id,
            l.stage_key,
            l.referral_id,
            l.first_name,
            l.last_name,
            l.email,
            l.company,
            l.phone,
            l.plan,
            l.subscription_status,
            l.plan_expires_at,
            l.created_at,
            r.referral_code,
            r.status AS referral_status,
            r.current_plan,
            r.last_commission_at
         FROM affiliate_leads l
         JOIN affiliate_referrals r ON r.id = l.referral_id
         ${whereSql}
         ORDER BY l.created_at DESC
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
    );

    return NextResponse.json({
        success: true,
        leads: rows,
        total,
        page: safePage,
        pageSize,
        totalPages,
    });
}