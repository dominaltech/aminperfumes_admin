import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { cleanupUnusedAminMedia, normalizeCdnUrl } from "@/lib/server/cdn";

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
  const patch: Record<string, unknown> = {};

  if (body.eyebrow !== undefined) patch.eyebrow = String(body.eyebrow).trim();
  if (body.title !== undefined) patch.title = String(body.title).trim();
  if (body.subtitle !== undefined) patch.subtitle = String(body.subtitle).trim();
  if (body.ctaLabel !== undefined) patch.ctaLabel = String(body.ctaLabel).trim();
  if (body.link !== undefined) patch.link = String(body.link).trim();
  if (body.image !== undefined) {
    patch.image = normalizeCdnUrl(String(body.image));
  }
  if (body.position !== undefined) patch.position = String(body.position);
  if (body.isActive !== undefined) patch.isActive = Boolean(body.isActive);

  const sb = getSupabaseAdmin();
  const { data: prevBanner } = await sb
    .from("Banner")
    .select("image")
    .eq("id", id)
    .maybeSingle();

  const { data, error } = await sb
    .from("Banner")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  if (prevBanner?.image) {
    await cleanupUnusedAminMedia(sb, [String(prevBanner.image)], [String(data.image ?? "")]);
  }
  return NextResponse.json(data);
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
  const { data: prevBanner } = await sb
    .from("Banner")
    .select("image")
    .eq("id", id)
    .maybeSingle();

  const { error } = await sb.from("Banner").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  if (prevBanner?.image) {
    await cleanupUnusedAminMedia(sb, [String(prevBanner.image)], []);
  }
  return NextResponse.json({ ok: true });
}

