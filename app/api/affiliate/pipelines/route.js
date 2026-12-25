export async function POST() {
    return NextResponse.json(
        { success: false, message: "Affiliates are limited to 1 pipeline." },
        { status: 403 }
    );
}