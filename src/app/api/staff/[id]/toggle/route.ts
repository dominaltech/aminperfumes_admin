import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { logAudit } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin only" }, { status: 403 });
  }
  const { id } = await context.params;
  if (id === auth.sub) {
    return NextResponse.json(
      { message: "Cannot disable your own active Admin account" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("User")
    .select("id, isActive")
    .eq("id", id)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ message: "User not found" }, { status: 404 });
  }

  const { data: updated, error } = await sb
    .from("User")
    .update({ isActive: !existing.isActive, updatedAt: new Date().toISOString() })
    .eq("id", id)
    .select("id, isActive")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await logAudit(auth.sub, "TOGGLE_STAFF", "User", id, {
    isActive: updated.isActive,
  });
  return NextResponse.json(updated);
}

