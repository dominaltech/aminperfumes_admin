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
    "canViewReports"
  );
  if (!allowed) {
    return NextResponse.json(
      { message: "Reports are hidden for Managers by Admin settings." },
      { status: 403 }
    );
  }

  const canSeeSales =
    auth.role === "ADMIN" ||
    (permissions.canViewTotalSales && permissions.canViewPrices);
  const type = req.nextUrl.searchParams.get("type") || "orders";
  const sb = getSupabaseAdmin();

  if (type === "bills") {
    const { data } = await sb
      .from("Bill")
      .select("*, createdBy:User(name)")
      .order("createdAt", { ascending: false });
    return NextResponse.json(
      (data ?? []).map((b) => ({
        billNo: b.billNo,
        customerName: b.customerName,
        customerPhone: b.customerPhone,
        paymentMode: b.paymentMode,
        total: canSeeSales ? paiseToRupees(b.totalPaise) : "HIDDEN",
        status: b.isCancelled ? "CANCELLED" : "ACTIVE",
        staff: (b.createdBy as { name?: string } | null)?.name ?? "",
        date: b.createdAt,
      }))
    );
  }

  if (type === "stock") {
    const { data } = await sb
      .from("Variant")
      .select("*, product:Product(name, category)")
      .order("stock", { ascending: true });
    return NextResponse.json(
      (data ?? []).map((v) => {
        const prod = Array.isArray(v.product) ? v.product[0] : v.product;
        return {
          sku: v.sku,
          productName: (prod as { name?: string } | undefined)?.name ?? "",
          category: (prod as { category?: string } | undefined)?.category ?? "",
          mlSize: v.mlSize,
          price:
            auth.role === "ADMIN" || permissions.canViewPrices
              ? paiseToRupees(v.pricePaise)
              : "HIDDEN",
          stock: v.stock,
          lowStockThreshold: v.lowStockThreshold,
        };
      })
    );
  }

  const { data } = await sb
    .from("Order")
    .select("*, customer:Customer!Order_customerId_fkey(name, phone)")
    .order("createdAt", { ascending: false });
  return NextResponse.json(
    (data ?? []).map((o) => {
      const cust = o.customer as { name?: string; phone?: string } | null;
      return {
        orderNo: o.orderNo,
        customerName: cust?.name ?? "",
        customerPhone: cust?.phone ?? "",
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
        total: canSeeSales ? paiseToRupees(o.totalPaise) : "HIDDEN",
        date: o.createdAt,
      };
    })
  );
}

