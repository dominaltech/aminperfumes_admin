import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { checkStaffPermission, logAudit } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canManageStock");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as {
    variantId: string;
    delta: number;
    reason?: string;
    refId?: string;
    note?: string;
  };

  const cleanVariantId = String(body.variantId ?? "").trim();
  const numericDelta = Math.trunc(Number(body.delta));
  if (!cleanVariantId || !Number.isFinite(Number(body.delta)) || numericDelta === 0) {
    return NextResponse.json(
      { message: "Valid variantId and non-zero stock delta required" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data, error } = await sb.rpc("adjust_stock_tx", {
    p_variant_id: cleanVariantId,
    p_delta: numericDelta,
    p_reason: body.reason || "MANUAL_ADJUST",
    p_ref_id: (body.refId || `ADJ-${Date.now().toString().slice(-5)}`).trim(),
    p_user_id: auth.sub,
    p_note: body.note?.trim() || null,
  });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await logAudit(auth.sub, "ADJUST_STOCK", "Variant", body.variantId, {
    delta: body.delta,
  });

  return NextResponse.json({ ok: true, result: data });
}

