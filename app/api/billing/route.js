import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        // Current tenant plan
        const [tenants] = await db.execute(
            "SELECT plan, name, slug FROM tenants WHERE id = ? LIMIT 1",
            [user.tenant_id]
        );

        // Subscription history
        const [subs] = await db.execute(
            `SELECT id, plan, status, expires_at
             FROM subscriptions
             WHERE tenant_id = ?
             ORDER BY id DESC
             LIMIT 10`,
            [user.tenant_id]
        );

        return NextResponse.json({
            success: true,
            plan: tenants[0]?.plan || "free",
            tenant: {
                name: tenants[0]?.name || "",
                slug: tenants[0]?.slug || "",
            },
            subscriptions: subs || [],
        });
    } catch (error) {
        console.error("Billing API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load billing" },
            { status: 500 }
        );
    }
}