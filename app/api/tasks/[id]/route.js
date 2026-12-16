import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const VALID_STATUSES = ["pending", "completed", "overdue"];

export async function PATCH(request, { params }) {
    const user = await getCurrentUser();
    if (!user) {
        return NextResponse.json({ success: false }, { status: 401 });
    }

    // ✅ params is a Promise in Next 15+ → await it, then read .id
    const { id } = await params;

    const taskId = Number(id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
        return NextResponse.json(
            { success: false, message: "Invalid task id" },
            { status: 400 }
        );
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, message: "Invalid request body" },
            { status: 400 }
        );
    }

    const { status } = body ?? {};
    if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
            { success: false, message: "Invalid status" },
            { status: 400 }
        );
    }

    await db.execute(
        "UPDATE tasks SET status = ? WHERE id = ? AND tenant_id = ?",
        [status, taskId, user.tenant_id]
    );

    return NextResponse.json({ success: true });
}