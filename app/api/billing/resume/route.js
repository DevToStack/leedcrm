// app/api/billing/resume/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const isPrivileged =
        user.role === "admin" ||
        user.role === "owner" ||
        user.permissions?.includes?.("billing.manage");
    if (!isPrivileged) {
        return NextResponse.json(
            { success: false, message: "You don't have permission to change plans" },
            { status: 403 }
        );
    }

    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const targetPlan = String(body?.plan || "").toLowerCase();
    if (!targetPlan) {
        return NextResponse.json({ success: false, message: "Missing plan" }, { status: 400 });
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // Find a paused, non-expired subscription for this plan
        const [rows] = await conn.execute(
            `SELECT id, plan, expires_at
             FROM subscriptions
             WHERE tenant_id = ?
               AND plan = ?
               AND status = 'paused'
               AND (expires_at IS NULL OR expires_at > NOW())
             ORDER BY id DESC
             LIMIT 1`,
            [user.tenant_id, targetPlan]
        );
        const target = rows[0];
        if (!target) {
            await conn.rollback();
            return NextResponse.json(
                { success: false, message: "No resumable subscription for this plan" },
                { status: 400 }
            );
        }

        // Pause the currently active one (if any)
        await conn.execute(
            `UPDATE subscriptions SET status = 'paused'
             WHERE tenant_id = ? AND status = 'active'`,
            [user.tenant_id]
        );

        // Resume the target
        await conn.execute(
            `UPDATE subscriptions SET status = 'active'
             WHERE id = ?`,
            [target.id]
        );

        // Sync tenant plan
        await conn.execute(
            "UPDATE tenants SET plan = ? WHERE id = ?",
            [targetPlan, user.tenant_id]
        );

        await conn.commit();
        return NextResponse.json({
            success: true,
            plan: targetPlan,
            resumed: true,
            expires_at: target.expires_at,
        });
    } catch (e) {
        await conn.rollback();
        console.error("Resume error:", e);
        return NextResponse.json(
            { success: false, message: "Failed to resume subscription" },
            { status: 500 }
        );
    } finally {
        conn.release();
    }
}