import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import {
  cleanupUnusedAminMedia,
  normalizeCategoryConfig,
  normalizeCdnUrl,
} from "@/lib/server/cdn";
import {
  checkStaffPermission,
  getShopSettingsServer,
  logAudit,
} from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import type { CategoryConfigItem } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadCategoriesWithCounts() {
  const sb = getSupabaseAdmin();
  const current = (await getShopSettingsServer()) as Record<string, unknown>;
  const categories = normalizeCategoryConfig(current.categoryConfig);

  const { data: products } = await sb
    .from("Product")
    .select("id, category, tags");

  const counts: Record<string, number> = {};
  for (const p of products ?? []) {
    const tags = Array.isArray(p.tags) ? (p.tags as string[]) : [];
    if (tags.includes("__DELETED__")) continue;
    const key = String(p.category ?? "").trim().toLowerCase();
    if (!key) continue;
    counts[key] = (counts[key] ?? 0) + 1;
  }

  return {
    categories,
    counts,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const prodCheck = await checkStaffPermission(auth.role, "canManageProducts");
  const stockCheck = await checkStaffPermission(auth.role, "canManageStock");
  if (!prodCheck.allowed && !stockCheck.allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const result = await loadCategoriesWithCounts();
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageProducts"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as {
    label?: string;
    slug?: string;
    subtitle?: string;
    imageUrl?: string;
    isVisible?: boolean;
  };

  const cleanLabel = String(body.label ?? body.slug ?? "").trim();
  const cleanSlug = String(body.slug ?? body.label ?? "").trim();
  if (!cleanLabel || !cleanSlug) {
    return NextResponse.json(
      { message: "Category name is required" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const current = (await getShopSettingsServer()) as Record<string, unknown>;
  const existing = normalizeCategoryConfig(current.categoryConfig);

  if (
    existing.some(
      (c) =>
        c.slug.toLowerCase() === cleanSlug.toLowerCase() ||
        c.label.toLowerCase() === cleanLabel.toLowerCase()
    )
  ) {
    return NextResponse.json(
      { message: `Category "${cleanSlug}" already exists.` },
      { status: 409 }
    );
  }

  const nextList: CategoryConfigItem[] = [
    ...existing,
    {
      slug: cleanSlug,
      label: cleanLabel,
      subtitle: String(body.subtitle ?? "").trim(),
      imageUrl: normalizeCdnUrl(String(body.imageUrl ?? "")),
      sortOrder: existing.length + 1,
      isVisible: body.isVisible !== false,
    },
  ].map((item, idx) => ({ ...item, sortOrder: idx + 1 }));

  const { error } = await sb
    .from("ShopSettings")
    .update({
      categoryConfig: nextList,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await logAudit(auth.sub, "CREATE_CATEGORY", "ShopSettings", "default", {
    slug: cleanSlug,
    label: cleanLabel,
  });

  return NextResponse.json(await loadCategoriesWithCounts());
}

export async function PATCH(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageProducts"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as {
    oldSlug?: string;
    slug?: string;
    label?: string;
    subtitle?: string;
    imageUrl?: string;
    isVisible?: boolean;
    reorder?: CategoryConfigItem[];
  };

  const sb = getSupabaseAdmin();
  const current = (await getShopSettingsServer()) as Record<string, unknown>;
  const existing = normalizeCategoryConfig(current.categoryConfig);

  let nextList: CategoryConfigItem[];

  if (Array.isArray(body.reorder)) {
    nextList = normalizeCategoryConfig(body.reorder).map((item, idx) => ({
      ...item,
      sortOrder: idx + 1,
    }));
  } else {
    const targetOldSlug = String(body.oldSlug ?? body.slug ?? "").trim();
    const nextSlug = String(body.slug ?? body.label ?? "").trim();
    const nextLabel = String(body.label ?? body.slug ?? "").trim();
    if (!targetOldSlug || !nextSlug || !nextLabel) {
      return NextResponse.json(
        { message: "Category name and target key are required" },
        { status: 400 }
      );
    }

    const idx = existing.findIndex(
      (c) => c.slug.toLowerCase() === targetOldSlug.toLowerCase()
    );
    if (idx === -1) {
      return NextResponse.json(
        { message: `Category "${targetOldSlug}" not found.` },
        { status: 404 }
      );
    }

    if (
      nextSlug.toLowerCase() !== targetOldSlug.toLowerCase() &&
      existing.some(
        (c, i) => i !== idx && c.slug.toLowerCase() === nextSlug.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { message: `Another category named "${nextSlug}" already exists.` },
        { status: 409 }
      );
    }

    const oldItem = existing[idx];
    nextList = existing.map((item, i) =>
      i === idx
        ? {
            ...item,
            slug: nextSlug,
            label: nextLabel,
            subtitle:
              body.subtitle !== undefined
                ? String(body.subtitle).trim()
                : item.subtitle ?? "",
            imageUrl:
              body.imageUrl !== undefined
                ? normalizeCdnUrl(String(body.imageUrl))
                : item.imageUrl,
            isVisible:
              body.isVisible !== undefined
                ? Boolean(body.isVisible)
                : item.isVisible,
          }
        : item
    );

    // When the category key/slug changes (e.g. Unisex -> Perfumes), migrate all matching Products
    if (oldItem.slug.toLowerCase() !== nextSlug.toLowerCase()) {
      const { data: allProds } = await sb
        .from("Product")
        .select("id, category, tags");

      for (const prod of allProds ?? []) {
        const curCat = String(prod.category ?? "").trim();
        const tags = Array.isArray(prod.tags) ? (prod.tags as string[]) : [];
        const matchCat = curCat.toLowerCase() === oldItem.slug.toLowerCase();
        const hasTag = tags.some(
          (t) => t.trim().toLowerCase() === oldItem.slug.toLowerCase()
        );
        if (!matchCat && !hasTag) continue;

        const nextTags = Array.from(
          new Set(
            tags.map((t) =>
              t.trim().toLowerCase() === oldItem.slug.toLowerCase()
                ? nextSlug
                : t
            )
          )
        );
        await sb
          .from("Product")
          .update({
            ...(matchCat ? { category: nextSlug } : {}),
            tags: nextTags,
            updatedAt: new Date().toISOString(),
          })
          .eq("id", prod.id);
      }
    }
  }

  const { error } = await sb
    .from("ShopSettings")
    .update({
      categoryConfig: nextList,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await cleanupUnusedAminMedia(
    sb,
    existing.map((c) => c.imageUrl ?? ""),
    nextList.map((c) => c.imageUrl ?? "")
  );

  await logAudit(auth.sub, "UPDATE_CATEGORY", "ShopSettings", "default", {
    reordered: Boolean(body.reorder),
    oldSlug: body.oldSlug,
    slug: body.slug,
  });

  return NextResponse.json(await loadCategoriesWithCounts());
}

export async function DELETE(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(
    auth.role,
    "canManageProducts"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const body = (await req.json()) as {
    slug?: string;
    reassignTo?: string;
  };
  const targetSlug = String(body.slug ?? "").trim();
  if (!targetSlug) {
    return NextResponse.json(
      { message: "Category slug is required" },
      { status: 400 }
    );
  }

  const sb = getSupabaseAdmin();
  const current = (await getShopSettingsServer()) as Record<string, unknown>;
  const existing = normalizeCategoryConfig(current.categoryConfig);

  if (existing.length <= 1) {
    return NextResponse.json(
      { message: "At least one category must remain configured." },
      { status: 400 }
    );
  }

  const nextList = existing
    .filter((c) => c.slug.toLowerCase() !== targetSlug.toLowerCase())
    .map((c, idx) => ({ ...c, sortOrder: idx + 1 }));

  if (nextList.length === existing.length) {
    return NextResponse.json(
      { message: `Category "${targetSlug}" not found.` },
      { status: 404 }
    );
  }

  const fallbackSlug =
    String(body.reassignTo ?? "").trim() || nextList[0]?.slug || "Items";

  const { data: allProds } = await sb
    .from("Product")
    .select("id, category, tags");

  for (const prod of allProds ?? []) {
    const curCat = String(prod.category ?? "").trim();
    const tags = Array.isArray(prod.tags) ? (prod.tags as string[]) : [];
    const matchCat = curCat.toLowerCase() === targetSlug.toLowerCase();
    const hasTag = tags.some(
      (t) => t.trim().toLowerCase() === targetSlug.toLowerCase()
    );
    if (!matchCat && !hasTag) continue;

    const filteredTags = tags.filter(
      (t) => t.trim().toLowerCase() !== targetSlug.toLowerCase()
    );
    const nextTags = matchCat
      ? Array.from(new Set([...filteredTags, fallbackSlug]))
      : filteredTags;

    await sb
      .from("Product")
      .update({
        ...(matchCat ? { category: fallbackSlug } : {}),
        tags: nextTags,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", prod.id);
  }

  const { error } = await sb
    .from("ShopSettings")
    .update({
      categoryConfig: nextList,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", "default");

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await cleanupUnusedAminMedia(
    sb,
    existing.map((c) => c.imageUrl ?? ""),
    nextList.map((c) => c.imageUrl ?? "")
  );

  await logAudit(auth.sub, "DELETE_CATEGORY", "ShopSettings", "default", {
    deletedSlug: targetSlug,
    reassignedTo: fallbackSlug,
  });

  return NextResponse.json(await loadCategoriesWithCounts());
}

