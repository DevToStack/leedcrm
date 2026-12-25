// app/api/affiliate/join/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { enrollAffiliate } from "@/lib/affiliate";

export async function POST() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    // Only owners/admins can enroll their tenant as an affiliate
    const isPrivileged =
        user.role === "owner" ||
        user.role === "admin" ||
        user.permissions?.includes?.("affiliate.manage");
    if (!isPrivileged) {
        return NextResponse.json(
            { success: false, message: "Only owners can join the affiliate program." },
            { status: 403 }
        );
    }

    // Already enrolled? Return the existing code idempotently.
    const [existing] = await db.execute(
        `SELECT a.id, a.referral_code, ap.id AS pipeline_id
         FROM affiliates a
         JOIN affiliate_pipelines ap ON ap.affiliate_id = a.id
         WHERE a.user_id = ? LIMIT 1`,
        [user.id]
    );
    if (existing[0]) {
        return NextResponse.json({
            success: true,
            alreadyEnrolled: true,
            referralCode: existing[0].referral_code,
            pipelineId: existing[0].pipeline_id,
        });
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const { affiliateId, pipelineId, referralCode } = await enrollAffiliate(
            conn,
            { tenantId: user.tenant_id, userId: user.id }
        );
        await conn.commit();
        return NextResponse.json({
            success: true,
            referralCode,
            pipelineId,
            affiliateId,
        });
    } catch (e) {
        await conn.rollback();
        console.error("Affiliate enroll error:", e);
        return NextResponse.json(
            { success: false, message: "Failed to join affiliate program." },
            { status: 500 }
        );
    } finally {
        conn.release();
    }
}