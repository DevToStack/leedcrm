// app/api/auth/logout/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
    try {
        const cookieStore = await cookies();

        cookieStore.set("crm_token", "", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            expires: new Date(0),
            // match the original cookie's attributes as closely as possible;
            // some browsers require path/domain to match to actually remove it
        });

        return NextResponse.json(
            { success: true, message: "Logged out successfully." },
            { status: 200 }
        );
    } catch (error) {
        console.error("Logout error:", error);
        // Don't leak error string into the response
        return NextResponse.json(
            { success: false, message: "Unable to logout. Please try again." },
            { status: 500 }
        );
    }
}