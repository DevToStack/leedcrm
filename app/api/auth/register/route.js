
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

import db from "@/lib/db";
import { createToken, setAuthCookie } from "@/lib/auth";

const DEFAULT_STAGES = [
    { name: "New", position: 1, color: "#6366f1" },
    { name: "Contacted", position: 2, color: "#0ea5e9" },
    { name: "Qualified", position: 3, color: "#8b5cf6" },
    { name: "Proposal", position: 4, color: "#f59e0b" },
    { name: "Won", position: 5, color: "#10b981" },
    { name: "Lost", position: 6, color: "#ef4444" },
];

function generateSlug(name) {
    const base = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 80);

    return `${base || "business"}-${randomBytes(4).toString("hex")}`;
}

export async function POST(request) {
    let connection;
    let transactionStarted = false;
    let committed = false;

    try {
        // 1. Read request body
        let body;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const {
            name,
            email,
            password,
            businessName,
            industry,
        } = body;

        // 2. Validate input
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof businessName !== "string"
        ) {
            return NextResponse.json(
                { success: false, message: "All required fields must be provided." },
                { status: 400 }
            );
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanBusinessName = businessName.trim();
        const cleanIndustry =
            typeof industry === "string" ? industry.trim() : null;

        if (!cleanName || !cleanBusinessName || !cleanEmail || !password) {
            return NextResponse.json(
                { success: false, message: "Please fill in all required fields." },
                { status: 400 }
            );
        }

        if (cleanName.length > 255 || cleanBusinessName.length > 255) {
            return NextResponse.json(
                { success: false, message: "Name is too long." },
                { status: 400 }
            );
        }

        if (cleanEmail.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return NextResponse.json(
                { success: false, message: "Please enter a valid email address." },
                { status: 400 }
            );
        }

        if (password.length < 8) {
            return NextResponse.json(
                { success: false, message: "Password must be at least 8 characters." },
                { status: 400 }
            );
        }

        if (password.length > 72) {
            return NextResponse.json(
                { success: false, message: "Password is too long." },
                { status: 400 }
            );
        }

        // 3. Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // 4. Start database transaction
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // 5. Check whether email already exists
        const [existingUsers] = await connection.execute(
            "SELECT id FROM users WHERE email = ? LIMIT 1",
            [cleanEmail]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return NextResponse.json(
                { success: false, message: "An account with this email already exists." },
                { status: 409 }
            );
        }

        // 6. Create tenant
        const slug = generateSlug(cleanBusinessName);

        const [tenantResult] = await connection.execute(
            `INSERT INTO tenants (name, slug, industry, plan)
             VALUES (?, ?, ?, 'free')`,
            [
                cleanBusinessName,
                slug,
                cleanIndustry || null,
            ]
        );

        const tenantId = String(tenantResult.insertId);

        // 7. Create owner user
        const [userResult] = await connection.execute(
            `INSERT INTO users
                (tenant_id, name, email, password_hash, role, is_active)
             VALUES (?, ?, ?, ?, 'owner', TRUE)`,
            [
                tenantId,
                cleanName,
                cleanEmail,
                passwordHash,
            ]
        );

        const userId = String(userResult.insertId);

        // 8. Create default pipeline stages
        const stageValues = DEFAULT_STAGES
            .map(() => "(?, ?, ?, ?)")
            .join(", ");

        const stageParams = DEFAULT_STAGES.flatMap((stage) => [
            tenantId,
            stage.name,
            stage.position,
            stage.color,
        ]);

        await connection.execute(
            `INSERT INTO pipeline_stages
                (tenant_id, name, position, color)
             VALUES ${stageValues}`,
            stageParams
        );

        // 9. Generate authentication token
        const token = await createToken(userId);

        // 10. Commit transaction
        await connection.commit();
        committed = true;
        transactionStarted = false;

        // 11. Set HTTP-only cookie
        await setAuthCookie(token);

        // 12. Return response
        return NextResponse.json(
            {
                success: true,
                message: "Account created successfully.",
                user: {
                    id: userId,
                    tenantId,
                    name: cleanName,
                    email: cleanEmail,
                    role: "owner",
                },
                tenant: {
                    id: tenantId,
                    name: cleanBusinessName,
                    slug,
                    plan: "free",
                },
            },
            { status: 201 }
        );

    } catch (error) {
        if (connection && transactionStarted && !committed) {
            await connection.rollback();
        }

        console.error("Registration error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return NextResponse.json(
                { success: false, message: "This email is already registered." },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { success: false, message: "Something went wrong. Please try again." },
            { status: 500 }
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
}
