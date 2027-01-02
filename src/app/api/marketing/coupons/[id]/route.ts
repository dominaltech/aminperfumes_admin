import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { isMissingColumnError } from "@/lib/server/cdn";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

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
  const body = (await req.json()) as Record<string, unknown>;
  const basePatch: Record<string, unknown> = {};

  if (body.code !== undefined)
    basePatch.code = String(body.code).trim().toUpperCase();
  if (body.description !== undefined)
    basePatch.description = String(body.description).trim();
  if (body.type !== undefined) basePatch.type = String(body.type);
  if (body.value !== undefined) basePatch.value = Number(body.value);
  if (body.minOrder !== undefined) basePatch.minOrder = Number(body.minOrder);
  if (body.expiryDate !== undefined)
    basePatch.expiryDate = new Date(String(body.expiryDate)).toISOString();
  if (body.isActive !== undefined) basePatch.isActive = Boolean(body.isActive);

  const catPatch: Record<string, unknown> = {};
  if (body.applicableCategories !== undefined) {
    catPatch.applicableCategories = Array.isArray(body.applicableCategories)
      ? Array.from(
          new Set(
            body.applicableCategories
              .map((c) => String(c ?? "").trim())
              .filter(Boolean)
          )
        )
      : [];
  }

  const prodPatch: Record<string, unknown> = {};
  if (body.applicableProductIds !== undefined) {
    prodPatch.applicableProductIds = Array.isArray(body.applicableProductIds)
      ? Array.from(
          new Set(
            body.applicableProductIds
              .map((pid) => String(pid ?? "").trim())
              .filter(Boolean)
          )
        )
      : [];
  }

  const sb = getSupabaseAdmin();
  let { data, error } = await sb
    .from("Coupon")
    .update({ ...basePatch, ...catPatch, ...prodPatch })
    .eq("id", id)
    .select("*")
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await sb
      .from("Coupon")
      .update({ ...basePatch, ...catPatch })
      .eq("id", id)
      .select("*")
      .single();
    if (retry.error && isMissingColumnError(retry.error)) {
      const retryBase = await sb
        .from("Coupon")
        .update(basePatch)
        .eq("id", id)
        .select("*")
        .single();
      data = retryBase.data;
      error = retryBase.error;
    } else {
      data = retry.data;
      error = retry.error;
    }
  }

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  return NextResponse.json({
    ...data,
    applicableCategories: Array.isArray(data?.applicableCategories)
      ? data.applicableCategories
      : [],
    applicableProductIds: Array.isArray(data?.applicableProductIds)
      ? data.applicableProductIds
      : [],
  });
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
  const { error } = await sb.from("Coupon").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
