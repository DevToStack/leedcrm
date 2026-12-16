
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST() {
    try {
        const cookieStore = await cookies();

        // Clear authentication cookie
        cookieStore.set("crm_token", "", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            expires: new Date(0),
        });

        return NextResponse.json(
            {
                success: true,
                message: "Logged out successfully.",
            },
            { status: 200 }
        );

    } catch (error) {
        console.error("Logout error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Unable to logout. Please try again."+error+"2"
            },
            { status: 500 }
        );
    }
}
