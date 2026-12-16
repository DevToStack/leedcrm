import db from "@/lib/db";

export const PLAN_LIMITS = {
    free: { maxPipelines: 1, maxLeadsPerPipeline: 100 },
    pro: { maxPipelines: 5, maxLeadsPerPipeline: 1000 },
    enterprise: { maxPipelines: 999, maxLeadsPerPipeline: 999999 },
};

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

    if (count >= limits.maxPipelines) {
        return {
            code: "PIPELINE_LIMIT",
            message: `Your ${plan} plan allows ${limits.maxPipelines} pipeline${limits.maxPipelines === 1 ? "" : "s"
                }. Upgrade to add more.`,
            current: count,
            limit: limits.maxPipelines,
            plan,
        };
    }
    return null;
}

export async function checkCanAddLead(pipelineId) {
    const [rows] = await db.execute(
        `SELECT t.plan, COUNT(l.id) AS lead_count
         FROM pipelines p
         JOIN tenants t ON t.id = p.tenant_id
         LEFT JOIN leads l ON l.pipeline_id = p.id
         WHERE p.id = ?
         GROUP BY t.plan`,
        [pipelineId]
    );
    const row = rows[0];
    if (!row) return { code: "NOT_FOUND", message: "Pipeline not found" };

    const limits = getLimitsForPlan(row.plan);
    if (Number(row.lead_count) >= limits.maxLeadsPerPipeline) {
        return {
            code: "LEAD_LIMIT",
            message: `This pipeline is full (${limits.maxLeadsPerPipeline} leads). Upgrade or start a new pipeline.`,
            current: Number(row.lead_count),
            limit: limits.maxLeadsPerPipeline,
            plan: row.plan,
        };
    }
    return null;
}