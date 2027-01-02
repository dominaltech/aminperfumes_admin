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
      "*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(weightGrams, product:Product(brand, images)))"
    )
    .order("createdAt", { ascending: false })
    .limit(1000);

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
        items: items.map((it) => {
          const variantObj = (
            Array.isArray(it.variant) ? it.variant[0] : it.variant
          ) as { weightGrams?: number | null } | null | undefined;
          return {
            productId: "",
            variantId: it.variantId,
            productName: it.productName,
            brand: "AMIN",
            image: "",
            mlSize: it.mlSize,
            sku: it.sku,
            qty: it.qty,
            weightGrams:
              variantObj?.weightGrams != null
                ? Number(variantObj.weightGrams)
                : null,
            unitPrice: showPrices
              ? paiseToRupees(Number(it.unitPricePaise ?? 0))
              : null,
          };
        }),
        subtotal: showPrices ? paiseToRupees(o.subtotalPaise) : null,
        discount: showPrices ? paiseToRupees(o.discountPaise) : null,
        discoveryDiscount: showPrices
          ? paiseToRupees(Number(o.discoveryDiscountPaise ?? 0))
          : null,
        couponCode: o.couponCode ?? undefined,
        deliveryCharge: showPrices ? paiseToRupees(o.deliveryPaise) : null,
        total: showPrices ? paiseToRupees(o.totalPaise) : null,
        paymentStatus: o.paymentStatus,
        paymentMode: (o.paymentMode ?? "PREPAID") as
          | "PREPAID"
          | "COD"
          | "PARTIAL_COD",
        advancePaid:
          showPrices && o.advancePaidPaise != null
            ? paiseToRupees(Number(o.advancePaidPaise))
            : null,
        codBalance:
          showPrices && o.codBalancePaise != null
            ? paiseToRupees(Number(o.codBalancePaise))
            : null,
        razorpayOrderId: o.razorpayOrderId ?? "",
        razorpayPaymentId: o.razorpayPaymentId ?? undefined,
        orderStatus: o.orderStatus,
        address: addr,
        createdAt: o.createdAt,
        shippingProvider: o.shippingProvider ?? "SHIPPRIME",
        shipprimeOrderId:
          o.shipprimeOrderId != null ? Number(o.shipprimeOrderId) : null,
        awbCode: o.awbCode ?? null,
        courierName: o.courierName ?? null,
        shipprimeStatus: o.shipprimeStatus ?? null,
        shipprimeZone: o.shipprimeZone ?? null,
        shippingRate:
          showPrices && o.shippingRatePaise != null
            ? paiseToRupees(Number(o.shippingRatePaise))
            : null,
        estimatedDelivery: o.estimatedDelivery ?? null,
        trackingUrl: o.trackingUrl ?? null,
        labelUrl: o.labelUrl ?? null,
        packageWeightKg:
          o.packageWeightKg != null ? Number(o.packageWeightKg) : null,
        packageLengthCm:
          o.packageLengthCm != null ? Number(o.packageLengthCm) : null,
        packageBreadthCm:
          o.packageBreadthCm != null ? Number(o.packageBreadthCm) : null,
        packageHeightCm:
          o.packageHeightCm != null ? Number(o.packageHeightCm) : null,
        trackingEvents: Array.isArray(o.trackingEvents) ? o.trackingEvents : [],
        shipprimeSyncError: o.shipprimeSyncError ?? null,
        shipprimeUpdatedAt: o.shipprimeUpdatedAt ?? null,
      };
    })
  );
}

