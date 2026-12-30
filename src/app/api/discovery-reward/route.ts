import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { isMissingColumnError } from "@/lib/server/cdn";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const prodCheck = await checkStaffPermission(auth.role, "canManageProducts");
  const mktCheck = await checkStaffPermission(auth.role, "canManageMarketing");
  if (!prodCheck.allowed && !mktCheck.allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Customer")
    .select(
      "id, name, phone, discoveryRewardUnlocked, discoveryRewardRedeemed, discoveryRewardUnlockedAt, discoveryRewardRedeemedAt"
    )
    .eq("discoveryRewardUnlocked", true)
    .order("discoveryRewardUnlockedAt", { ascending: false })
    .limit(50);

  if (error) {
    if (isMissingColumnError(error)) {
      return NextResponse.json({
        unlockedCount: 0,
        redeemedCount: 0,
        buyers: [],
        migrationRequired: true,
      });
    }
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  const buyers = data ?? [];
  const unlockedCount = buyers.length;
  const redeemedCount = buyers.filter((b) => Boolean(b.discoveryRewardRedeemed)).length;

  return NextResponse.json({
    unlockedCount,
    redeemedCount,
    buyers,
    migrationRequired: false,
  });
}

