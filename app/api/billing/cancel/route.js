import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const isPrivileged =
        user.role === "admin" ||
        user.role === "owner" ||
        user.permissions?.includes?.("billing.manage");
    if (!isPrivileged) {
        return NextResponse.json(
            { success: false, message: "You don't have permission to cancel" },
            { status: 403 }
        );
    }

    try {
        // Mark active AND paused subscriptions as cancelled.
        // - 'active'  → the current plan (kept until expires_at, see note below)
        // - 'paused'  → previous plans that were paused on plan switch
        // All of them keep their expires_at so history is preserved.
        const [result] = await db.execute(
            `UPDATE subscriptions
                SET status = 'cancelled'
              WHERE tenant_id = ? AND status IN ('active', 'paused')`,
            [user.tenant_id]
        );

        if (!result?.affectedRows) {
            return NextResponse.json(
                { success: false, message: "No active subscription to cancel" },
                { status: 400 }
            );
        }

        // Note: we do NOT flip tenants.plan here — the app keeps the paid
        // features until expires_at passes. Your cron/worker should downgrade
        // tenants whose subscriptions are expired. If you want an immediate
        // downgrade, uncomment the line below:
        //
        // await db.execute(
        //     "UPDATE tenants SET plan = 'free' WHERE id = ?",
        //     [user.tenant_id]
        // );

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Cancel API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to cancel subscription" },
            { status: 500 }
        );
    }
}