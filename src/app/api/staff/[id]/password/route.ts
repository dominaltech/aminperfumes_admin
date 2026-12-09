import bcrypt from "bcryptjs";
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
  const { password } = (await req.json()) as { password?: string };
  if (!password || password.length < 6) {
    return NextResponse.json(
      { message: "Password must be at least 6 characters" },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const sb = getSupabaseAdmin();
  const { error } = await sb
    .from("User")
    .update({
      passwordHash,
      failedAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  await logAudit(auth.sub, "RESET_STAFF_PASSWORD", "User", id);
  return NextResponse.json({ ok: true });
}

