// app/api/billing/verify-payment/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/ashfree";
import { getLimitsForPlan } from "@/lib/planConstants";
import {
    getReferralByTenant,
    classifyEvent,
    advanceReferralOnBilling,
    accrueCommission,
} from "@/lib/affiliate";

const PERIOD_DAYS = 30;

export async function POST(req) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let body;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const orderId = String(body?.orderId || "");
    if (!orderId)
        return NextResponse.json({ success: false, message: "Missing orderId" }, { status: 400 });

    const [rows] = await db.execute(
        `SELECT * FROM payment_orders WHERE order_id = ? AND tenant_id = ? LIMIT 1`,
        [orderId, user.tenant_id]
    );
    const orderRow = rows[0];
    if (!orderRow)
        return NextResponse.json({ success: false, message: "Order not found" }, { status: 404 });

    if (orderRow.status === "PAID") {
        return NextResponse.json({ success: true, alreadyProcessed: true });
    }

    let ashfreeOrder;
    try {
        ashfreeOrder = await getOrder(orderId);
    } catch (e) {
        console.error("Ashfree verify error:", e);
        return NextResponse.json({ success: false, message: "Verification failed" }, { status: 502 });
    }

    if (ashfreeOrder.order_status !== "PAID") {
        return NextResponse.json(
            { success: false, message: `Payment not completed (${ashfreeOrder.order_status})` },
            { status: 402 }
        );
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // Idempotency guard
        const [upd] = await conn.execute(
            `UPDATE payment_orders SET status = 'PAID', paid_at = NOW()
             WHERE order_id = ? AND status = 'PENDING'`,
            [orderId]
        );
        if (upd.affectedRows === 0) {
            await conn.commit();
            return NextResponse.json({ success: true, alreadyProcessed: true });
        }

        // Pause previous active subscription
        await conn.execute(
            `UPDATE subscriptions SET status = 'paused'
             WHERE tenant_id = ? AND status = 'active'`,
            [user.tenant_id]
        );

        // Snapshot limits from plan config
        const limits = getLimitsForPlan(orderRow.plan);
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + PERIOD_DAYS);
        const expiresSql = expiresAt.toISOString().slice(0, 19).replace("T", " ");
        const startSql = new Date().toISOString().slice(0, 19).replace("T", " ");

        await conn.execute(
            `INSERT INTO subscriptions
               (tenant_id, plan, status, expires_at, monthly_limit,
                max_pipelines, max_agents, max_users,
                leads_used_this_cycle, pipelines_used, agents_used, users_used,
                cycle_started_at, cycle_ends_at)
             VALUES (?, ?, 'active', ?, ?,
                     ?, ?, ?,
                     0, 0, 0, 0,
                     ?, DATE_ADD(?, INTERVAL 1 MONTH))`,
            [
                user.tenant_id, orderRow.plan, expiresSql, limits.maxLeads,
                limits.maxPipelines, limits.maxAgents, limits.maxUsers,
                startSql, startSql,
            ]
        );

        await conn.execute("UPDATE tenants SET plan = ? WHERE id = ?", [
            orderRow.plan, user.tenant_id,
        ]);

        // ── Affiliate: detect referral, classify event, accrue commission ──
        const referral = await getReferralByTenant(conn, user.tenant_id);
        if (referral) {
            const eventType = classifyEvent(referral, orderRow.plan);

            if (eventType) {
                const billingPeriod = new Date().toISOString().slice(0, 7); // 'YYYY-MM'

                await advanceReferralOnBilling(conn, {
                    referral,
                    plan: orderRow.plan,
                    subscriptionStatus: "active",
                    planExpiresAt: expiresSql,
                    eventType,
                });

                await accrueCommission(conn, {
                    referralId: referral.id,
                    affiliateId: referral.affiliate_id,
                    billingPeriod,
                    eventType,
                    plan: orderRow.plan,
                    amount: Number(orderRow.amount),
                    currency: "INR", // or "USD" — match your Ashfree currency
                });
            }
        }

        await conn.commit();
        return NextResponse.json({ success: true, plan: orderRow.plan });
    } catch (e) {
        await conn.rollback();
        console.error("DB transaction error:", e);
        return NextResponse.json({ success: false, message: "Failed to apply plan" }, { status: 500 });
    } finally {
        conn.release();
    }
}