// lib/subscriptions.js

export async function getActiveSubscription(conn, tenantId) {
    const [rows] = await conn.execute(
        `SELECT id, plan, monthly_limit, max_pipelines, max_agents, max_users,
                leads_used_this_cycle, pipelines_used, agents_used, users_used
         FROM subscriptions
         WHERE tenant_id = ? AND status = 'active'
         ORDER BY id DESC LIMIT 1`,
        [tenantId]
    );
    return rows[0] || null;
}