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
  const { allowed } = await checkStaffPermission(auth.role, "canViewCustomers");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as { name?: string; phone?: string };
  const cleanName = String(body.name ?? "").trim();
  const cleanPhone = String(body.phone ?? "").replace(/\D/g, "").slice(-10);

  if (!cleanName || !/^[6-9]\d{9}$/.test(cleanPhone)) {
    return NextResponse.json(
      { message: "Valid customer name and 10-digit mobile number are required" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Customer")
    .update({
      name: cleanName,
      phone: cleanPhone,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await logAudit(auth.sub, "UPDATE_CUSTOMER", "Customer", id, {
    name: cleanName,
    phone: cleanPhone,
  });

  return NextResponse.json(data);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (auth.role !== "ADMIN") {
    return NextResponse.json(
      { message: "Only Admin accounts can delete customers" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { error } = await sb.from("Customer").delete().eq("id", id);

  if (error) {
    return NextResponse.json(
      {
        message:
          "Cannot delete customer with existing order/bill history.",
      },
      { status: 400 }
    );
  }

  await logAudit(auth.sub, "DELETE_CUSTOMER", "Customer", id);
  return NextResponse.json({ ok: true });
}

