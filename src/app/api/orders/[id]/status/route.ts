import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { checkStaffPermission, logAudit } from "@/lib/server/permissions";
import { cancelShipprimeForOrder, getShipprimeCredentials } from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";

const VALID_STATUSES = new Set([
  "PLACED",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canManageOrders");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const { status } = (await req.json()) as { status?: string };
  const cleanStatus = String(status ?? "").trim().toUpperCase();
  if (!VALID_STATUSES.has(cleanStatus)) {
    return NextResponse.json({ message: "Invalid order status" }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const { error } = await sb.rpc("update_order_status_tx", {
    p_order_id: id,
    p_next_status: cleanStatus,
    p_user_id: auth.sub,
    p_mark_refunded: false,
  });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  let shipprimeNote: string | null = null;
  if (cleanStatus === "CANCELLED" && getShipprimeCredentials().configured) {
    try {
      const res = await cancelShipprimeForOrder(id);
      shipprimeNote = res.note;
    } catch (spErr) {
      shipprimeNote =
        spErr instanceof Error ? spErr.message : "ShipPrime cancel check failed";
    }
  }

  await logAudit(auth.sub, "UPDATE_ORDER_STATUS", "Order", id, {
    status: cleanStatus,
    shipprimeNote,
  });
  return NextResponse.json({ ok: true, shipprimeNote });
}

