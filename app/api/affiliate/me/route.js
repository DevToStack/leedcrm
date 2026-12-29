// app/api/affiliate/me/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const [rows] = await db.execute(
        `SELECT id, tenant_id, user_id, referral_code, status,
            commission_rate, payout_method, payout_details,
            total_referrals, total_active_refs, total_earned, total_paid,
            created_at, updated_at
     FROM affiliates
     WHERE user_id = ? LIMIT 1`,
        [user.id]
    );

    if (!rows[0]) {
        return NextResponse.json({ success: true, isAffiliate: false });
    }

    return NextResponse.json({
        success: true,
        isAffiliate: true,
        affiliate: rows[0],
    });
}