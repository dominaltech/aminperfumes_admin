import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { logAudit, paiseToRupees } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin only" }, { status: 403 });
  }

  const sb = getSupabaseAdmin();
  const { data: users, error } = await sb
    .from("User")
    .select("*, bills:Bill(totalPaise, isCancelled, createdAt)")
    .order("createdAt", { ascending: true });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (users ?? []).map((u) => {
      const bills = (u.bills ?? []) as Array<{
        totalPaise: number;
        isCancelled: boolean;
        createdAt: string;
      }>;
      const activeBills = bills.filter((b) => !b.isCancelled);
      const rev = activeBills.reduce((s, b) => s + Number(b.totalPaise ?? 0), 0);
      const lastDate = bills
        .map((b) => b.createdAt)
        .sort()
        .reverse()[0];
      return {
        id: u.id,
        name: u.name,
        username: u.username,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        billsCount: activeBills.length,
        revenueHandled: paiseToRupees(rev),
        lastActive: lastDate ?? u.updatedAt,
      };
    })
  );
}

export async function POST(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ message: "Admin only" }, { status: 403 });
  }

  const body = (await req.json()) as {
    name?: string;
    username?: string;
    phone?: string;
    password?: string;
    role?: string;
  };
  const cleanPhone = body.phone?.replace(/\D/g, "").slice(-10) ?? "";
  const derivedUsername =
    body.username?.trim().toLowerCase() || (cleanPhone ? `mgr.${cleanPhone}` : "");

  if (
    !body.name?.trim() ||
    !derivedUsername ||
    !cleanPhone ||
    !body.password ||
    body.password.length < 6
  ) {
    return NextResponse.json(
      { message: "Name, 10-digit mobile number, and password (6+ chars) required" },
      { status: 400 }
    );
  }

  const targetRole =
    body.role === "ADMIN" || body.role === "HELPER" ? body.role : "MANAGER";
  const passwordHash = await bcrypt.hash(body.password, 12);

  const sb = getSupabaseAdmin();
  const { data: created, error } = await sb
    .from("User")
    .insert({
      name: body.name.trim(),
      username: derivedUsername,
      phone: cleanPhone,
      passwordHash,
      role: targetRole,
      isActive: true,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { message: error?.message ?? "Failed to create staff user" },
      { status: 400 }
    );
  }

  await logAudit(auth.sub, "CREATE_STAFF", "User", created.id, {
    username: created.username,
    role: created.role,
  });

  return NextResponse.json({
    id: created.id,
    name: created.name,
    username: created.username,
    phone: created.phone,
    role: created.role,
    isActive: created.isActive,
    billsCount: 0,
    revenueHandled: 0,
    lastActive: created.createdAt,
  });
}

