import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission, logAudit } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageProducts"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("Product")
    .select("id, isActive")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ message: "Product not found" }, { status: 404 });
  }

  const { data: updated, error } = await sb
    .from("Product")
    .update({ isActive: !existing.isActive, updatedAt: new Date().toISOString() })
    .eq("id", id)
    .select("id, isActive")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  await logAudit(auth.sub, "TOGGLE_PRODUCT", "Product", id, {
    isActive: updated.isActive,
  });
  return NextResponse.json(updated);
}

