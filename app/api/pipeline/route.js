
import { NextResponse } from "next/server";

import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET: Fetch all pipeline stages
export async function GET() {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const [stages] = await db.execute(
            `SELECT
                ps.id,
                ps.name,
                ps.position,
                ps.color,
                COUNT(l.id) AS leads_count,
                COALESCE(SUM(l.value), 0) AS total_value
             FROM pipeline_stages ps
             LEFT JOIN leads l
                ON l.tenant_id = ps.tenant_id
                AND l.status = CASE
                    WHEN ps.position = 1 THEN 'new'
                    ELSE ps.name
                END
             WHERE ps.tenant_id = ?
             GROUP BY ps.id, ps.name, ps.position, ps.color
             ORDER BY ps.position ASC`,
            [user.tenant_id]
        );

        return NextResponse.json({
            success: true,
            stages,
        });

    } catch (error) {
        console.error("Pipeline GET error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to fetch pipeline." },
            { status: 500 }
        );
    }
}

// POST: Create a pipeline stage
export async function POST(request) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const { name, color } = body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100
        ) {
            return NextResponse.json(
                { success: false, message: "Valid stage name is required (max 100 characters)." },
                { status: 400 }
            );
        }

        const cleanName = name.trim();

        const [existing] = await db.execute(
            `SELECT id FROM pipeline_stages
             WHERE tenant_id = ? AND LOWER(name) = LOWER(?)
             LIMIT 1`,
            [user.tenant_id, cleanName]
        );

        if (existing.length > 0) {
            return NextResponse.json(
                { success: false, message: "A stage with this name already exists." },
                { status: 409 }
            );
        }

        const [positionRows] = await db.execute(
            `SELECT COALESCE(MAX(position), 0) + 1 AS next_position
             FROM pipeline_stages
             WHERE tenant_id = ?`,
            [user.tenant_id]
        );

        const position = positionRows[0].next_position;

        const cleanColor =
            typeof color === "string" &&
                /^#[0-9A-Fa-f]{6}$/.test(color)
                ? color
                : "#6366f1";

        const [result] = await db.execute(
            `INSERT INTO pipeline_stages
                (tenant_id, name, position, color)
             VALUES (?, ?, ?, ?)`,
            [user.tenant_id, cleanName, position, cleanColor]
        );

        return NextResponse.json(
            {
                success: true,
                message: "Pipeline stage created successfully.",
                stage: {
                    id: String(result.insertId),
                    name: cleanName,
                    position,
                    color: cleanColor,
                },
            },
            { status: 201 }
        );

    } catch (error) {
        console.error("Pipeline POST error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to create pipeline stage." },
            { status: 500 }
        );
    }
}

// PUT: Update a pipeline stage
export async function PUT(request) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const { id, name, color, position } = body;

        if (!id || !/^\d+$/.test(String(id))) {
            return NextResponse.json(
                { success: false, message: "Valid stage ID is required." },
                { status: 400 }
            );
        }

        const [existing] = await db.execute(
            `SELECT id, name, position, color
             FROM pipeline_stages
             WHERE id = ? AND tenant_id = ?
             LIMIT 1`,
            [id, user.tenant_id]
        );

        if (existing.length === 0) {
            return NextResponse.json(
                { success: false, message: "Pipeline stage not found." },
                { status: 404 }
            );
        }

        const stage = existing[0];

        const updatedName =
            name === undefined ? stage.name : name.trim();

        if (
            typeof updatedName !== "string" ||
            !updatedName ||
            updatedName.length > 100
        ) {
            return NextResponse.json(
                { success: false, message: "Invalid stage name." },
                { status: 400 }
            );
        }

        if (
            color !== undefined &&
            (typeof color !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(color))
        ) {
            return NextResponse.json(
                { success: false, message: "Invalid color. Use a hex color." },
                { status: 400 }
            );
        }

        if (
            position !== undefined &&
            (!Number.isInteger(position) || position < 1)
        ) {
            return NextResponse.json(
                { success: false, message: "Position must be a positive integer." },
                { status: 400 }
            );
        }

        const [duplicates] = await db.execute(
            `SELECT id FROM pipeline_stages
             WHERE tenant_id = ?
             AND LOWER(name) = LOWER(?)
             AND id != ?
             LIMIT 1`,
            [user.tenant_id, updatedName, id]
        );

        if (duplicates.length > 0) {
            return NextResponse.json(
                { success: false, message: "A stage with this name already exists." },
                { status: 409 }
            );
        }

        await db.execute(
            `UPDATE pipeline_stages
             SET name = ?, color = ?, position = ?
             WHERE id = ? AND tenant_id = ?`,
            [
                updatedName,
                color ?? stage.color,
                position ?? stage.position,
                id,
                user.tenant_id,
            ]
        );

        return NextResponse.json({
            success: true,
            message: "Pipeline stage updated successfully.",
        });

    } catch (error) {
        console.error("Pipeline PUT error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to update pipeline stage." },
            { status: 500 }
        );
    }
}

// DELETE: Delete a pipeline stage
export async function DELETE(request) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const id = searchParams.get("id");

        if (!id || !/^\d+$/.test(id)) {
            return NextResponse.json(
                { success: false, message: "Valid stage ID is required." },
                { status: 400 }
            );
        }

        const [stages] = await db.execute(
            `SELECT id FROM pipeline_stages
             WHERE id = ? AND tenant_id = ?
             LIMIT 1`,
            [id, user.tenant_id]
        );

        if (stages.length === 0) {
            return NextResponse.json(
                { success: false, message: "Pipeline stage not found." },
                { status: 404 }
            );
        }

        await db.execute(
            `DELETE FROM pipeline_stages
             WHERE id = ? AND tenant_id = ?`,
            [id, user.tenant_id]
        );

        return NextResponse.json({
            success: true,
            message: "Pipeline stage deleted successfully.",
        });

    } catch (error) {
        console.error("Pipeline DELETE error:", error);

        return NextResponse.json(
            { success: false, message: "Failed to delete pipeline stage." },
            { status: 500 }
        );
    }
}
