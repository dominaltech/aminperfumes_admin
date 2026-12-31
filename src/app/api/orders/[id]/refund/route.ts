import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/permissions";
import { cancelShipprimeForOrder, getShipprimeCredentials } from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveStaff(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin only" }, { status: 403 });
  }
  const { id } = await context.params;
  const sb = getSupabaseAdmin();

  const { data: order } = await sb
    .from("Order")
    .select("id, orderNo, razorpayOrderId, razorpayPaymentId, totalPaise, paymentStatus")
    .eq("id", id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }
  if (order.paymentStatus === "REFUNDED") {
    return NextResponse.json(
      { message: "This order has already been refunded." },
      { status: 400 }
    );
  }

  let gatewayNote: string | null = null;
  const cfOrderId = String(order.razorpayOrderId ?? "");
  const cfAppId = (process.env.CASHFREE_APP_ID || "").trim();
  const cfSecret = (process.env.CASHFREE_SECRET_KEY || "").trim();

  if (order.paymentStatus === "PAID" && cfOrderId.startsWith("AMNCF_")) {
    if (cfAppId && cfSecret) {
      const refundAmount = Number((Number(order.totalPaise ?? 0) / 100).toFixed(2));
      const cfRes = await fetch(
        `https://api.cashfree.com/pg/orders/${encodeURIComponent(cfOrderId)}/refunds`,
        {
          method: "POST",
          headers: {
            "x-api-version": "2023-08-01",
            "x-client-id": cfAppId,
            "x-client-secret": cfSecret,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            refund_amount: refundAmount,
            refund_id: `REF_${cfOrderId}_${Date.now()}`,
            refund_note: `Admin refund for ${order.orderNo}`,
          }),
        }
      );
      if (!cfRes.ok) {
        const errBody = (await cfRes.json().catch(() => ({}))) as { message?: string };
        return NextResponse.json(
          { message: errBody?.message || "Cashfree refund API call failed" },
          { status: 502 }
        );
      }
      gatewayNote = "Cashfree refund initiated.";
    } else {
      gatewayNote =
        "Cancelled & stock restored in database. Process the ₹ refund inside Cashfree Dashboard (or add CASHFREE_APP_ID & CASHFREE_SECRET_KEY to Admin Worker env).";
    }
  } else if (
    order.paymentStatus === "PAID" &&
    String(order.razorpayPaymentId ?? "").startsWith("pay_")
  ) {
    const keyId = process.env.RAZORPAY_KEY_ID || "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
    if (keyId && keySecret && !keyId.includes("xxxx")) {
      const authHdr = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/payments/${order.razorpayPaymentId}/refund`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHdr}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ amount: order.totalPaise }),
        }
      );
      if (!rzpRes.ok) {
        const errBody = await rzpRes.json().catch(() => ({}));
        return NextResponse.json(
          {
            message:
              errBody?.error?.description ||
              "Razorpay refund API call failed",
          },
          { status: 502 }
        );
      }
      gatewayNote = "Razorpay refund initiated.";
    }
  }

  const { error } = await sb.rpc("update_order_status_tx", {
    p_order_id: id,
    p_next_status: "CANCELLED",
    p_user_id: auth.sub,
    p_mark_refunded: order.paymentStatus === "PAID",
  });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  let shipprimeNote: string | null = null;
  if (getShipprimeCredentials().configured) {
    try {
      const res = await cancelShipprimeForOrder(id);
      shipprimeNote = res.note;
    } catch (spErr) {
      shipprimeNote =
        spErr instanceof Error ? spErr.message : "ShipPrime cancel note";
    }
  }

  await logAudit(auth.sub, "REFUND_ORDER", "Order", id, {
    shipprimeNote,
    gatewayNote,
  });
  return NextResponse.json({ ok: true, shipprimeNote, gatewayNote });
}
