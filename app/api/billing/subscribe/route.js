import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_ORDER } from "@/lib/plans";

const ALLOWED_PLANS = PLAN_ORDER;
const PERIOD_DAYS = 30;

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
        return NextResponse.json(
            { success: false, message: "Invalid request body" },
            { status: 400 }
        );
    }

    const plan = String(body?.plan || "").toLowerCase();
    if (!ALLOWED_PLANS.includes(plan)) {
        return NextResponse.json(
            { success: false, message: "Invalid plan" },
            { status: 400 }
        );
    }

    try {
        // 1. Cancel any currently active subscription
        await db.execute(
            `UPDATE subscriptions
                SET status = 'cancelled'
              WHERE tenant_id = ? AND status = 'active'`,
            [user.tenant_id]
        );

        // 2. Insert the new subscription
        let expiresAt = null;
        if (plan !== "free") {
            const d = new Date();
            d.setDate(d.getDate() + PERIOD_DAYS);
            expiresAt = d;
        }

        await db.execute(
            `INSERT INTO subscriptions (tenant_id, plan, status, expires_at)
             VALUES (?, ?, 'active', ?)`,
            [user.tenant_id, plan, expiresAt]
        );

        // 3. Update the tenant's plan column
        await db.execute(
            "UPDATE tenants SET plan = ? WHERE id = ?",
            [plan, user.tenant_id]
        );

        return NextResponse.json({ success: true, plan });
    } catch (error) {
        console.error("Subscribe API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to switch plan" },
            { status: 500 }
        );
    }
}