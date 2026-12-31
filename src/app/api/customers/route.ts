import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { checkStaffPermission, paiseToRupees } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed, permissions } = await checkStaffPermission(
    auth.role,
    "canViewCustomers"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const showSpend =
    auth.role === "ADMIN" ||
    (permissions.canViewTotalSales && permissions.canViewPrices);

  const sb = getSupabaseAdmin();
  const { data: customers, error } = await sb
    .from("Customer")
    .select(
      "*, addresses:Address(*), orders:Order!Order_customerId_fkey(totalPaise, orderStatus, createdAt), bills:Bill(totalPaise, isCancelled, createdAt)"
    )
    .order("createdAt", { ascending: false });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (customers ?? []).map((c) => {
      const orders = (c.orders ?? []) as Array<{
        totalPaise: number;
        orderStatus: string;
        createdAt: string;
      }>;
      const bills = (c.bills ?? []) as Array<{
        totalPaise: number;
        isCancelled: boolean;
        createdAt: string;
      }>;
      const onlineSpend = orders
        .filter((o) => o.orderStatus !== "CANCELLED")
        .reduce((s, o) => s + Number(o.totalPaise ?? 0), 0);
      const offlineSpend = bills
        .filter((b) => !b.isCancelled)
        .reduce((s, b) => s + Number(b.totalPaise ?? 0), 0);

      const lastVisit =
        [
          c.createdAt,
          ...orders.map((o) => o.createdAt),
          ...bills.map((b) => b.createdAt),
        ]
          .sort()
          .reverse()[0] ?? c.createdAt;

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        dobSet: Boolean(c.dobHash),
        joinedAt: c.createdAt,
        addresses: c.addresses ?? [],
        onlineOrdersCount: orders.length,
        offlineBillsCount: bills.length,
        totalSpend: showSpend ? paiseToRupees(onlineSpend + offlineSpend) : null,
        lastVisit,
      };
    })
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canViewCustomers");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as {
    name?: string;
    phone?: string;
    addressLine1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };

  const cleanName = String(body.name ?? "").trim();
  const cleanPhone = String(body.phone ?? "").replace(/\D/g, "").slice(-10);

  if (!cleanName || !/^[6-9]\d{9}$/.test(cleanPhone)) {
    return NextResponse.json(
      { message: "Valid customer name and 10-digit mobile number are required" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("Customer")
    .select("id")
    .eq("phone", cleanPhone)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { message: "A customer with this phone number already exists" },
      { status: 409 }
    );
  }

  const { data: created, error } = await sb
    .from("Customer")
    .insert({
      name: cleanName,
      phone: cleanPhone,
    })
    .select("*")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { message: error?.message || "Failed to create customer" },
      { status: 400 }
    );
  }

  if (body.addressLine1?.trim() && body.city?.trim() && body.pincode?.trim()) {
    await sb.from("Address").insert({
      customerId: created.id,
      label: "Primary",
      recipientName: cleanName,
      phone: cleanPhone,
      line1: body.addressLine1.trim(),
      city: body.city.trim(),
      state: body.state?.trim() || "Maharashtra",
      pincode: body.pincode.replace(/\D/g, "").slice(0, 6),
      isDefault: true,
    });
  }

  return NextResponse.json(created, { status: 201 });
}

