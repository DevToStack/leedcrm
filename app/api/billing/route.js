import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getLimitsForPlan, PLAN_LIMITS } from "@/lib/planConstants";

function scalar(rows, key) {
    if (!rows || !rows.length) return 0;
    const v = rows[0][key];
    return v == null ? 0 : Number(v);
}

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        const [tenants] = await db.execute(
            "SELECT plan, name, slug FROM tenants WHERE id = ? LIMIT 1",
            [user.tenant_id]
        );

        const [subs] = await db.execute(
            `SELECT id, plan, status, expires_at
             FROM subscriptions
             WHERE tenant_id = ?
             ORDER BY id DESC
             LIMIT 10`,
            [user.tenant_id]
        );

        const plan = tenants[0]?.plan || "free";
        const limits = getLimitsForPlan(plan);

        const [
            [leadRows],
            [pipelineRows],
            [userRows],
        ] = await Promise.all([
            db.execute(
                "SELECT COUNT(*) AS c FROM leads WHERE tenant_id = ?",
                [user.tenant_id]
            ),
            db.execute(
                "SELECT COUNT(*) AS c FROM pipelines WHERE tenant_id = ?",
                [user.tenant_id]
            ),
            db.execute(
                "SELECT COUNT(*) AS c FROM users WHERE tenant_id = ?",
                [user.tenant_id]
            ),
        ]);

        const leadsUsed = scalar(leadRows, "c");
        const pipelinesUsed = scalar(pipelineRows, "c");
        const usersUsed = scalar(userRows, "c");

        const canManage =
            user.role === "admin" ||
            user.role === "owner" ||
            user.permissions?.includes?.("billing.manage");

        return NextResponse.json({
            success: true,
            plan,
            tenant: {
                name: tenants[0]?.name || "",
                slug: tenants[0]?.slug || "",
            },
            subscriptions: subs || [],
            usage: {
                leads: {
                    used: leadsUsed,
                    limit: limits.maxLeads,
                },
                pipelines: {
                    used: pipelinesUsed,
                    limit: limits.maxPipelines,
                },
                users: {
                    used: usersUsed,
                    limit: limits.maxUsers,
                    agentsLimit: limits.maxAgents,
                },
            },
            canManage,
        });
    } catch (error) {
        console.error("Billing API error:", error);
        return NextResponse.json(
            { success: false, message: "Failed to load billing" },
            { status: 500 }
        );
    }
}