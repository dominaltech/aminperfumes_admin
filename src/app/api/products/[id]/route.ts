import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import {
  checkStaffPermission,
  logAudit,
  rupeesToPaise,
} from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import {
  cleanupUnusedAminMedia,
  isMissingColumnError,
  normalizeCdnUrl,
} from "@/lib/server/cdn";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed, permissions } = await checkStaffPermission(
    auth.role,
    "canManageProducts"
  );
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const canEditPrices = auth.role === "ADMIN" || permissions.canViewPrices;
  const sb = getSupabaseAdmin();

  const { data: existing } = await sb
    .from("Product")
    .select("*, variants:Variant(*)")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ message: "Product not found" }, { status: 404 });
  }

  const body = (await req.json()) as {
    slug: string;
    name: string;
    brand: string;
    category: string;
    tags?: string[];
    scentFamily: string;
    concentration: string;
    badge?: string | null;
    description: string;
    story?: string;
    images: string[];
    topNotes?: string[];
    heartNotes?: string[];
    baseNotes?: string[];
    longevity?: string;
    sillage?: string;
    isActive?: boolean;
    isFeatured?: boolean;
    isNewArrival?: boolean;
    isSingleVariant?: boolean;
    isDiscoverySet?: boolean;
    showFreeDelivery?: boolean;
    showOnWebsite?: boolean;
    variants: Array<{
      id?: string;
      mlSize: string;
      price?: number;
      mrp?: number | null;
      stock: number;
      sku: string;
      lowStockThreshold?: number;
      weightGrams?: number | null;
      lengthCm?: number | null;
      breadthCm?: number | null;
      heightCm?: number | null;
    }>;
  };

  const existingVariants = (existing.variants ?? []) as Array<
    Record<string, unknown>
  >;
  const existingMap = new Map(
    existingVariants.map((v) => [String(v.id), v])
  );
  const incomingIds = new Set(
    (body.variants ?? []).map((v) => v.id).filter(Boolean) as string[]
  );
  const toDelete = existingVariants
    .map((v) => String(v.id))
    .filter((vid) => !incomingIds.has(vid));

  if (toDelete.length > 0) {
    const { error: delVarErr } = await sb.from("Variant").delete().in("id", toDelete);
    if (delVarErr) {
      await sb
        .from("Variant")
        .update({ stock: 0, updatedAt: new Date().toISOString() })
        .in("id", toDelete);
    }
  }

  for (const v of body.variants ?? []) {
    const prev = v.id ? existingMap.get(v.id) : undefined;
    const cleanStock = Math.max(0, Math.floor(Number(v.stock) || 0));
    const cleanPrice = Math.max(0, Number(v.price) || 0);
    const cleanMrp =
      v.mrp != null && Number.isFinite(Number(v.mrp)) && Number(v.mrp) > 0
        ? Math.max(0, Number(v.mrp))
        : null;

    const cleanWeightGrams =
      v.weightGrams != null && Number(v.weightGrams) > 0
        ? Math.round(Number(v.weightGrams))
        : null;
    const cleanLengthCm =
      v.lengthCm != null && Number(v.lengthCm) > 0 ? Number(v.lengthCm) : null;
    const cleanBreadthCm =
      v.breadthCm != null && Number(v.breadthCm) > 0 ? Number(v.breadthCm) : null;
    const cleanHeightCm =
      v.heightCm != null && Number(v.heightCm) > 0 ? Number(v.heightCm) : null;

    const shippingUpdateFields =
      v.weightGrams !== undefined ||
      v.lengthCm !== undefined ||
      v.breadthCm !== undefined ||
      v.heightCm !== undefined
        ? {
            weightGrams: cleanWeightGrams,
            lengthCm: cleanLengthCm,
            breadthCm: cleanBreadthCm,
            heightCm: cleanHeightCm,
          }
        : {};

    if (prev) {
      const { error: vUpdErr } = await sb
        .from("Variant")
        .update({
          mlSize: v.mlSize.trim(),
          sku: v.sku.trim(),
          stock: cleanStock,
          lowStockThreshold:
            v.lowStockThreshold ?? Number(prev.lowStockThreshold ?? 8),
          pricePaise: canEditPrices
            ? rupeesToPaise(cleanPrice)
            : prev.pricePaise,
          mrpPaise: canEditPrices
            ? cleanMrp != null
              ? rupeesToPaise(cleanMrp)
              : null
            : prev.mrpPaise,
          ...shippingUpdateFields,
          updatedAt: new Date().toISOString(),
        })
        .eq("id", String(prev.id));
      if (vUpdErr) {
        return NextResponse.json({ message: vUpdErr.message }, { status: 400 });
      }
    } else {
      if (!canEditPrices) {
        return NextResponse.json(
          { message: "Cannot add priced variants while price visibility is OFF" },
          { status: 403 }
        );
      }
      const { error: vInsErr } = await sb.from("Variant").insert({
        productId: id,
        mlSize: v.mlSize.trim(),
        sku: v.sku.trim(),
        stock: cleanStock,
        lowStockThreshold: v.lowStockThreshold ?? 8,
        pricePaise: rupeesToPaise(cleanPrice),
        mrpPaise: cleanMrp != null ? rupeesToPaise(cleanMrp) : null,
        ...shippingUpdateFields,
      });
      if (vInsErr) {
        return NextResponse.json({ message: vInsErr.message }, { status: 400 });
      }
    }
  }

  const baseUpdate = {
    slug: body.slug.trim(),
    name: body.name.trim(),
    brand: body.brand.trim(),
    category: body.category.trim(),
    tags: body.tags ?? [],
    scentFamily: body.scentFamily.trim(),
    concentration: body.concentration.trim(),
    badge: body.badge ?? null,
    description: body.description,
    story: body.story ?? "",
    images: (body.images ?? []).map((img) => normalizeCdnUrl(img)).filter(Boolean),
    topNotes: body.topNotes ?? [],
    heartNotes: body.heartNotes ?? [],
    baseNotes: body.baseNotes ?? [],
    longevity: body.longevity ?? "",
    sillage: body.sillage ?? "",
    isActive: body.isActive ?? existing.isActive,
    isFeatured: body.isFeatured ?? existing.isFeatured,
    isNewArrival: body.isNewArrival ?? existing.isNewArrival,
    updatedAt: new Date().toISOString(),
  };

  let { data: updated, error } = await sb
    .from("Product")
    .update({
      ...baseUpdate,
      isSingleVariant:
        body.isSingleVariant !== undefined
          ? Boolean(body.isSingleVariant)
          : Boolean(existing.isSingleVariant),
      isDiscoverySet:
        body.isDiscoverySet !== undefined
          ? Boolean(body.isDiscoverySet)
          : Boolean(existing.isDiscoverySet),
      showFreeDelivery:
        body.showFreeDelivery !== undefined
          ? Boolean(body.showFreeDelivery)
          : existing.showFreeDelivery !== undefined &&
              existing.showFreeDelivery !== null
            ? Boolean(existing.showFreeDelivery)
            : String(body.category ?? existing.category ?? "")
                .trim()
                .toLowerCase() === "perfumes",
      showOnWebsite:
        body.showOnWebsite !== undefined
          ? Boolean(body.showOnWebsite)
          : existing.showOnWebsite !== undefined &&
              existing.showOnWebsite !== null
            ? Boolean(existing.showOnWebsite)
            : Boolean(existing.isActive),
    })
    .eq("id", id)
    .select("*, variants:Variant(*)")
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await sb
      .from("Product")
      .update(baseUpdate)
      .eq("id", id)
      .select("*, variants:Variant(*)")
      .single();
    updated = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await cleanupUnusedAminMedia(
    sb,
    Array.isArray(existing.images) ? (existing.images as string[]) : [],
    Array.isArray(updated.images) ? (updated.images as string[]) : []
  );

  await logAudit(auth.sub, "UPDATE_PRODUCT", "Product", id, {
    name: updated.name,
  });
  return NextResponse.json({
    ...updated,
    images: Array.isArray(updated.images)
      ? (updated.images as string[]).map((img) => normalizeCdnUrl(img)).filter(Boolean)
      : [],
    isSingleVariant: Boolean(updated.isSingleVariant),
    isDiscoverySet: Boolean(updated.isDiscoverySet),
    showFreeDelivery:
      updated.showFreeDelivery !== undefined && updated.showFreeDelivery !== null
        ? Boolean(updated.showFreeDelivery)
        : String(updated.category ?? "").trim().toLowerCase() === "perfumes",
    showOnWebsite:
      updated.showOnWebsite !== undefined && updated.showOnWebsite !== null
        ? Boolean(updated.showOnWebsite)
        : Boolean(updated.isActive),
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: existingProd } = await sb
    .from("Product")
    .select("images")
    .eq("id", id)
    .maybeSingle();

  const { error } = await sb.from("Product").delete().eq("id", id);

  if (!error && Array.isArray(existingProd?.images)) {
    await cleanupUnusedAminMedia(sb, existingProd.images as string[], []);
  }

  if (error) {
    const { data: prod } = await sb
      .from("Product")
      .select("slug, tags")
      .eq("id", id)
      .maybeSingle();

    const existingTags = Array.isArray(prod?.tags) ? (prod.tags as string[]) : [];
    const nextTags = existingTags.includes("__DELETED__")
      ? existingTags
      : [...existingTags, "__DELETED__"];

    const { error: archErr } = await sb
      .from("Product")
      .update({
        isActive: false,
        tags: nextTags,
        images: [],
        slug: `${prod?.slug || id}-deleted-${Date.now()}`,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", id);

    if (!archErr && Array.isArray(existingProd?.images)) {
      await cleanupUnusedAminMedia(sb, existingProd.images as string[], []);
    }

    if (archErr) {
      return NextResponse.json(
        { message: archErr.message || "Could not delete product" },
        { status: 400 }
      );
    }

    await sb
      .from("Variant")
      .update({ stock: 0, updatedAt: new Date().toISOString() })
      .eq("productId", id);
  }

  await logAudit(auth.sub, "DELETE_PRODUCT", "Product", id);
  return NextResponse.json({ ok: true });
}

