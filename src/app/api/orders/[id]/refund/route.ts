import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/permissions";
import { cancelShipprimeForOrder, getShipprimeCredentials } from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin only" }, { status: 403 });
  }
  const { id } = await context.params;
  const sb = getSupabaseAdmin();

  const { data: order } = await sb
    .from("Order")
    .select("id, razorpayPaymentId, totalPaise, paymentStatus")
    .eq("id", id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  if (
    order.razorpayPaymentId &&
    keyId &&
    keySecret &&
    !keyId.includes("xxxx") &&
    order.paymentStatus === "PAID"
  ) {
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
  }

  const { error } = await sb.rpc("update_order_status_tx", {
    p_order_id: id,
    p_next_status: "CANCELLED",
    p_user_id: auth.sub,
    p_mark_refunded: true,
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

  await logAudit(auth.sub, "REFUND_ORDER", "Order", id, { shipprimeNote });
  return NextResponse.json({ ok: true, shipprimeNote });
}

