import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const VALID_ROLES = ["owner", "admin", "agent"];

export async function PATCH(request, { params }) {
    const actor = await getCurrentUser();
    if (!actor) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    // Load target
    const [rows] = await db.execute(
        "SELECT id, tenant_id, role, is_active FROM users WHERE id = ? AND tenant_id = ? LIMIT 1",
        [targetId, actor.tenant_id]
    );
    const target = rows[0];
    if (!target) {
        return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const updates = [];
    const values = [];

    // ── Role change ──
    if (body.role !== undefined) {
        if (!VALID_ROLES.includes(body.role)) {
            return NextResponse.json({ success: false, message: "Invalid role" }, { status: 400 });
        }
        // Permission check
        if (actor.role === "agent") {
            return NextResponse.json({ success: false, message: "Not allowed" }, { status: 403 });
        }
        if (actor.role === "admin" && target.role !== "agent") {
            return NextResponse.json({ success: false, message: "Admins can only manage agents" }, { status: 403 });
        }
        if (actor.id === targetId && body.role !== "owner") {
            // owner can't demote themselves if they're the last owner
            const [owners] = await db.execute(
                "SELECT COUNT(*) AS c FROM users WHERE tenant_id = ? AND role = 'owner' AND is_active = TRUE",
                [actor.tenant_id]
            );
            if (Number(owners[0].c) <= 1) {
                return NextResponse.json(
                    { success: false, message: "Cannot demote the last owner." },
                    { status: 400 }
                );
            }
        }
        updates.push("role = ?");
        values.push(body.role);
    }

    // ── Active toggle ──
    if (body.is_active !== undefined) {
        if (typeof body.is_active !== "boolean") {
            return NextResponse.json({ success: false, message: "is_active must be boolean" }, { status: 400 });
        }
        if (actor.id === targetId && body.is_active === false) {
            return NextResponse.json(
                { success: false, message: "Cannot deactivate yourself." },
                { status: 400 }
            );
        }
        if (actor.role === "agent") {
            return NextResponse.json({ success: false, message: "Not allowed" }, { status: 403 });
        }
        updates.push("is_active = ?");
        values.push(body.is_active);
    }

    if (updates.length === 0) {
        return NextResponse.json({ success: false, message: "No fields to update" }, { status: 400 });
    }

    values.push(targetId, actor.tenant_id);
    await db.execute(
        `UPDATE users SET ${updates.join(", ")} WHERE id = ? AND tenant_id = ?`,
        values
    );

    return NextResponse.json({ success: true });
}

export async function DELETE(request, { params }) {
    const actor = await getCurrentUser();
    if (!actor) return NextResponse.json({ success: false }, { status: 401 });

    if (actor.role !== "owner") {
        return NextResponse.json(
            { success: false, message: "Only owners can delete members." },
            { status: 403 }
        );
    }

    const { id } = await params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
        return NextResponse.json({ success: false, message: "Invalid id" }, { status: 400 });
    }

    if (targetId === actor.id) {
        return NextResponse.json(
            { success: false, message: "Cannot delete yourself." },
            { status: 400 }
        );
    }

    // Prevent deleting the last owner
    const [rows] = await db.execute(
        "SELECT role FROM users WHERE id = ? AND tenant_id = ? LIMIT 1",
        [targetId, actor.tenant_id]
    );
    if (rows[0]?.role === "owner") {
        const [owners] = await db.execute(
            "SELECT COUNT(*) AS c FROM users WHERE tenant_id = ? AND role = 'owner' AND is_active = TRUE",
            [actor.tenant_id]
        );
        if (Number(owners[0].c) <= 1) {
            return NextResponse.json(
                { success: false, message: "Cannot delete the last owner." },
                { status: 400 }
            );
        }
    }

    await db.execute(
        "DELETE FROM users WHERE id = ? AND tenant_id = ?",
        [targetId, actor.tenant_id]
    );

    return NextResponse.json({ success: true });
}