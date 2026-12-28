import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { cleanupUnusedAminMedia } from "@/lib/server/cdn";
import { checkStaffPermission } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const prodPerm = await checkStaffPermission(auth.role, "canManageProducts");
  const mktPerm = await checkStaffPermission(auth.role, "canManageMarketing");
  if (!prodPerm.allowed && !mktPerm.allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
  }

  const sb = getSupabaseAdmin();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const isVideo =
    file.type.startsWith("video/") || /\.(webm|mp4|mov|m4v)$/i.test(safeName);
  const folder = isVideo ? "videos" : "uploads";
  const objectPath = `${folder}/${Date.now()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const contentType = safeName.toLowerCase().endsWith(".webp")
    ? "image/webp"
    : safeName.toLowerCase().endsWith(".webm")
    ? "video/webm"
    : safeName.toLowerCase().endsWith(".mp4")
    ? "video/mp4"
    : file.type || "application/octet-stream";

  const { error } = await sb.storage
    .from("amin-media")
    .upload(objectPath, buffer, {
      contentType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    return NextResponse.json(
      { message: `Media upload failed: ${error.message}` },
      { status: 400 }
    );
  }

  const cdnBase = (
    process.env.NEXT_PUBLIC_CDN_BASE_URL || "https://cdn.aminperfumes.in"
  ).replace(/\/$/, "");
  const uploadedUrl = `${cdnBase}/amin-media/${objectPath}`;

  const replaceDraftUrl = formData.get("replaceDraftUrl");
  if (typeof replaceDraftUrl === "string" && replaceDraftUrl.trim()) {
    await cleanupUnusedAminMedia(sb, [replaceDraftUrl], [uploadedUrl]);
  }

  return NextResponse.json({
    url: uploadedUrl,
    path: objectPath,
  });
}

