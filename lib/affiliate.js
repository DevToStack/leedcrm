// lib/affiliate.js
import db from "@/lib/db";

const DEFAULT_COMMISSION_RATE = 20.0;

/* ──────────────────────────────────────────────────────────────
   Constants
   ────────────────────────────────────────────────────────────── */
export const AFFILIATE_STAGES = [
    { status_key: "new", name: "New Signup", position: 1, color: "#6366f1", is_won: 0, is_lost: 0 },
    { status_key: "activated", name: "Activated", position: 2, color: "#0ea5e9", is_won: 0, is_lost: 0 },
    { status_key: "active", name: "Active Subscriber", position: 3, color: "#10b981", is_won: 0, is_lost: 0 },
    { status_key: "expiring", name: "Expiring Soon", position: 4, color: "#f59e0b", is_won: 0, is_lost: 0 },
    { status_key: "reactivated", name: "Reactivated", position: 5, color: "#8b5cf6", is_won: 0, is_lost: 0 },
    { status_key: "churned", name: "Churned", position: 6, color: "#ef4444", is_won: 0, is_lost: 1 },
    { status_key: "lost", name: "Lost", position: 7, color: "#94a3b8", is_won: 0, is_lost: 1 },
];

/* ──────────────────────────────────────────────────────────────
   Code generator
   ────────────────────────────────────────────────────────────── */
export function generateReferralCode(prefix = "REF") {
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `${prefix}-${rand}`;
}

/* ──────────────────────────────────────────────────────────────
   Enrollment — creates affiliate + 1 pipeline + stages
   ────────────────────────────────────────────────────────────── */
/**
 * Enroll a user in the affiliate program.
 * Creates: affiliates row + 1 pipeline + 7 stages, all in one transaction.
 *
 * Returns { affiliateId, pipelineId, referralCode }.
 *
 * Throws if the user is already enrolled (caught by the unique key on
 * affiliates.user_id) — callers should check first for idempotency.
 */
export async function enrollAffiliate(conn, {
    tenantId,
    userId,
    commissionRate = DEFAULT_COMMISSION_RATE,
    name = "My Referrals",
}) {
    if (!conn) throw new Error("enrollAffiliate requires a DB connection");

    // 1. Generate a unique referral code (retry on collision)
    let referralCode;
    for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = generateReferralCode();
        const [dupe] = await conn.execute(
            `SELECT id FROM affiliates WHERE referral_code = ? LIMIT 1`,
            [candidate]
        );
        if (dupe.length === 0) {
            referralCode = candidate;
            break;
        }
    }
    if (!referralCode) {
        throw new Error("Could not generate a unique referral code");
    }

    // 2. Affiliate row — starts pending + KYC not started
    const [affRes] = await conn.execute(
        `INSERT INTO affiliates
            (tenant_id, user_id, referral_code, commission_rate,
             status, kyc_status, approval_status)
         VALUES (?, ?, ?, ?, 'active', 'not_started', 'pending')`,
        [tenantId, userId, referralCode, commissionRate]
    );
    const affiliateId = affRes.insertId;

    // 3. One pipeline (unique key on affiliate_id enforces the 1-pipeline limit)
    const [pipeRes] = await conn.execute(
        `INSERT INTO affiliate_pipelines (affiliate_id, name) VALUES (?, ?)`,
        [affiliateId, name]
    );
    const pipelineId = pipeRes.insertId;

    // 4. Fixed stages
    const values = AFFILIATE_STAGES.map(() => "(?,?,?,?,?,?,?)").join(",");
    const params = AFFILIATE_STAGES.flatMap((s) => [
        pipelineId, s.status_key, s.name, s.position, s.color, s.is_won, s.is_lost,
    ]);
    await conn.execute(
        `INSERT INTO affiliate_pipeline_stages
            (pipeline_id, status_key, name, position, color, is_won, is_lost)
         VALUES ${values}`,
        params
    );

    // 5. Audit log
    await conn.execute(
        `INSERT INTO affiliate_approval_events
            (affiliate_id, event_type, actor_id, actor_role, to_status)
         VALUES (?, 'enrolled', ?, 'system', 'pending')`,
        [affiliateId, userId]
    );

    return { affiliateId, pipelineId, referralCode };
}

// lib/affiliate.js

/**
 * Ensure the affiliate has a pipeline. If creating one, seed the default
 * stages so leads always have somewhere to go.
 * Returns { pipeline_id, stages } (stages ordered by position).
 */
export async function ensureAffiliatePipeline(conn, affiliateId) {
    // 1. Existing pipeline?
    const [pipeRows] = await conn.execute(
        `SELECT id FROM affiliate_pipelines WHERE affiliate_id = ? LIMIT 1`,
        [affiliateId]
    );

    let pipelineId = pipeRows[0]?.id;

    if (!pipelineId) {
        // 2. Create pipeline
        const [res] = await conn.execute(
            `INSERT INTO affiliate_pipelines (affiliate_id) VALUES (?)`,
            [affiliateId]
        );
        pipelineId = res.insertId;

        // 3. Seed default stages — order matters; position is 0-based
        const defaults = [
            { status_key: "new", name: "New", color: "#0ea5e9", is_won: 0, is_lost: 0 },
            { status_key: "active", name: "Active", color: "#10b981", is_won: 0, is_lost: 0 },
            { status_key: "expiring", name: "Expiring", color: "#f59e0b", is_won: 0, is_lost: 0 },
            { status_key: "churned", name: "Churned", color: "#ef4444", is_won: 0, is_lost: 1 },
        ];
        for (let i = 0; i < defaults.length; i++) {
            const s = defaults[i];
            await conn.execute(
                `INSERT INTO affiliate_pipeline_stages
                    (pipeline_id, status_key, name, position, color, is_won, is_lost)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [pipelineId, s.status_key, s.name, i, s.color, s.is_won, s.is_lost]
            );
        }
    }

    // 4. Return the stages (ordered)
    const [stages] = await conn.execute(
        `SELECT id, status_key, name, position, color, is_won, is_lost
         FROM affiliate_pipeline_stages
         WHERE pipeline_id = ?
         ORDER BY position ASC`,
        [pipelineId]
    );

    return { pipeline_id: pipelineId, stages };
}

/* ──────────────────────────────────────────────────────────────
   Lookups
   ────────────────────────────────────────────────────────────── */
export async function getAffiliateByCode(conn, code) {
    const [rows] = await conn.execute(
        `SELECT a.*, ap.id AS pipeline_id
         FROM affiliates a
         JOIN affiliate_pipelines ap ON ap.affiliate_id = a.id
         WHERE a.referral_code = ? AND a.status = 'active'
         LIMIT 1`,
        [code]
    );
    return rows[0] || null;
}

export async function getAffiliateByUser(conn, userId) {
    const [rows] = await conn.execute(
        `SELECT a.*, ap.id AS pipeline_id, ap.name AS pipeline_name
         FROM affiliates a
         JOIN affiliate_pipelines ap ON ap.affiliate_id = a.id
         WHERE a.user_id = ? LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
}

/**
 * Look up the referral for a tenant (used at billing time).
 * Returns the affiliate + referral row, or null if the tenant
 * was not referred by anyone.
 */
export async function getReferralByTenant(conn, tenantId) {
    const [rows] = await conn.execute(
        `SELECT r.*, a.status AS affiliate_status,
                a.commission_rate, a.pipeline_id,
                a.approval_status, a.kyc_status
         FROM affiliate_referrals r
         JOIN affiliates a ON a.id = r.affiliate_id
         JOIN affiliate_pipelines ap ON ap.id = a.pipeline_id
         WHERE r.referred_tenant_id = ?
         LIMIT 1`,
        [tenantId]
    );
    return rows[0] || null;
}

/* ──────────────────────────────────────────────────────────────
   Referral + lead creation (called from registration)
   ────────────────────────────────────────────────────────────── */
// lib/affiliate.js
export async function createReferralAndLead(conn, {
    affiliate,
    referredTenantId,
    referredUserId,
    referredEmail,
    referredName,
    plan = "free",
    subscriptionStatus = "active",
    planExpiresAt = null,
}) {
    // ── 1. Ensure the pipeline exists + get its stages ──
    const { pipeline_id, stages } = await ensureAffiliatePipeline(
        conn,
        affiliate.id
    );

    // ── 2. Pick the starting stage ──
    //     Prefer a stage with status_key 'new'; otherwise the first by position.
    //     This keeps leads visible even if the user renamed/deleted 'new'.
    const startStage =
        stages.find((s) => s.status_key === "new") ||
        stages[0];

    if (!startStage) {
        throw new Error("Affiliate pipeline has no stages");
    }

    // ── 3. Insert the referral ──
    const [refRes] = await conn.execute(
        `INSERT INTO affiliate_referrals
               (affiliate_id, referral_code, referred_tenant_id, referred_user_id,
                referred_email, referred_name, status, current_plan,
                subscription_status, plan_expires_at)
            VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
        [
            affiliate.id, affiliate.referral_code,
            referredTenantId, referredUserId,
            referredEmail, referredName,
            plan, subscriptionStatus, planExpiresAt,
        ]
    );
    const referralId = refRes.insertId;

    // ── 4. Insert the lead into the starting stage ──
    const [firstName, ...rest] = String(referredName || "").trim().split(/\s+/);
    const [leadRes] = await conn.execute(
        `INSERT INTO affiliate_leads
               (affiliate_id, pipeline_id, stage_key, referral_id,
                referred_tenant_id, referred_user_id,
                first_name, last_name, email, plan,
                subscription_status, plan_expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            affiliate.id,
            pipeline_id,
            startStage.status_key,                // ← dynamic, not 'new'
            referralId,
            referredTenantId, referredUserId,
            firstName || null,
            rest.join(" ") || null,
            referredEmail, plan, subscriptionStatus, planExpiresAt,
        ]
    );

    // ── 5. Bump affiliate totals ──
    await conn.execute(
        `UPDATE affiliates
            SET total_referrals = total_referrals + 1,
                total_active_refs = total_active_refs + 1
            WHERE id = ?`,
        [affiliate.id]
    );

    return {
        referralId,
        leadId: leadRes.insertId,
        stage_key: startStage.status_key,
        pipeline_id,
    };
   }

/* ──────────────────────────────────────────────────────────────
   Payability gate — only approved + KYC-verified + active affiliates earn
   ────────────────────────────────────────────────────────────── */
export async function isAffiliatePayable(conn, affiliateId) {
    const [rows] = await conn.execute(
        `SELECT approval_status, kyc_status, status
         FROM affiliates WHERE id = ? LIMIT 1`,
        [affiliateId]
    );
    const a = rows[0];
    if (!a) return { ok: false, reason: "not_found" };
    if (a.status !== "active") return { ok: false, reason: "suspended" };
    if (a.approval_status !== "approved") return { ok: false, reason: "not_approved" };
    if (a.kyc_status !== "verified") return { ok: false, reason: "kyc_not_verified" };
    return { ok: true };
}

/* ──────────────────────────────────────────────────────────────
   Commission accrual
   ────────────────────────────────────────────────────────────── */
export async function accrueCommission(conn, {
    referralId,
    affiliateId,
    billingPeriod,   // 'YYYY-MM'
    eventType,       // signup | renewal | upgrade | reactivation
    plan,
    amount,
    currency = "USD",
}) {
    // Gate on approval + KYC + active status
    const payable = await isAffiliatePayable(conn, affiliateId);
    if (!payable.ok) {
        return { ok: false, skipped: true, reason: payable.reason };
    }

    const [aff] = await conn.execute(
        `SELECT commission_rate FROM affiliates WHERE id = ? LIMIT 1`,
        [affiliateId]
    );
    if (!aff[0]) return { ok: false, skipped: true, reason: "not_found" };

    const rate = Number(aff[0].commission_rate);
    const commission = +(Number(amount) * rate / 100).toFixed(2);

    try {
        await conn.execute(
            `INSERT INTO affiliate_commissions
                (affiliate_id, referral_id, billing_period, event_type,
                 plan, subscription_amount, commission_rate,
                 commission_amount, currency)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                affiliateId, referralId, billingPeriod, eventType,
                plan, amount, rate, commission, currency,
            ]
        );
        await conn.execute(
            `UPDATE affiliates SET total_earned = total_earned + ? WHERE id = ?`,
            [commission, affiliateId]
        );
        await conn.execute(
            `UPDATE affiliate_referrals
             SET last_commission_at = NOW() WHERE id = ?`,
            [referralId]
        );
        return { ok: true, commission };
    } catch (e) {
        if (e.code === "ER_DUP_ENTRY") return { ok: true, skipped: true };
        throw e;
    }
}

/* ──────────────────────────────────────────────────────────────
   Stage progression on billing events
   ────────────────────────────────────────────────────────────── */
export async function advanceReferralOnBilling(conn, {
    referral,
    plan,
    subscriptionStatus,
    planExpiresAt,
    eventType,
}) {
    const prev = referral.status || "active";
    const prevPlan = referral.current_plan;

    let nextStageKey;
    if (eventType === "signup") {
        nextStageKey = plan === "free" ? "new" : "activated";
    } else if (eventType === "upgrade") {
        nextStageKey = "active";
    } else if (eventType === "reactivation") {
        nextStageKey = "reactivated";
    } else {
        nextStageKey = "active";
    }

    await conn.execute(
        `UPDATE affiliate_referrals
         SET current_plan = ?, subscription_status = ?,
             plan_expires_at = ?, status = 'active'
         WHERE id = ?`,
        [plan, subscriptionStatus, planExpiresAt, referral.id]
    );

    await conn.execute(
        `UPDATE affiliate_leads
         SET stage_key = ?, plan = ?, subscription_status = ?,
             plan_expires_at = ?
         WHERE referral_id = ?`,
        [nextStageKey, plan, subscriptionStatus, planExpiresAt, referral.id]
    );

    if (prev === "churned" || prev === "lost") {
        await conn.execute(
            `UPDATE affiliates
             SET total_active_refs = total_active_refs + 1
             WHERE id = ?`,
            [referral.affiliate_id]
        );
    }

    return { nextStageKey, prevPlan, prevStage: prev };
}

export function classifyEvent(referral, newPlan) {
    if (!referral) return null;

    const prevStage = referral.status;
    const prevPlan = referral.current_plan;

    if (prevStage === "churned" || prevStage === "lost") {
        return "reactivation";
    }
    if (!referral.last_commission_at) {
        return newPlan === "free" ? null : "signup";
    }
    if (prevPlan && prevPlan !== newPlan && newPlan !== "free") {
        return "upgrade";
    }
    return newPlan === "free" ? null : "renewal";
}

/* ──────────────────────────────────────────────────────────────
   KYC + approval helpers (from the previous step)
   ────────────────────────────────────────────────────────────── */
export async function logApprovalEvent(conn, {
    affiliateId,
    eventType,
    actorId = null,
    actorRole = null,
    fromStatus = null,
    toStatus = null,
    reason = null,
    metadata = null,
}) {
    await conn.execute(
        `INSERT INTO affiliate_approval_events
            (affiliate_id, event_type, actor_id, actor_role,
             from_status, to_status, reason, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            affiliateId, eventType, actorId, actorRole,
            fromStatus, toStatus, reason,
            metadata ? JSON.stringify(metadata) : null,
        ]
    );
}

export async function submitKyc(conn, { affiliateId, data }) {
    const [existing] = await conn.execute(
        `SELECT id FROM affiliate_kyc WHERE affiliate_id = ? LIMIT 1`,
        [affiliateId]
    );

    if (existing[0]) {
        await conn.execute(
            `UPDATE affiliate_kyc SET
                legal_name = ?, date_of_birth = ?, phone = ?,
                address_line1 = ?, address_line2 = ?, city = ?, state = ?,
                postal_code = ?, country = ?,
                business_type = ?, business_name = ?,
                tax_id_type = ?, tax_id_number = ?,
                bank_account_name = ?, bank_account_number = ?, bank_ifsc = ?, bank_name = ?,
                upi_id = ?,
                status = 'pending', submitted_at = NOW(),
                reviewed_at = NULL, reviewed_by = NULL, rejection_reason = NULL,
                notes = ?
             WHERE affiliate_id = ?`,
            [
                data.legal_name, data.date_of_birth || null, data.phone || null,
                data.address_line1 || null, data.address_line2 || null,
                data.city || null, data.state || null, data.postal_code || null,
                data.country || "IN",
                data.business_type || null, data.business_name || null,
                data.tax_id_type || null, data.tax_id_number || null,
                data.bank_account_name || null, data.bank_account_number || null,
                data.bank_ifsc || null, data.bank_name || null,
                data.upi_id || null,
                data.notes || null,
                affiliateId,
            ]
        );
    } else {
        await conn.execute(
            `INSERT INTO affiliate_kyc
                (affiliate_id, legal_name, date_of_birth, phone,
                 address_line1, address_line2, city, state, postal_code, country,
                 business_type, business_name, tax_id_type, tax_id_number,
                 bank_account_name, bank_account_number, bank_ifsc, bank_name,
                 upi_id, status, submitted_at, notes)
             VALUES (?,?,?,?, ?,?,?,?,?,?, ?,?,?,?, ?,?,?,?, ?, 'pending', NOW(), ?)`,
            [
                affiliateId, data.legal_name, data.date_of_birth || null, data.phone || null,
                data.address_line1 || null, data.address_line2 || null,
                data.city || null, data.state || null, data.postal_code || null,
                data.country || "IN",
                data.business_type || null, data.business_name || null,
                data.tax_id_type || null, data.tax_id_number || null,
                data.bank_account_name || null, data.bank_account_number || null,
                data.bank_ifsc || null, data.bank_name || null,
                data.upi_id || null, data.notes || null,
            ]
        );
    }

    await conn.execute(
        `UPDATE affiliates SET kyc_status = 'pending' WHERE id = ?`,
        [affiliateId]
    );

    await logApprovalEvent(conn, {
        affiliateId,
        eventType: "kyc_submitted",
        toStatus: "pending",
    });
}

export async function approveAffiliate(conn, { affiliateId, actorId, actorRole = "admin", reason = null }) {
    await conn.execute(
        `UPDATE affiliates SET
            approval_status = 'approved',
            kyc_status = 'verified',
            approved_at = NOW(), approved_by = ?,
            rejected_at = NULL, rejected_by = NULL, rejection_reason = NULL
         WHERE id = ?`,
        [actorId, affiliateId]
    );
    await conn.execute(
        `UPDATE affiliate_kyc SET
            status = 'verified', reviewed_at = NOW(), reviewed_by = ?,
            rejection_reason = NULL
         WHERE affiliate_id = ?`,
        [actorId, affiliateId]
    );
    await logApprovalEvent(conn, {
        affiliateId, eventType: "approved",
        actorId, actorRole,
        fromStatus: "pending", toStatus: "approved", reason,
    });
}

export async function rejectAffiliate(conn, { affiliateId, actorId, actorRole = "admin", reason }) {
    if (!reason) throw new Error("Rejection reason is required");
    await conn.execute(
        `UPDATE affiliates SET
            approval_status = 'rejected',
            rejected_at = NOW(), rejected_by = ?, rejection_reason = ?
         WHERE id = ?`,
        [actorId, reason, affiliateId]
    );
    await conn.execute(
        `UPDATE affiliate_kyc SET
            status = 'rejected', reviewed_at = NOW(), reviewed_by = ?,
            rejection_reason = ?
         WHERE affiliate_id = ?`,
        [actorId, reason, affiliateId]
    );
    await logApprovalEvent(conn, {
        affiliateId, eventType: "rejected",
        actorId, actorRole,
        fromStatus: "pending", toStatus: "rejected", reason,
    });
}

export async function suspendAffiliate(conn, { affiliateId, actorId, actorRole = "admin", reason }) {
    if (!reason) throw new Error("Suspension reason is required");
    await conn.execute(
        `UPDATE affiliates SET
            status = 'suspended',
            suspended_at = NOW(), suspended_by = ?, suspension_reason = ?
         WHERE id = ?`,
        [actorId, reason, affiliateId]
    );
    await logApprovalEvent(conn, {
        affiliateId, eventType: "suspended",
        actorId, actorRole,
        fromStatus: "approved", toStatus: "suspended", reason,
    });
}

/* ──────────────────────────────────────────────────────────────
   Guardrail helper
   ────────────────────────────────────────────────────────────── */
export function assertAffiliateCannotCreateLeads() {
    const err = new Error(
        "Affiliates cannot create leads manually. Leads are auto-created from referrals."
    );
    err.code = "AFFILIATE_NO_MANUAL_LEADS";
    err.status = 403;
    throw err;
}