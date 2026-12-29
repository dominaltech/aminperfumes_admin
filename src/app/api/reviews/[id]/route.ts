import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import {
  recalculateProductStatsAdmin,
  serializeAdminReview,
} from "@/lib/server/reviews";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("ProductReview")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ message: "Review not found" }, { status: 404 });
  }

  const body = (await req.json()) as Record<string, unknown>;
  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  if (body.reviewerName !== undefined) {
    const val = String(body.reviewerName ?? "").trim().slice(0, 80);
    if (!val) {
      return NextResponse.json(
        { message: "Reviewer name cannot be empty." },
        { status: 400 }
      );
    }
    updates.reviewerName = val;
  }
  if (body.comment !== undefined) {
    const val = String(body.comment ?? "").trim().slice(0, 1500);
    if (!val) {
      return NextResponse.json(
        { message: "Review text cannot be empty." },
        { status: 400 }
      );
    }
    updates.comment = val;
  }
  if (body.rating !== undefined) {
    const ratingRaw = Number(body.rating);
    updates.rating = Number.isFinite(ratingRaw)
      ? Math.min(5, Math.max(1, Math.round(ratingRaw)))
      : 5;
  }
  if (body.showOnProduct !== undefined) {
    updates.showOnProduct = Boolean(body.showOnProduct);
  }
  if (body.showOnHome !== undefined) {
    updates.showOnHome = Boolean(body.showOnHome);
  }
  if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
    updates.sortOrder = Number(body.sortOrder);
  }

  let nextProductId = existing.productId ? String(existing.productId) : null;
  if (body.productId !== undefined) {
    nextProductId = body.productId ? String(body.productId).trim() : null;
    updates.productId = nextProductId;
    if (nextProductId) {
      const { data: prod } = await sb
        .from("Product")
        .select("name")
        .eq("id", nextProductId)
        .maybeSingle();
      updates.productName = prod?.name ? String(prod.name) : "";
    } else {
      updates.productName = String(body.productName ?? "").trim();
    }
  } else if (body.productName !== undefined) {
    updates.productName = String(body.productName ?? "").trim();
  }

  const { data: updated, error } = await sb
    .from("ProductReview")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  if (existing.productId && String(existing.productId) !== nextProductId) {
    await recalculateProductStatsAdmin(sb, String(existing.productId));
  }
  await recalculateProductStatsAdmin(sb, nextProductId);

  return NextResponse.json(
    serializeAdminReview(updated as Record<string, unknown>)
  );
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("ProductReview")
    .select("id, productId")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ message: "Review not found" }, { status: 404 });
  }

  const { error } = await sb.from("ProductReview").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await recalculateProductStatsAdmin(
    sb,
    existing.productId ? String(existing.productId) : null
  );

  return NextResponse.json({ ok: true });
}

