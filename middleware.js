import { NextResponse } from "next/server";

export function middleware(request) {
    const token = request.cookies.get("crm_token")?.value;
    if (!token && request.nextUrl.pathname.startsWith("/dashboard")) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ["/dashboard/:path*"],
};