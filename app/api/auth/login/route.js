
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import db from "@/lib/db";
import { createToken, setAuthCookie } from "@/lib/auth";

export async function POST(request) {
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

        const { email, password } = body;

        // 2. Validate input
        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return NextResponse.json(
                { success: false, message: "Email and password are required." },
                { status: 400 }
            );
        }

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !password) {
            return NextResponse.json(
                { success: false, message: "Please enter email and password." },
                { status: 400 }
            );
        }

        if (
            cleanEmail.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            return NextResponse.json(
                { success: false, message: "Please enter a valid email address." },
                { status: 400 }
            );
        }

        if (password.length > 72) {
            return NextResponse.json(
                { success: false, message: "Invalid email or password." },
                { status: 401 }
            );
        }

        // 3. Find user and tenant
        const [users] = await db.execute(
            `SELECT
                u.id,
                u.tenant_id,
                u.name,
                u.email,
                u.password_hash,
                u.role,
                u.is_active,
                t.name AS business_name,
                t.slug AS business_slug,
                t.plan AS business_plan
             FROM users u
             INNER JOIN tenants t ON t.id = u.tenant_id
             WHERE u.email = ?
             LIMIT 1`,
            [cleanEmail]
        );

        // 4. Check whether user exists
        if (users.length === 0) {
            return NextResponse.json(
                { success: false, message: "Invalid email or password." },
                { status: 401 }
            );
        }

        const user = users[0];

        // 5. Check account status
        if (!user.is_active) {
            return NextResponse.json(
                { success: false, message: "Your account has been deactivated. Please contact support." },
                { status: 403 }
            );
        }

        // 6. Compare password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordValid) {
            return NextResponse.json(
                { success: false, message: "Invalid email or password." },
                { status: 401 }
            );
        }

        // 7. Generate authentication token
        const userId = String(user.id);
        const token = await createToken(userId);

        // 8. Set HTTP-only authentication cookie
        await setAuthCookie(token);

        // 9. Return response
        return NextResponse.json(
            {
                success: true,
                message: "Login successful.",
                user: {
                    id: userId,
                    tenantId: String(user.tenant_id),
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
                tenant: {
                    id: String(user.tenant_id),
                    name: user.business_name,
                    slug: user.business_slug,
                    plan: user.business_plan,
                },
            },
            { status: 200 }
        );

    } catch (error) {
        console.error("Login error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Something went wrong. Please try again.",
            },
            { status: 500 }
        );
    }
}
