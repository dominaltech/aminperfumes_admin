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
    "canViewAnalytics"
  );
  if (!allowed) {
    return NextResponse.json(
      { message: "Analytics are hidden for Managers by Admin settings." },
      { status: 403 }
    );
  }

  const canSeeSales =
    auth.role === "ADMIN" ||
    (permissions.canViewTotalSales && permissions.canViewPrices);

  const sb = getSupabaseAdmin();
  const [ordersRes, billsRes, variantsRes, orderItemsRes, billItemsRes] =
    await Promise.all([
      sb
        .from("Order")
        .select("totalPaise, createdAt")
        .neq("orderStatus", "CANCELLED"),
      sb
        .from("Bill")
        .select("totalPaise, paymentMode, createdAt")
        .eq("isCancelled", false),
      sb
        .from("Variant")
        .select("id, mlSize, sku, stock, lowStockThreshold, product:Product(name)"),
      sb
        .from("OrderItem")
        .select(
          "productName, mlSize, sku, qty, unitPricePaise, order:Order!inner(orderStatus)"
        )
        .neq("order.orderStatus", "CANCELLED"),
      sb
        .from("BillItem")
        .select(
          "productName, mlSize, sku, qty, unitPricePaise, bill:Bill!inner(isCancelled)"
        )
        .eq("bill.isCancelled", false),
    ]);

  const orders = ordersRes.data ?? [];
  const bills = billsRes.data ?? [];
  const variants = variantsRes.data ?? [];
  const orderItems = orderItemsRes.data ?? [];
  const billItems = billItemsRes.data ?? [];

  const onlineTotalPaise = orders.reduce(
    (s, o) => s + Number(o.totalPaise ?? 0),
    0
  );
  const offlineTotalPaise = bills.reduce(
    (s, b) => s + Number(b.totalPaise ?? 0),
    0
  );

  const dayLabels: Array<{
    key: string;
    day: string;
    online: number;
    offline: number;
  }> = [];
  const istDateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const now = new Date();
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 86400000);
    const key = istDateFmt.format(d);
    const day =
      offset === 0
        ? "Today"
        : d.toLocaleDateString("en-IN", {
            weekday: "short",
            timeZone: "Asia/Kolkata",
          });
    dayLabels.push({ key, day, online: 0, offline: 0 });
  }
  const dayMap = new Map(dayLabels.map((d) => [d.key, d]));
  for (const o of orders) {
    const k = istDateFmt.format(new Date(String(o.createdAt)));
    const bucket = dayMap.get(k);
    if (bucket) bucket.online += paiseToRupees(o.totalPaise);
  }
  for (const b of bills) {
    const k = istDateFmt.format(new Date(String(b.createdAt)));
    const bucket = dayMap.get(k);
    if (bucket) bucket.offline += paiseToRupees(b.totalPaise);
  }

  const skuMap = new Map<
    string,
    {
      productName: string;
      mlSize: string;
      sku: string;
      units: number;
      revenue: number;
    }
  >();
  for (const it of [...orderItems, ...billItems]) {
    const prev = skuMap.get(it.sku) ?? {
      productName: it.productName,
      mlSize: it.mlSize,
      sku: it.sku,
      units: 0,
      revenue: 0,
    };
    prev.units += Number(it.qty ?? 0);
    prev.revenue += paiseToRupees(
      Number(it.unitPricePaise ?? 0) * Number(it.qty ?? 0)
    );
    skuMap.set(it.sku, prev);
  }

  const topSkus = Array.from(skuMap.values())
    .sort((a, b) => b.units - a.units)
    .slice(0, 8)
    .map((s) => ({
      ...s,
      revenue: canSeeSales ? s.revenue : null,
    }));

  const lowStockVariants = variants
    .filter((v) => v.stock <= v.lowStockThreshold)
    .map((v) => {
      const prod = Array.isArray(v.product) ? v.product[0] : v.product;
      return {
        id: v.id,
        productName: (prod as { name?: string } | undefined)?.name ?? "",
        mlSize: v.mlSize,
        sku: v.sku,
        stock: v.stock,
        lowStockThreshold: v.lowStockThreshold,
      };
    });

  return NextResponse.json({
    onlineOrdersCount: orders.length,
    offlineBillsCount: bills.length,
    onlineTotal: canSeeSales ? paiseToRupees(onlineTotalPaise) : null,
    offlineTotal: canSeeSales ? paiseToRupees(offlineTotalPaise) : null,
    combinedTotal: canSeeSales
      ? paiseToRupees(onlineTotalPaise + offlineTotalPaise)
      : null,
    dailySeries: canSeeSales
      ? dayLabels.map(({ day, online, offline }) => ({
          day,
          online,
          offline,
        }))
      : [],
    topSkus,
    lowStockVariants,
    paymentBreakdown: {
      CASH: bills.filter((b) => b.paymentMode === "CASH").length,
      UPI: bills.filter((b) => b.paymentMode === "UPI").length,
      CARD: bills.filter((b) => b.paymentMode === "CARD").length,
      SPLIT: bills.filter((b) => b.paymentMode === "SPLIT").length,
    },
  });
}

