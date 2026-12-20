// app/api/billing/subscribe/route.js
import { NextResponse } from "next/server";
import crypto from "crypto";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { PLAN_ORDER, PLAN_PRICES } from "@/lib/planConstants";
import { getLimitsForPlan } from "@/lib/planConstants";
import { createOrder } from "@/lib/ashfree";

export async function POST(req) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    const isPrivileged =
        user.role === "admin" ||
        user.role === "owner" ||
        user.permissions?.includes?.("billing.manage");
    if (!isPrivileged)
        return NextResponse.json(
            { success: false, message: "You don't have permission to change plans" },
            { status: 403 }
        );

    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const plan = String(body?.plan || "").toLowerCase();
    if (!PLAN_ORDER.includes(plan))
        return NextResponse.json({ success: false, message: "Invalid plan" }, { status: 400 });

    const amount = PLAN_PRICES[plan];

    // Free plan: switch directly (no payment)
    if (plan === "free" || amount === 0) {
        try {
            const limits = getLimitsForPlan(plan);
            const cycleStart = new Date();
            const startSql = cycleStart.toISOString().slice(0, 19).replace("T", " ");

            await db.transaction(async (conn) => {
                // Pause previous active subscription (do NOT cancel)
                await conn.execute(
                    `UPDATE subscriptions SET status = 'paused'
                     WHERE tenant_id = ? AND status = 'active'`,
                    [user.tenant_id]
                );

                // Insert new active subscription WITH snapshot of all limits
                await conn.execute(
                    `INSERT INTO subscriptions
                       (tenant_id, plan, status, expires_at, monthly_limit,
                        max_pipelines, max_agents, max_users,
                        leads_used_this_cycle, pipelines_used, agents_used, users_used,
                        cycle_started_at, cycle_ends_at)
                     VALUES (?, ?, 'active', NULL, ?,
                             ?, ?, ?,
                             0, 0, 0, 0,
                             ?, DATE_ADD(?, INTERVAL 1 MONTH))`,
                    [
                        user.tenant_id,
                        plan,
                        limits.maxLeads,
                        limits.maxPipelines,   // null = unlimited
                        limits.maxAgents,
                        limits.maxUsers,
                        startSql,
                        startSql,
                    ]
                );

                await conn.execute(
                    "UPDATE tenants SET plan = ? WHERE id = ?",
                    [plan, user.tenant_id]
                );
            });

            return NextResponse.json({ success: true, plan, requiresPayment: false });
        } catch (e) {
            console.error("Free plan switch error:", e);
            return NextResponse.json({ success: false, message: "Failed" }, { status: 500 });
        }
    }

    // Paid plan: create Ashfree order
    try {
        const orderId = `ord_${user.tenant_id}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

        const order = await createOrder({
            orderId,
            amount,
            customer: {
                id: String(user.id),
                name: user.name || "Customer",
                email: user.email,
                phone: user.phone,
            },
            note: `Plan upgrade to ${plan} for tenant ${user.tenant_id}`,
        });

        await db.execute(
            `INSERT INTO payment_orders
               (order_id, tenant_id, user_id, plan, amount, status, created_at)
             VALUES (?, ?, ?, ?, ?, 'PENDING', NOW())`,
            [orderId, user.tenant_id, user.id, plan, amount]
        );

        return NextResponse.json({
            success: true,
            requiresPayment: true,
            orderId,
            paymentSessionId: order.payment_session_id,
            amount,
            plan,
        });
    } catch (e) {
        console.error("Ashfree create order error:", e);
        return NextResponse.json(
            { success: false, message: "Failed to initiate payment" },
            { status: 500 }
        );
    }
}