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
    "canManageOrders"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const showPrices = auth.role === "ADMIN" || permissions.canViewPrices;
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Order")
    .select(
      "*, customer:Customer(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
    )
    .order("createdAt", { ascending: false })
    .limit(250);

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (data ?? []).map((o) => {
      const cust = o.customer as { name?: string; phone?: string } | null;
      const addr = (o.shippingAddress ?? {}) as Record<string, unknown>;
      const items = (o.items ?? []) as Array<Record<string, unknown>>;
      return {
        id: o.id,
        orderNo: o.orderNo,
        customerId: o.customerId,
        customerName: cust?.name ?? String(addr.recipientName ?? ""),
        customerPhone: cust?.phone ?? String(addr.phone ?? ""),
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
        subtotal: showPrices ? paiseToRupees(o.subtotalPaise) : null,
        discount: showPrices ? paiseToRupees(o.discountPaise) : null,
        couponCode: o.couponCode ?? undefined,
        deliveryCharge: showPrices ? paiseToRupees(o.deliveryPaise) : null,
        total: showPrices ? paiseToRupees(o.totalPaise) : null,
        paymentStatus: o.paymentStatus,
        razorpayOrderId: o.razorpayOrderId ?? "",
        razorpayPaymentId: o.razorpayPaymentId ?? undefined,
        orderStatus: o.orderStatus,
        address: addr,
        createdAt: o.createdAt,
      };
    })
  );
}

