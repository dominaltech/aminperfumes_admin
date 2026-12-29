import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import {
  isMissingReviewTableError,
  recalculateProductStatsAdmin,
  serializeAdminReview,
} from "@/lib/server/reviews";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageMarketing"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("ProductReview")
    .select("*")
    .order("showOnHome", { ascending: false })
    .order("sortOrder", { ascending: true })
    .order("createdAt", { ascending: false });

  if (error) {
    if (isMissingReviewTableError(error)) {
      return NextResponse.json({
        reviews: [],
        migrationRequired: true,
      });
    }
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    reviews: (data ?? []).map((row) =>
      serializeAdminReview(row as Record<string, unknown>)
    ),
    migrationRequired: false,
  });
}

export async function POST(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageMarketing"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as Record<string, unknown>;
  const reviewerName = String(body.reviewerName ?? "").trim().slice(0, 80);
  const comment = String(body.comment ?? "").trim().slice(0, 1500);
  const ratingRaw = Number(body.rating ?? 5);
  const rating = Number.isFinite(ratingRaw)
    ? Math.min(5, Math.max(1, Math.round(ratingRaw)))
    : 5;
  const productId = body.productId ? String(body.productId).trim() : null;
  const showOnProduct = body.showOnProduct !== false;
  const showOnHome = Boolean(body.showOnHome ?? false);
  const sortOrder = Number.isFinite(Number(body.sortOrder))
    ? Number(body.sortOrder)
    : 0;

  if (!reviewerName) {
    return NextResponse.json(
      { message: "Reviewer name is required." },
      { status: 400 }
    );
  }
  if (!comment) {
    return NextResponse.json(
      { message: "Review text is required." },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  let resolvedProductName = String(body.productName ?? "").trim();
  if (productId) {
    const { data: prod } = await sb
      .from("Product")
      .select("name")
      .eq("id", productId)
      .maybeSingle();
    if (prod?.name) resolvedProductName = String(prod.name);
  }

  const { data, error } = await sb
    .from("ProductReview")
    .insert({
      productId: productId || null,
      productName: resolvedProductName,
      reviewerName,
      rating,
      comment,
      showOnProduct,
      showOnHome,
      sortOrder,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await recalculateProductStatsAdmin(sb, productId);

  return NextResponse.json(
    serializeAdminReview(data as Record<string, unknown>)
  );
}

