import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(_req, { params }) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const isPrivileged =
        user.role === "admin" ||
        user.role === "owner" ||
        user.permissions?.includes?.("billing.manage");
    if (!isPrivileged) {
        return NextResponse.json(
            { success: false, message: "You don't have permission" },
            { status: 403 }
        );
    }

    let { id } = await params;
    id = Number(id);

    if (!Number.isFinite(id)) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // Target must belong to tenant, be paused, and not expired
        const [rows] = await conn.execute(
            `SELECT id, plan, expires_at
             FROM subscriptions
             WHERE id = ? AND tenant_id = ? AND status = 'paused'
               AND (expires_at IS NULL OR expires_at > NOW())
             LIMIT 1`,
            [id, user.tenant_id]
        );
        const target = rows[0];
        if (!target) {
            await conn.rollback();
            return NextResponse.json(
                { success: false, message: "Subscription can't be resumed" },
                { status: 400 }
            );
        }

        // Pause whichever is currently active
        await conn.execute(
            `UPDATE subscriptions SET status = 'paused'
             WHERE tenant_id = ? AND status = 'active'`,
            [user.tenant_id]
        );

        // Activate the target
        await conn.execute(
            `UPDATE subscriptions SET status = 'active' WHERE id = ?`,
            [target.id]
        );

        await conn.execute(
            "UPDATE tenants SET plan = ? WHERE id = ?",
            [target.plan, user.tenant_id]
        );

        await conn.commit();
        return NextResponse.json({ success: true, plan: target.plan });
    } catch (e) {
        await conn.rollback();
        console.error("Resume error:", e);
        return NextResponse.json({ success: false, message: "Failed to resume" }, { status: 500 });
    } finally {
        conn.release();
    }
}