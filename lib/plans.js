// lib/plans.js
// ⚠️ Server-only: imports db. Do NOT import this from a "use client" component.

import db from "@/lib/db";

// Re-export pure constants so existing server code importing from "@/lib/plans"
// continues to work unchanged.
export {
    PLAN_LIMITS,
    PLAN_PRICES,
    PLAN_ORDER,
    PLAN_MONTHLY_LEAD_QUOTA,
    getLimitsForPlan,
} from "@/lib/planConstants";

// Internal imports for the DB-backed functions below
import { getLimitsForPlan } from "@/lib/planConstants";

export async function getTenantPlan(tenantId) {
    const [rows] = await db.execute(
        "SELECT plan FROM tenants WHERE id = ? LIMIT 1",
        [tenantId]
    );
    return rows[0]?.plan || "free";
}

// lib/plans.js — ADD new exports

/**
 * Atomically reserve `count` lead slots for the tenant's active cycle.
 * Returns:
 *   { ok: true, cycleStartedAt }
 *   { ok: false, code: 'NO_SUBSCRIPTION' }
 *   { ok: false, code: 'LEAD_LIMIT', plan, limit, current, requested }
 *
 * MUST be called inside the same transaction that inserts the lead(s).
 * Pass the connection object (from db.transaction / db.getConnection).
 */
export async function reserveLeads(conn, tenantId, count = 1) {
    if (count <= 0) return { ok: true };

    // 1. Read the active subscription's cycle state
    const [subs] = await conn.execute(
        `SELECT plan, monthly_limit, leads_used_this_cycle,
                cycle_started_at, cycle_ends_at
         FROM subscriptions
         WHERE tenant_id = ? AND status = 'active'
         LIMIT 1`,
        [tenantId]
    );
    const sub = subs[0];
    if (!sub) return { ok: false, code: "NO_SUBSCRIPTION" };

    // 2. Atomic check-and-increment (race-safe)
    const [res] = await conn.execute(
        `UPDATE subscriptions
         SET leads_used_this_cycle = leads_used_this_cycle + ?
         WHERE tenant_id = ? AND status = 'active'
           AND leads_used_this_cycle + ? <= monthly_limit`,
        [count, tenantId, count]
    );

    if (res.affectedRows === 0) {
        return {
            ok: false,
            code: "LEAD_LIMIT",
            plan: sub.plan,
            limit: sub.monthly_limit,
            current: sub.leads_used_this_cycle,
            requested: count,
        };
    }
    return { ok: true, cycleStartedAt: sub.cycle_started_at };
}

/**
 * Release unused slots — call this if a transaction rolls back after
 * reserveLeads succeeded (e.g. the INSERT failed).
 */
export async function releaseLeads(conn, tenantId, count = 1) {
    if (count <= 0) return;
    await conn.execute(
        `UPDATE subscriptions
         SET leads_used_this_cycle = GREATEST(0, leads_used_this_cycle - ?)
         WHERE tenant_id = ? AND status = 'active'`,
        [count, tenantId]
    );
}

/**
 * Initialize / reset the cycle on a subscription row. Call this inside
 * the transaction that activates a plan (subscription API, /verify route).
 *
 * - Sets monthly_limit from PLAN_MONTHLY_LEAD_QUOTA[plan]
 * - Resets leads_used_this_cycle to 0
 * - Sets cycle_started_at = NOW(), cycle_ends_at = NOW() + 1 month
 */
export async function initQuotaCycle(conn, tenantId, plan, cycleStart = null) {
    const limit = PLAN_MONTHLY_LEAD_QUOTA[plan] ?? PLAN_MONTHLY_LEAD_QUOTA.free;
    const start = cycleStart ? new Date(cycleStart) : new Date();
    const startSql = start.toISOString().slice(0, 19).replace("T", " ");

    await conn.execute(
        `UPDATE subscriptions
         SET monthly_limit = ?,
             leads_used_this_cycle = 0,
             cycle_started_at = ?,
             cycle_ends_at = DATE_ADD(?, INTERVAL 1 MONTH)
         WHERE tenant_id = ? AND status = 'active'`,
        [limit, startSql, startSql, tenantId]
    );
}

/**
 * Read-only quota status for UI / usage endpoint.
 */
export async function getLeadUsage(tenantId) {
    const [rows] = await db.execute(
        `SELECT plan, monthly_limit, leads_used_this_cycle,
                cycle_started_at, cycle_ends_at
         FROM subscriptions
         WHERE tenant_id = ? AND status = 'active'
         LIMIT 1`,
        [tenantId]
    );
    const s = rows[0];
    if (!s) return null;
    return {
        plan: s.plan,
        limit: s.monthly_limit,
        used: s.leads_used_this_cycle,
        remaining: Math.max(0, s.monthly_limit - s.leads_used_this_cycle),
        cycleStartedAt: s.cycle_started_at,
        cycleEndsAt: s.cycle_ends_at,
    };
}

export async function checkCanCreatePipeline(tenantId) {
    const plan = await getTenantPlan(tenantId);
    const limits = getLimitsForPlan(plan);

    const [countRows] = await db.execute(
        "SELECT COUNT(*) AS c FROM pipelines WHERE tenant_id = ?",
        [tenantId]
    );
    const count = Number(countRows[0]?.c) || 0;

    if (limits.maxPipelines != null && count >= limits.maxPipelines) {
        return {
            code: "PIPELINE_LIMIT",
            message: `Your ${plan} plan allows ${limits.maxPipelines} pipeline${limits.maxPipelines === 1 ? "" : "s"}. Upgrade to add more.`,
            current: count,
            limit: limits.maxPipelines,
            plan,
        };
    }
    return null;
}

export async function checkCanAddLead(pipelineId) {
    // Load the pipeline's tenant + plan, plus the tenant-wide lead count
    const [rows] = await db.execute(
        `SELECT t.plan, t.id AS tenant_id
         FROM pipelines p
         JOIN tenants t ON t.id = p.tenant_id
         WHERE p.id = ? LIMIT 1`,
        [pipelineId]
    );
    const row = rows[0];
    if (!row) return { code: "NOT_FOUND", message: "Pipeline not found" };

    const limits = getLimitsForPlan(row.plan);

    const [countRows] = await db.execute(
        "SELECT COUNT(*) AS c FROM leads WHERE tenant_id = ?",
        [row.tenant_id]
    );
    const count = Number(countRows[0]?.c) || 0;

    if (limits.maxLeads != null && count >= limits.maxLeads) {
        return {
            code: "LEAD_LIMIT",
            message: `Your ${row.plan} plan allows ${limits.maxLeads.toLocaleString()} leads. Upgrade to add more.`,
            current: count,
            limit: limits.maxLeads,
            plan: row.plan,
        };
    }
    return null;
}

export async function checkCanAddUser(tenantId) {
    const plan = await getTenantPlan(tenantId);
    const limits = getLimitsForPlan(plan);

    const [countRows] = await db.execute(
        "SELECT COUNT(*) AS c FROM users WHERE tenant_id = ?",
        [tenantId]
    );
    const count = Number(countRows[0]?.c) || 0;

    if (limits.maxUsers != null && count >= limits.maxUsers) {
        return {
            code: "USER_LIMIT",
            message: `Your ${plan} plan allows ${limits.maxUsers} user${limits.maxUsers === 1 ? "" : "s"} (1 owner + ${limits.maxAgents} agent${limits.maxAgents === 1 ? "" : "s"}). Upgrade to add more.`,
            current: count,
            limit: limits.maxUsers,
            plan,
        };
    }
    return null;
}