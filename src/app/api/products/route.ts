import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import {
  checkStaffPermission,
  logAudit,
  paiseToRupees,
  rupeesToPaise,
} from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { isMissingColumnError, normalizeCdnUrl } from "@/lib/server/cdn";

export const dynamic = "force-dynamic";

function serializeProduct(
  p: Record<string, unknown>,
  canViewPrices: boolean
) {
  const variants = ((p.variants ?? []) as Array<Record<string, unknown>>)
    .slice()
    .sort((a, b) => Number(a.pricePaise ?? 0) - Number(b.pricePaise ?? 0));
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    tags: p.tags ?? [],
    scentFamily: p.scentFamily,
    concentration: p.concentration,
    badge: p.badge ?? null,
    rating: p.rating ?? 4.8,
    reviewCount: p.reviewCount ?? 0,
    description: p.description,
    story: p.story ?? "",
    images: Array.isArray(p.images)
      ? (p.images as string[]).map((img) => normalizeCdnUrl(img)).filter(Boolean)
      : [],
    topNotes: p.topNotes ?? [],
    heartNotes: p.heartNotes ?? [],
    baseNotes: p.baseNotes ?? [],
    longevity: p.longevity ?? "",
    sillage: p.sillage ?? "",
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    isNewArrival: p.isNewArrival,
    isSingleVariant: Boolean(p.isSingleVariant),
    isDiscoverySet: Boolean(p.isDiscoverySet),
    showFreeDelivery:
      p.showFreeDelivery !== undefined && p.showFreeDelivery !== null
        ? Boolean(p.showFreeDelivery)
        : String(p.category ?? "").trim().toLowerCase() === "perfumes",
    showOnWebsite:
      p.showOnWebsite !== undefined && p.showOnWebsite !== null
        ? Boolean(p.showOnWebsite)
        : Boolean(p.isActive),
    variants: variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      mlSize: v.mlSize,
      price: canViewPrices ? paiseToRupees(Number(v.pricePaise ?? 0)) : null,
      mrp:
        canViewPrices && v.mrpPaise != null
          ? paiseToRupees(Number(v.mrpPaise))
          : null,
      stock: v.stock,
      sku: v.sku,
      lowStockThreshold: v.lowStockThreshold,
      weightGrams: v.weightGrams != null ? Number(v.weightGrams) : null,
      lengthCm: v.lengthCm != null ? Number(v.lengthCm) : null,
      breadthCm: v.breadthCm != null ? Number(v.breadthCm) : null,
      heightCm: v.heightCm != null ? Number(v.heightCm) : null,
    })),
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

  const canViewPrices =
    auth.role === "ADMIN" || prodCheck.permissions.canViewPrices;
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Product")
    .select("*, variants:Variant(*)")
    .order("isFeatured", { ascending: false })
    .order("createdAt", { ascending: false });

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
  return NextResponse.json(
    (data ?? [])
      .filter(
        (p) =>
          !Array.isArray(p.tags) ||
          !(p.tags as string[]).includes("__DELETED__")
      )
      .map((p) =>
        serializeProduct(p as Record<string, unknown>, canViewPrices)
      ),
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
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
  if (auth.role === "MANAGER" && !permissions.canViewPrices) {
    return NextResponse.json(
      {
        message:
          "Cannot create priced products while price visibility is disabled for Managers.",
      },
      { status: 403 }
    );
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

  const sb = getSupabaseAdmin();
  const baseInsert = {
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
    isActive: body.isActive ?? true,
    isFeatured: body.isFeatured ?? false,
    isNewArrival: body.isNewArrival ?? false,
  };

  let { data: product, error } = await sb
    .from("Product")
    .insert({
      ...baseInsert,
      isSingleVariant: Boolean(body.isSingleVariant),
      isDiscoverySet: Boolean(body.isDiscoverySet),
      showFreeDelivery:
        body.showFreeDelivery !== undefined
          ? Boolean(body.showFreeDelivery)
          : String(body.category ?? "").trim().toLowerCase() === "perfumes",
      showOnWebsite: body.showOnWebsite !== false,
    })
    .select("*")
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await sb
      .from("Product")
      .insert(baseInsert)
      .select("*")
      .single();
    product = retry.data;
    error = retry.error;
  }

  if (error || !product) {
    return NextResponse.json(
      { message: error?.message ?? "Failed to create product" },
      { status: 400 }
    );
  }

  const { error: varErr } = await sb.from("Variant").insert(
    (body.variants ?? []).map((v) => ({
      productId: product.id,
      mlSize: v.mlSize.trim(),
      pricePaise: rupeesToPaise(v.price ?? 0),
      mrpPaise: v.mrp != null ? rupeesToPaise(v.mrp) : null,
      stock: v.stock,
      sku: v.sku.trim(),
      lowStockThreshold: v.lowStockThreshold ?? 8,
      ...(v.weightGrams != null && Number(v.weightGrams) > 0
        ? { weightGrams: Math.round(Number(v.weightGrams)) }
        : {}),
      ...(v.lengthCm != null && Number(v.lengthCm) > 0
        ? { lengthCm: Number(v.lengthCm) }
        : {}),
      ...(v.breadthCm != null && Number(v.breadthCm) > 0
        ? { breadthCm: Number(v.breadthCm) }
        : {}),
      ...(v.heightCm != null && Number(v.heightCm) > 0
        ? { heightCm: Number(v.heightCm) }
        : {}),
    }))
  );

  if (varErr) {
    await sb.from("Product").delete().eq("id", product.id);
    return NextResponse.json({ message: varErr.message }, { status: 400 });
  }

  const { data: full } = await sb
    .from("Product")
    .select("*, variants:Variant(*)")
    .eq("id", product.id)
    .single();

  await logAudit(auth.sub, "CREATE_PRODUCT", "Product", product.id, {
    name: product.name,
  });
  return NextResponse.json(
    serializeProduct((full ?? product) as Record<string, unknown>, true)
  );
}

