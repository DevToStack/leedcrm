// lib/planConstants.js
// ⚠️ PURE constants & pure functions only. No db import. Safe for client + server.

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

// lib/planConstants.js — ADD this (don't modify PLAN_LIMITS)
export const PLAN_MONTHLY_LEAD_QUOTA = {
    free: 100,
    starter: 1000,
    pro: 5000,
    enterprise: 20000,
};

export const PLAN_ORDER = ["free", "starter", "pro", "enterprise"];

export function getLimitsForPlan(plan) {
    return PLAN_LIMITS[plan] || PLAN_LIMITS.free;
}