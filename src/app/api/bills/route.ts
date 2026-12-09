import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission, paiseToRupees } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed, permissions } = await checkStaffPermission(
    auth.role,
    "canViewBills"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const showPrices = auth.role === "ADMIN" || permissions.canViewPrices;
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Bill")
    .select("*, createdBy:User(name), items:BillItem(*)")
    .order("createdAt", { ascending: false })
    .limit(250);

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (data ?? []).map((b) => {
      const creator = b.createdBy as { name?: string } | null;
      const items = (b.items ?? []) as Array<Record<string, unknown>>;
      return {
        id: b.id,
        billNo: b.billNo,
        idempotencyKey: b.idempotencyKey,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        items: items.map((it) => ({
          productId: "",
          variantId: it.variantId,
          productName: it.productName,
          brand: "AMIN",
          image: "/images/prod-oud-elixir.jpg",
          mlSize: it.mlSize,
          sku: it.sku,
          qty: it.qty,
          unitPrice: showPrices
            ? paiseToRupees(Number(it.unitPricePaise ?? 0))
            : null,
        })),
        subtotal: showPrices ? paiseToRupees(b.subtotalPaise) : null,
        discount: showPrices ? paiseToRupees(b.discountPaise) : null,
        total: showPrices ? paiseToRupees(b.totalPaise) : null,
        paymentMode: b.paymentMode,
        createdBy: creator?.name ?? "Staff",
        createdById: b.createdById,
        status: b.isCancelled ? "CANCELLED" : "ACTIVE",
        syncStatus: "SYNCED",
        createdAt: b.createdAt,
      };
    })
  );
}

