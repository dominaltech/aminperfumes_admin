import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { isMissingColumnError } from "@/lib/server/cdn";
import { checkStaffPermission } from "@/lib/server/permissions";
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
    .from("Coupon")
    .select("*")
    .order("createdAt", { ascending: false });
  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
  return NextResponse.json(
    (data ?? []).map((c) => ({
      ...c,
      applicableCategories: Array.isArray(c.applicableCategories)
        ? c.applicableCategories
        : [],
      applicableProductIds: Array.isArray(c.applicableProductIds)
        ? c.applicableProductIds
        : [],
    }))
  );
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
  const applicableCategories = Array.isArray(body.applicableCategories)
    ? Array.from(
        new Set(
          body.applicableCategories
            .map((c) => String(c ?? "").trim())
            .filter(Boolean)
        )
      )
    : [];
  const applicableProductIds = Array.isArray(body.applicableProductIds)
    ? Array.from(
        new Set(
          body.applicableProductIds
            .map((id) => String(id ?? "").trim())
            .filter(Boolean)
        )
      )
    : [];

  const baseInsert = {
    code: String(body.code ?? "").trim().toUpperCase(),
    description: String(body.description ?? "").trim(),
    type: String(body.type ?? "PERCENT"),
    value: Number(body.value ?? 10),
    minOrder: Number(body.minOrder ?? 0),
    expiryDate: new Date(String(body.expiryDate ?? "2028-12-31")).toISOString(),
    isActive: body.isActive !== false,
  };

  const sb = getSupabaseAdmin();
  let { data, error } = await sb
    .from("Coupon")
    .insert({
      ...baseInsert,
      applicableCategories,
      applicableProductIds,
    })
    .select("*")
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await sb
      .from("Coupon")
      .insert({ ...baseInsert, applicableCategories })
      .select("*")
      .single();
    if (retry.error && isMissingColumnError(retry.error)) {
      const retryBase = await sb
        .from("Coupon")
        .insert(baseInsert)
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
      : applicableCategories,
    applicableProductIds: Array.isArray(data?.applicableProductIds)
      ? data.applicableProductIds
      : applicableProductIds,
  });
}
