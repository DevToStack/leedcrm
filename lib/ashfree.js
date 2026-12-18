const BASE =
    process.env.ASHFREE_ENV === "production"
        ? "https://api.ashfreepayments.com"
        : "https://sandbox.ashfreepayments.com";

const headers = () => ({
    "Content-Type": "application/json",
    "x-client-id": process.env.ASHFREE_APP_ID,
    "x-client-secret": process.env.ASHFREE_SECRET_KEY,
    "x-api-version": "2023-08-01",
});

export async function createOrder({ orderId, amount, customer, note }) {
    const res = await fetch(`${BASE}/pg/orders`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
            order_id: orderId,
            order_amount: amount,
            order_currency: "INR",
            customer_details: {
                customer_id: customer.id,
                customer_name: customer.name,
                customer_email: customer.email,
                customer_phone: customer.phone || "9999999999",
            },
            order_note: note,
        }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Ashfree order failed");
    return data; // { payment_session_id, order_id, ... }
}

export async function getOrder(orderId) {
    const res = await fetch(`${BASE}/pg/orders/${orderId}`, {
        method: "GET",
        headers: headers(),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || "Ashfree fetch failed");
    return data; // { order_status: "PAID" | "ACTIVE" | ... }
}