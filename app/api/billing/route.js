// app/api/billing/route.js
import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getLimitsForPlan } from "@/lib/planConstants";

function scalar(rows, key) {
    if (!rows || !rows.length) return 0;
    const v = rows[0][key];
    return v == null ? 0 : Number(v);
}

function resolveLimits(sub) {
    const plan = sub?.plan || "free";
    const fallback = getLimitsForPlan(plan);

    // ✅ Storage cap derived from plan name (no DB column needed)
    let storageLimit;
    if (plan === "free") {
        storageLimit = 1000;
    } else if (plan === "starter") {
        storageLimit = 10000;
    } else if (plan === "pro") {
        storageLimit = 50000;
    } else if (plan === "enterprise") {
        storageLimit = null;   // custom / unlimited
    } else {
        storageLimit = 1000;   // safe default
    }

    return {
        maxLeads: sub?.monthly_limit ?? fallback.maxLeads,
        maxPipelines: sub?.max_pipelines ?? fallback.maxPipelines, // null = unlimited
        maxAgents: sub?.max_agents ?? fallback.maxAgents,
        maxUsers: sub?.max_users ?? fallback.maxUsers,
        storageLimit,          // ← now computed, not read from DB
    };
}

export async function GET() {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false }, { status: 401 });

    try {
        const [tenants] = await db.execute(
            "SELECT plan, name, slug FROM tenants WHERE id = ? LIMIT 1",
            [user.tenant_id]
        );

        // ✅ Non-expired subscriptions (active + paused with time left),
        //    including their snapshotted limits + usage counters + storage.
        const [subs] = await db.execute(
            `SELECT id, plan, status, expires_at,
                    monthly_limit, max_pipelines, max_agents, max_users,
                    leads_used_this_cycle, pipelines_used, agents_used, users_used,
                    CASE
                        WHEN expires_at IS NOT NULL AND expires_at > NOW()
                        THEN DATEDIFF(expires_at, NOW())
                        ELSE NULL
                    END AS days_left
             FROM subscriptions
             WHERE tenant_id = ?
               AND (status IN ('active', 'paused'))
               AND (expires_at IS NULL OR expires_at > NOW())
             ORDER BY id DESC
             LIMIT 20`,
            [user.tenant_id]
        );

        // Full history for the table
        const [history] = await db.execute(
            `SELECT id, plan, status, expires_at,
                    monthly_limit, max_pipelines, max_agents, max_users,
                    leads_used_this_cycle, pipelines_used, agents_used, users_used
             FROM subscriptions
             WHERE tenant_id = ?
             ORDER BY id DESC
             LIMIT 50`,
            [user.tenant_id]
        );

        const leads = await db.execute("SELECT COUNT(*) from leads")
        const activeSub = (subs || []).find((s) => s.status === "active") || null;
        const plan = activeSub?.plan || tenants[0]?.plan || "free";
        const limits = resolveLimits(activeSub);

        // ✅ Usage comes from the ACTIVE subscription's counters.
        //    If there is no active row yet, fall back to tenant-wide counts
        //    so the UI still renders something sensible.
        const leadsUsed = Number(activeSub?.leads_used_this_cycle ?? 0);
        const pipelinesUsed = Number(activeSub?.pipelines_used ?? 0);
        const agentsUsed = Number(activeSub?.agents_used ?? 0);
        const usersUsed = Number(activeSub?.users_used ?? 0);

        // ✅ Storage usage: prefer the subscription counter; if null/missing
        //    (pre-migration rows), compute from the leads table so the UI
        //    never shows 0 when the tenant actually has leads.
        let storageUsed =
            activeSub?.storage_used != null ? Number(activeSub.storage_used) : null;

        if (storageUsed == null) {
            try {
                const [cntRows] = await db.execute(
                    "SELECT COUNT(*) AS c FROM leads WHERE tenant_id = ?",
                    [user.tenant_id]
                );
                storageUsed = scalar(cntRows, "c");
            } catch {
                storageUsed = 0;
            }
        }

        // Annotate every subscription with its own resolved limits + usage
        // so the history/resume UI can show per-plan numbers.
        const withMeta = (rows) =>
            (rows || []).map((s) => {
                const l = resolveLimits(s);
                return {
                    id: s.id,
                    plan: s.plan,
                    status: s.status,
                    expires_at: s.expires_at,
                    days_left: s.days_left ?? null,
                    usage: {
                        leads: { used: Number(s.leads_used_this_cycle ?? 0), limit: l.maxLeads },
                        pipelines: { used: Number(s.pipelines_used ?? 0), limit: l.maxPipelines },
                        agents: { used: Number(s.agents_used ?? 0), limit: l.maxAgents },
                        users: { used: Number(s.users_used ?? 0), limit: l.maxUsers },
                        // ✅ NEW: per-subscription storage snapshot
                        storage: {
                            used: Number(leads ?? 0),
                            limit: l.storageLimit,
                        },
                    },
                };
            });

        const liveSubscriptions = withMeta(subs);
        const subscriptionHistory = withMeta(history);

        // Resumable paused plans (not expired, has days left)
        const resumable = {};
        for (const s of liveSubscriptions) {
            if (s.status === "paused" && s.days_left != null && s.days_left > 0) {
                if (!resumable[s.plan]) resumable[s.plan] = s;
            }
        }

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
            subscriptions: subscriptionHistory,
            liveSubscriptions,
            resumablePlans: resumable,
            // ✅ Active-subscription usage (source of truth for limit checks)
            usage: {
                leads: {
                    used: leadsUsed,
                    limit: limits.maxLeads,
                },
                pipelines: {
                    used: pipelinesUsed,
                    limit: limits.maxPipelines, // null = unlimited
                },
                users: {
                    used: usersUsed,
                    limit: limits.maxUsers,
                    agentsUsed,
                    agentsLimit: limits.maxAgents,
                },
                // ✅ NEW: lead-storage usage + cap
                //    limit: number (1000/10000/50000) or null (enterprise/custom)
                storage: {
                    used: storageUsed,
                    limit: limits.storageLimit,
                },
            },
            activeSubscription: activeSub
                ? {
                    id: activeSub.id,
                    plan: activeSub.plan,
                    status: activeSub.status,
                    expires_at: activeSub.expires_at,
                    days_left: activeSub.days_left ?? null,
                    storage_limit: limits.storageLimit,   // ✅ NEW (convenience)
                    storage_used: storageUsed,            // ✅ NEW (convenience)
                }
                : null,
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