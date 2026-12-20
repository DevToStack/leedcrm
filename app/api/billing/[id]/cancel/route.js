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

    try {
        const [result] = await db.execute(
            `UPDATE subscriptions
             SET status = 'cancelled',
                 cancel_at_period_end = 1,
                 cancelled_at = NOW()
             WHERE id = ? AND tenant_id = ? AND status IN ('active', 'paused')`,
            [id, user.tenant_id]
        );
        if (!result?.affectedRows) {
            return NextResponse.json(
                { success: false, message: "Subscription can't be cancelled" },
                { status: 400 }
            );
        }
        return NextResponse.json({ success: true });
    } catch (e) {
        console.error("Cancel error:", e);
        return NextResponse.json({ success: false, message: "Failed to cancel" }, { status: 500 });
    }
}