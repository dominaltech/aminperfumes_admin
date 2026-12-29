import { getSupabaseAdmin } from "@/lib/server/supabase";

export function serializeAdminReview(row: Record<string, unknown>) {
  return {
    id: String(row.id ?? ""),
    productId: row.productId ? String(row.productId) : null,
    productName: String(row.productName ?? ""),
    customerId: row.customerId ? String(row.customerId) : null,
    orderId: row.orderId ? String(row.orderId) : null,
    orderNo: row.orderNo ? String(row.orderNo) : null,
    reviewerName: String(row.reviewerName ?? ""),
    rating: Math.min(5, Math.max(1, Number(row.rating ?? 5))),
    comment: String(row.comment ?? ""),
    showOnProduct: Boolean(row.showOnProduct ?? true),
    showOnHome: Boolean(row.showOnHome ?? false),
    sortOrder: Number(row.sortOrder ?? 0),
    createdAt: String(row.createdAt ?? new Date().toISOString()),
    updatedAt: row.updatedAt ? String(row.updatedAt) : undefined,
  };
}

export function isMissingReviewTableError(
  err: { message?: string; code?: string } | null
) {
  if (!err) return false;
  const msg = `${err.code ?? ""} ${err.message ?? ""}`.toLowerCase();
  return (
    msg.includes("productreview") &&
    (msg.includes("does not exist") ||
      msg.includes("could not find") ||
      msg.includes("schema cache") ||
      msg.includes("42p01") ||
      msg.includes("pgrst205"))
  );
}

export async function recalculateProductStatsAdmin(
  sb: ReturnType<typeof getSupabaseAdmin>,
  productId: string | null | undefined
) {
  if (!productId) return;
  const { data: rows } = await sb
    .from("ProductReview")
    .select("rating")
    .eq("productId", productId)
    .eq("showOnProduct", true);

  const list = rows ?? [];
  const reviewCount = list.length;
  const avg =
    reviewCount > 0
      ? Number(
          (
            list.reduce((sum, r) => sum + Number(r.rating ?? 5), 0) / reviewCount
          ).toFixed(1)
        )
      : 4.8;

  await sb
    .from("Product")
    .update({
      rating: avg,
      reviewCount,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", productId);
}

