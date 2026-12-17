import db from "@/lib/db";

export const PLAN_LIMITS = {
    free: {
        maxPipelines: 1,
        maxLeads: 100,
        maxAgents: 1,       // 1 owner + 1 agent (total 2 seats)
        maxUsers: 2,        // owner + agents
    },
    starter: {
        maxPipelines: 2,
        maxLeads: 1000,
        maxAgents: 2,       // 1 owner + 2 agents (total 3 seats)
        maxUsers: 3,
    },
    pro: {
        maxPipelines: 5,
        maxLeads: 5000,
        maxAgents: 5,       // 1 owner + 5 agents (total 6 seats)
        maxUsers: 6,
    },
    enterprise: {
        maxPipelines: null, // unlimited
        maxLeads: 20000,
        maxAgents: 15,      // 1 owner + 15 agents (total 16 seats)
        maxUsers: 16,
    },
};

export const PLAN_PRICES = {
    free: 0,
    starter: 199,
    pro: 799,
    enterprise: null, // contact sales
};

export const PLAN_ORDER = ["free", "starter", "pro", "enterprise"];

export function getLimitsForPlan(plan) {
    return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}

export async function getTenantPlan(tenantId) {
    const [rows] = await db.execute(
        "SELECT plan FROM tenants WHERE id = ? LIMIT 1",
        [tenantId]
    );
    return rows[0]?.plan || "free";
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