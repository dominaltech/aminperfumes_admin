import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canManageStock");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("StockLedger")
    .select(
      "*, variant:Variant(mlSize, sku, product:Product(name)), user:User(name)"
    )
    .order("createdAt", { ascending: false })
    .limit(250);

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(
    (data ?? []).map((r) => {
      const variant = r.variant as
        | { mlSize?: string; sku?: string; product?: { name?: string } }
        | undefined;
      const user = r.user as { name?: string } | undefined;
      return {
        id: r.id,
        variantId: r.variantId,
        productName: variant?.product?.name ?? "",
        mlSize: variant?.mlSize ?? "",
        sku: variant?.sku ?? "",
        change: r.change,
        balanceAfter: r.balanceAfter,
        reason: r.reason,
        refId: r.refId,
        userName: user?.name ?? "System",
        note: r.note ?? "",
        timestamp: r.createdAt,
      };
    })
  );
}

