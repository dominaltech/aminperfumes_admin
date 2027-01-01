import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { checkStaffPermission, paiseToRupees } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

function formatDobCode(dobHash?: string | null): string | null {
  const code = String(dobHash ?? "").trim();
  if (!/^\d{6}$/.test(code)) return null;
  const dd = code.slice(0, 2);
  const mm = code.slice(2, 4);
  const yy = Number(code.slice(4, 6));
  const currentYy = new Date().getFullYear() % 100;
  const yyyy = yy > currentYy ? `19${code.slice(4, 6)}` : `20${code.slice(4, 6)}`;
  return `${dd}/${mm}/${yyyy}`;
}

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
  const { data: webRows, error: webErr } = await sb
    .from("WebsiteCustomer")
    .select(
      "*, customer:Customer!WebsiteCustomer_customerId_fkey(id, discoveryRewardUnlocked, discoveryRewardRedeemed, addresses:Address(*), orders:Order!Order_customerId_fkey(totalPaise, orderStatus, createdAt))"
    )
    .order("lastLoginAt", { ascending: false });

  if (webErr) {
    // Graceful fallback if Migration 029 hasn't been executed in Supabase yet
    const msg = String(webErr.message || "");
    const missingTable =
      webErr.code === "42P01" ||
      webErr.code === "PGRST205" ||
      msg.toLowerCase().includes("websitecustomer");
    if (!missingTable) {
      return NextResponse.json({ message: webErr.message }, { status: 500 });
    }

    const { data: legacyRows, error: legacyErr } = await sb
      .from("Customer")
      .select(
        "*, addresses:Address(*), orders:Order!Order_customerId_fkey(totalPaise, orderStatus, createdAt)"
      )
      .not("dobHash", "is", null)
      .order("updatedAt", { ascending: false });

    if (legacyErr) {
      return NextResponse.json({ message: legacyErr.message }, { status: 500 });
    }

    return NextResponse.json({
      usingFallback: true,
      logins: (legacyRows ?? []).map((c) => {
        const orders = (c.orders ?? []) as Array<{
          totalPaise: number;
          orderStatus: string;
          createdAt: string;
        }>;
        const spend = orders
          .filter((o) => o.orderStatus !== "CANCELLED")
          .reduce((s, o) => s + Number(o.totalPaise ?? 0), 0);
        return {
          id: c.id,
          customerId: c.id,
          name: c.name,
          phone: c.phone,
          dateOfBirth: c.dateOfBirth || formatDobCode(c.dobHash) || "Set",
          lastAction: "REGISTER",
          loginCount: 1,
          lastLoginAt: c.updatedAt || c.createdAt,
          createdAt: c.createdAt,
          addresses: c.addresses ?? [],
          ordersCount: orders.length,
          totalSpend: showSpend ? paiseToRupees(spend) : null,
          discoveryRewardUnlocked: Boolean(c.discoveryRewardUnlocked),
          discoveryRewardRedeemed: Boolean(c.discoveryRewardRedeemed),
        };
      }),
    });
  }

  return NextResponse.json({
    usingFallback: false,
    logins: (webRows ?? []).map((row) => {
      const cust = (Array.isArray(row.customer)
        ? row.customer[0]
        : row.customer) as {
        id?: string;
        discoveryRewardUnlocked?: boolean;
        discoveryRewardRedeemed?: boolean;
        addresses?: Array<Record<string, unknown>>;
        orders?: Array<{
          totalPaise: number;
          orderStatus: string;
          createdAt: string;
        }>;
      } | null;
      const orders = cust?.orders ?? [];
      const spend = orders
        .filter((o) => o.orderStatus !== "CANCELLED")
        .reduce((s, o) => s + Number(o.totalPaise ?? 0), 0);

      return {
        id: row.id,
        customerId: row.customerId || cust?.id || null,
        name: row.name,
        phone: row.phone,
        dateOfBirth:
          row.dateOfBirth || formatDobCode(row.dobCode) || "Not Recorded",
        lastAction: row.lastAction || "LOGIN",
        loginCount: Number(row.loginCount ?? 1),
        lastLoginAt: row.lastLoginAt || row.createdAt,
        createdAt: row.createdAt,
        addresses: cust?.addresses ?? [],
        ordersCount: orders.length,
        totalSpend: showSpend ? paiseToRupees(spend) : null,
        discoveryRewardUnlocked: Boolean(cust?.discoveryRewardUnlocked),
        discoveryRewardRedeemed: Boolean(cust?.discoveryRewardRedeemed),
      };
    }),
  });
}

