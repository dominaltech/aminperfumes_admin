import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { normalizeCdnUrl } from "@/lib/server/cdn";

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
    .from("Banner")
    .select("*")
    .order("sortOrder", { ascending: true });
  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
  return NextResponse.json(
    (data ?? []).map((b) => ({
      ...b,
      image: normalizeCdnUrl(String(b.image ?? "")),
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
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Banner")
    .insert({
      eyebrow: String(body.eyebrow ?? "").trim(),
      title: String(body.title ?? "").trim(),
      subtitle: String(body.subtitle ?? "").trim(),
      ctaLabel: String(body.ctaLabel ?? "Shop Now").trim(),
      link: String(body.link ?? "/products").trim(),
      image: normalizeCdnUrl(String(body.image ?? "/images/hero-oud.jpg")),
      theme: String(body.theme ?? "dark"),
      position: String(body.position ?? "HERO"),
      startDate: new Date(String(body.startDate ?? "2026-01-01")).toISOString(),
      endDate: new Date(String(body.endDate ?? "2028-12-31")).toISOString(),
      sortOrder: Number(body.sortOrder ?? 1),
      isActive: body.isActive !== false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  return NextResponse.json(data);
}

