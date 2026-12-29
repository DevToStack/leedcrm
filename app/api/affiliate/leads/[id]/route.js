// app/api/affiliate/leads/[id]/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let {id} = await params;
    id = Number(id);
    if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid lead id" },
            { status: 400 }
        );
    }

    // Resolve the affiliate for this user
    const [affRows] = await db.execute(
        `SELECT id, referral_code, commission_rate, status
         FROM affiliates WHERE user_id = ? LIMIT 1`,
        [user.id]
    );
    const affiliate = affRows[0];
    if (!affiliate) {
        return NextResponse.json(
            { success: false, message: "Not an affiliate" },
            { status: 403 }
        );
    }

    // Lead + referral (must belong to this affiliate)
    const [leadRows] = await db.execute(
        `SELECT
            l.id,
            l.affiliate_id,
            l.pipeline_id,
            l.stage_key,
            l.referral_id,
            l.referred_tenant_id,
            l.referred_user_id,
            l.first_name,
            l.last_name,
            l.email,
            l.company,
            l.phone,
            l.plan,
            l.subscription_status,
            l.plan_expires_at,
            l.last_reminder_at,
            l.notes,
            l.created_at,
            l.updated_at,
            r.referral_code,
            r.status AS referral_status,
            r.current_plan,
            r.subscription_status AS referral_subscription_status,
            r.plan_expires_at AS referral_plan_expires_at,
            r.last_commission_at,
            r.created_at AS referral_created_at
         FROM affiliate_leads l
         JOIN affiliate_referrals r ON r.id = l.referral_id
         WHERE l.id = ? AND l.affiliate_id = ?
         LIMIT 1`,
        [id, affiliate.id]
    );
    const lead = leadRows[0];
    if (!lead) {
        return NextResponse.json(
            { success: false, message: "Lead not found" },
            { status: 404 }
        );
    }

    // Stages for this affiliate's pipeline
    const [stages] = await db.execute(
        `SELECT s.status_key, s.name, s.position, s.color, s.is_won, s.is_lost
         FROM affiliate_pipeline_stages s
         JOIN affiliate_pipelines p ON p.id = s.pipeline_id
         WHERE p.affiliate_id = ?
         ORDER BY s.position ASC`,
        [affiliate.id]
    );

    // Commissions for this referral
    const [commissions] = await db.execute(
        `SELECT id, billing_period, event_type, plan, subscription_amount,
                commission_rate, commission_amount, currency, status,
                approved_at, paid_at, notes, created_at
         FROM affiliate_commissions
         WHERE affiliate_id = ? AND referral_id = ?
         ORDER BY created_at DESC
         LIMIT 24`,
        [affiliate.id, lead.referral_id]
    );

    return NextResponse.json({
        success: true,
        lead,
        stages,
        commissions,
    });
}