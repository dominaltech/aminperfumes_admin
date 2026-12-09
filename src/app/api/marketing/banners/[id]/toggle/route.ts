import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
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
    "canManageMarketing"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("Banner")
    .select("id, isActive")
    .eq("id", id)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ message: "Banner not found" }, { status: 404 });
  }

  const { data, error } = await sb
    .from("Banner")
    .update({ isActive: !existing.isActive })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  return NextResponse.json(data);
}

