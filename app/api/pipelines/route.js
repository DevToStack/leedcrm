// app/api/pipelines/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getLimitsForPlan } from "@/lib/planConstants";

/* ──────────────────────────────────────────────────────────────
   Resolve the tenant's active subscription with its snapshotted
   limits + counters. Falls back to plan defaults if no row yet.
   ────────────────────────────────────────────────────────────── */
async function getActiveSubscription(conn, tenantId) {
    const [rows] = await conn.execute(
        `SELECT id, plan, status, expires_at,
                monthly_limit, max_pipelines, max_agents, max_users,
                leads_used_this_cycle, pipelines_used, agents_used, users_used
         FROM subscriptions
         WHERE tenant_id = ? AND status = 'active'
         ORDER BY id DESC
         LIMIT 1`,
        [tenantId]
    );
    return rows[0] || null;
}

function resolveLimits(sub) {
    const fallback = getLimitsForPlan(sub?.plan || "free");
    return {
        maxLeads: sub?.monthly_limit ?? fallback.maxLeads,
        maxPipelines: sub?.max_pipelines ?? fallback.maxPipelines, // null = unlimited
        maxAgents: sub?.max_agents ?? fallback.maxAgents,
        maxUsers: sub?.max_users ?? fallback.maxUsers,
    };
}

function isUnlimited(limit) {
    return limit == null;
}

function canUse(used, limit) {
    if (isUnlimited(limit)) return true;
    return Number(used) < Number(limit);
}

/* ────────────────────────────────────────────────────────────── */
export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        // Pipelines list (unchanged)
        const [pipelines] = await db.execute(
            `SELECT p.id, p.name, p.is_default, p.position, p.created_at,
                    COUNT(DISTINCT s.id) AS stage_count,
                    COUNT(DISTINCT l.id) AS lead_count,
                    COALESCE(SUM(l.value), 0) AS total_value
             FROM pipelines p
             LEFT JOIN pipeline_stages s ON s.pipeline_id = p.id
             LEFT JOIN leads l ON l.pipeline_id = p.id
             WHERE p.tenant_id = ?
             GROUP BY p.id
             ORDER BY p.is_default DESC, p.position ASC`,
            [user.tenant_id]
        );

        // ✅ Limits + usage come from the active subscription
        const sub = await getActiveSubscription(db, user.tenant_id);
        const plan = sub?.plan || "free";
        const limits = resolveLimits(sub);

        // ✅ Usage is the counter on the subscription, not pipelines.length
        const pipelinesUsed = Number(sub?.pipelines_used ?? 0);
        const canCreate = canUse(pipelinesUsed, limits.maxPipelines);

        return NextResponse.json({
            success: true,
            pipelines,
            plan,
            limits,
            usage: {
                pipelines: {
                    used: pipelinesUsed,
                    limit: limits.maxPipelines, // null = unlimited
                },
            },
            canCreate,
        });
    } catch (error) {
        console.error("GET pipelines error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load pipelines" },
            { status: 500 }
        );
    }
}

/* ────────────────────────────────────────────────────────────── */
export async function POST(request) {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ success: false, message: "Invalid body" }, { status: 400 });
    }

    const name = (body?.name || "").trim();
    if (!name) {
        return NextResponse.json(
            { success: false, message: "Name is required." },
            { status: 400 }
        );
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // 1) Active subscription + limits
        const sub = await getActiveSubscription(conn, user.tenant_id);
        if (!sub) {
            await conn.rollback();
            return NextResponse.json(
                { success: false, message: "No active subscription" },
                { status: 402 }
            );
        }
        const limits = resolveLimits(sub);

        // 2) Enforce limit against the subscription's own counter
        if (!canUse(sub.pipelines_used, limits.maxPipelines)) {
            await conn.rollback();
            return NextResponse.json(
                {
                    success: false,
                    message: `Pipeline limit reached for your plan (${limits.maxPipelines}). Upgrade to add more.`,
                    code: "PIPELINE_LIMIT",
                    limit: limits.maxPipelines,
                    used: Number(sub.pipelines_used),
                },
                { status: 402 }
            );
        }

        // 3) Position + default flag (tenant-wide)
        const [maxRow] = await conn.execute(
            "SELECT COALESCE(MAX(position), -1) AS maxPos FROM pipelines WHERE tenant_id = ?",
            [user.tenant_id]
        );
        const position = Number(maxRow[0].maxPos) + 1;

        const [countRow] = await conn.execute(
            "SELECT COUNT(*) AS c FROM pipelines WHERE tenant_id = ?",
            [user.tenant_id]
        );
        const isDefault = Number(countRow[0].c) === 0;

        // 4) Insert with subscription_id
        const [result] = await conn.execute(
            `INSERT INTO pipelines (tenant_id, subscription_id, name, is_default, position)
             VALUES (?, ?, ?, ?, ?)`,
            [user.tenant_id, sub.id, name, isDefault, position]
        );
        const pipelineId = result.insertId;

        // 5) Seed default stages (same connection/transaction)
        const seeds = [
            { name: "New", status_key: "new", position: 0, color: "#0ea5e9" },
            { name: "Contacted", status_key: "contacted", position: 1, color: "#f59e0b" },
            { name: "Qualified", status_key: "qualified", position: 2, color: "#8b5cf6" },
            { name: "Proposal", status_key: "proposal", position: 3, color: "#f97316" },
            { name: "Won", status_key: "won", position: 4, color: "#10b981" },
            { name: "Lost", status_key: "lost", position: 5, color: "#ef4444" },
        ];
        for (const st of seeds) {
            await conn.execute(
                `INSERT INTO pipeline_stages
                    (tenant_id, pipeline_id, name, status_key, position, color)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [user.tenant_id, pipelineId, st.name, st.status_key, st.position, st.color]
            );
        }

        // 6) Increment the subscription's pipeline counter
        await conn.execute(
            "UPDATE subscriptions SET pipelines_used = pipelines_used + 1 WHERE id = ?",
            [sub.id]
        );

        await conn.commit();

        return NextResponse.json(
            { success: true, id: pipelineId, subscriptionId: sub.id },
            { status: 201 }
        );
    } catch (error) {
        await conn.rollback();
        console.error("POST pipeline error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to create pipeline" },
            { status: 500 }
        );
    } finally {
        conn.release();
    }
}