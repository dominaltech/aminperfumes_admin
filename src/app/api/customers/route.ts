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
      "*, addresses:Address(*), orders:Order(totalPaise, orderStatus, createdAt), bills:Bill(totalPaise, isCancelled, createdAt)"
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

