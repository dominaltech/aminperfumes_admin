import { SupabaseClient } from "@supabase/supabase-js";
import { CategoryConfigItem } from "@/lib/types";

export const CDN_BASE_URL = (
  process.env.NEXT_PUBLIC_CDN_BASE_URL || "https://cdn.aminperfumes.in"
).replace(/\/+$/, "");

export function normalizeCdnUrl(url: string | null | undefined): string {
  const raw = String(url ?? "").trim();
  if (!raw) return "";
  const supaPrefix = "/storage/v1/object/public/amin-media/";
  const idx = raw.indexOf(supaPrefix);
  if (
    idx !== -1 &&
    raw.includes(".supabase.co/storage/v1/object/public/amin-media/")
  ) {
    return `${CDN_BASE_URL}/amin-media/${raw.slice(idx + supaPrefix.length)}`;
  }
  return raw;
}

/**
 * Extracts Supabase Storage object paths belonging to admin uploads (`uploads/` or `videos/`).
 * Never touches seeded/static folder paths such as `banners/`.
 */
export function extractUploadedAminMediaPath(
  url: string | null | undefined
): string | null {
  const normalized = normalizeCdnUrl(url);
  if (!normalized) return null;
  const marker = "/amin-media/";
  const idx = normalized.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = normalized.slice(idx + marker.length).split("?")[0].trim();
  if (!rawPath.startsWith("uploads/") && !rawPath.startsWith("videos/")) {
    return null;
  }
  return rawPath;
}

/**
 * Removes any previously stored `uploads/` or `videos/` objects that are no longer
 * referenced in `keepUrls`. Safe best-effort cleanup (never breaks primary DB write).
 */
export async function cleanupUnusedAminMedia(
  sb: SupabaseClient,
  candidateUrls: Array<string | null | undefined>,
  keepUrls: Array<string | null | undefined>
): Promise<void> {
  try {
    const keepPaths = new Set(
      keepUrls
        .map((u) => extractUploadedAminMediaPath(u))
        .filter((p): p is string => Boolean(p))
    );
    const toRemove = Array.from(
      new Set(
        candidateUrls
          .map((u) => extractUploadedAminMediaPath(u))
          .filter((p): p is string => Boolean(p) && !keepPaths.has(p as string))
      )
    );
    if (toRemove.length > 0) {
      await sb.storage.from("amin-media").remove(toRemove);
    }
  } catch {
    // Non-blocking best-effort storage cleanup
  }
}

export const DEFAULT_CATEGORY_CONFIG: CategoryConfigItem[] = [
  { slug: "Oud", label: "Oud Series", subtitle: "Aged Assam & Cambodi Agarwood", imageUrl: "", sortOrder: 1, isVisible: true },
  { slug: "Attar", label: "Pure Attar", subtitle: "Concentrated Perfume Oils", imageUrl: "", sortOrder: 2, isVisible: true },
  { slug: "Men", label: "Men", subtitle: "Woody, Marine & Spicy EDPs", imageUrl: "", sortOrder: 3, isVisible: true },
  { slug: "Women", label: "Women", subtitle: "Saffron, Rose & Floral Extraits", imageUrl: "", sortOrder: 4, isVisible: true },
  { slug: "Perfumes", label: "Perfumes", subtitle: "Signature Luxury Eau de Parfums", imageUrl: "", sortOrder: 5, isVisible: true },
  { slug: "Bakhoor", label: "Bakhoor", subtitle: "Home Incense & Brass Burners", imageUrl: "", sortOrder: 6, isVisible: true },
  { slug: "Gift Sets", label: "Gift Sets", subtitle: "Velvet Coffrets & Discovery Boxes", imageUrl: "", sortOrder: 7, isVisible: true },
  { slug: "Items", label: "Items", subtitle: "Standalone Luxury Essentials", imageUrl: "", sortOrder: 8, isVisible: true },
  { slug: "Accessories", label: "Accessories", subtitle: "Atomizers & Crystal Flacons", imageUrl: "", sortOrder: 9, isVisible: true },
];

export function normalizeCategoryConfig(raw: unknown): CategoryConfigItem[] {
  const source =
    Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_CATEGORY_CONFIG;
  return source
    .map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      return {
        slug: String(obj.slug ?? "").trim(),
        label: String(obj.label ?? obj.slug ?? "").trim(),
        subtitle: String(obj.subtitle ?? "").trim(),
        imageUrl: normalizeCdnUrl(
          typeof obj.imageUrl === "string" ? obj.imageUrl : ""
        ),
        sortOrder: Number.isFinite(Number(obj.sortOrder))
          ? Number(obj.sortOrder)
          : idx + 1,
        isVisible: typeof obj.isVisible === "boolean" ? obj.isVisible : true,
      };
    })
    .filter((c) => c.slug && c.label)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function isMissingColumnError(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = String(err.message ?? "").toLowerCase();
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

