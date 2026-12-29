// app/api/affiliate/dashboard/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        // 1. Affiliate + pipeline (LEFT JOIN so missing pipeline doesn't hide the affiliate)
        const [affRows] = await db.execute(
            `SELECT a.*, ap.id AS pipeline_id, ap.name AS pipeline_name
       FROM affiliates a
       LEFT JOIN affiliate_pipelines ap ON ap.affiliate_id = a.id
       WHERE a.user_id = ? LIMIT 1`,
            [user.id]
        );

        if (!affRows[0]) {
            return NextResponse.json({ success: true, isAffiliate: false });
        }

        const affiliate = affRows[0];
        const pipelineId = affiliate.pipeline_id;

        // 2. Pipeline stage counts (guard on pipelineId)
        let stageRows = [];
        if (pipelineId) {
            [stageRows] = await db.execute(
                `SELECT s.status_key, s.name, s.position, s.color, s.is_won, s.is_lost,
                COUNT(l.id) AS count
         FROM affiliate_pipeline_stages s
         LEFT JOIN affiliate_leads l
           ON l.pipeline_id = s.pipeline_id AND l.stage_key = s.status_key
         WHERE s.pipeline_id = ?
         GROUP BY s.id, s.status_key, s.name, s.position, s.color, s.is_won, s.is_lost
         ORDER BY s.position ASC`,
                [pipelineId]
            );
        }

        // 3. Recent referrals
        const [referralRows] = await db.execute(
            `SELECT l.id, l.first_name, l.last_name, l.email, l.company,
              l.stage_key, l.plan, l.subscription_status,
              l.plan_expires_at, l.created_at,
              r.current_plan, r.status AS referral_status
       FROM affiliate_leads l
       JOIN affiliate_referrals r ON r.id = l.referral_id
       WHERE l.affiliate_id = ?
       ORDER BY l.created_at DESC
       LIMIT 8`,
            [affiliate.id]
        );

        // 4. Monthly commissions — prefer billing_period over created_at
        const [monthlyRows] = await db.execute(
            `SELECT billing_period AS month,
              SUM(commission_amount) AS amount,
              COUNT(*) AS count
       FROM affiliate_commissions
       WHERE affiliate_id = ?
         AND status IN ('pending','approved','paid')
         AND billing_period >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 6 MONTH), '%Y-%m')
       GROUP BY billing_period
       ORDER BY billing_period ASC`,
            [affiliate.id]
        );

        // 5. Payout summary
        const [payoutRows] = await db.execute(
            `SELECT
          COALESCE(SUM(CASE WHEN status = 'paid' THEN amount END), 0) AS paid,
          COALESCE(SUM(CASE WHEN status IN ('pending','processing') THEN amount END), 0) AS pending
       FROM affiliate_payouts
       WHERE affiliate_id = ?`,
            [affiliate.id]
        );

        // 6. Commission totals
        const [commRows] = await db.execute(
            `SELECT
          COALESCE(SUM(CASE WHEN status = 'approved' THEN commission_amount END), 0) AS approved,
          COALESCE(SUM(CASE WHEN status = 'pending'  THEN commission_amount END), 0) AS pending,
          COALESCE(SUM(CASE WHEN status = 'paid'     THEN commission_amount END), 0) AS paid
       FROM affiliate_commissions
       WHERE affiliate_id = ?`,
            [affiliate.id]
        );

        return NextResponse.json({
            success: true,
            isAffiliate: true,
            affiliate: {
                id: affiliate.id,
                referralCode: affiliate.referral_code,
                status: affiliate.status,
                commissionRate: Number(affiliate.commission_rate),
                totalReferrals: Number(affiliate.total_referrals),
                totalActiveRefs: Number(affiliate.total_active_refs),
                totalEarned: Number(affiliate.total_earned),
                totalPaid: Number(affiliate.total_paid),
                pipelineId,
                pipelineName: affiliate.pipeline_name,
            },
            stages: stageRows,
            referrals: referralRows,
            monthly: monthlyRows,
            payouts: {
                paid: Number(payoutRows[0]?.paid || 0),
                pending: Number(payoutRows[0]?.pending || 0),
            },
            commissions: {
                approved: Number(commRows[0]?.approved || 0),
                pending: Number(commRows[0]?.pending || 0),
                paid: Number(commRows[0]?.paid || 0),
            },
        });
    } catch (err) {
        console.error("[affiliate/dashboard]", err);
        return NextResponse.json({ success: false, error: "internal" }, { status: 500 });
    }
}