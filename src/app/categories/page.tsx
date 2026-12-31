"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Edit3,
  Eye,
  EyeOff,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ImageCropperModal } from "@/components/ImageCropperModal";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { apiFetch } from "@/lib/api";
import type { CategoryConfigItem } from "@/lib/types";

interface CategoriesApiResponse {
  categories: CategoryConfigItem[];
  counts: Record<string, number>;
}

export default function AdminCategoriesPage() {
  const {
    isAdmin,
    permissions,
    uploadImage,
    refreshAll,
    showToast,
  } = useAdminState();

  const canManage = isAdmin || permissions.canManageProducts;

  const [categories, setCategories] = useState<CategoryConfigItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [oldSlug, setOldSlug] = useState("");
  const [label, setLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<CategoryConfigItem | null>(null);
  const [reassignTo, setReassignTo] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<CategoriesApiResponse>("/categories");
      setCategories(data.categories ?? []);
      setCounts(data.counts ?? {});
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load categories");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (canManage) {
      void loadCategories();
    }
  }, [canManage, loadCategories]);

  if (!canManage) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Categories Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Category management is restricted for your account.
        </p>
      </div>
    );
  }

  const unisexLegacy = categories.find(
    (c) =>
      c.slug.trim().toLowerCase() === "unisex" ||
      c.label.trim().toLowerCase() === "unisex"
  );

  const openNew = () => {
    setIsNew(true);
    setOldSlug("");
    setLabel("");
    setSlug("");
    setSlugEditedManually(false);
    setSubtitle("");
    setImageUrl("");
    setIsVisible(true);
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryConfigItem) => {
    setIsNew(false);
    setOldSlug(cat.slug);
    setLabel(cat.label);
    setSlug(cat.slug);
    setSlugEditedManually(false);
    setSubtitle(cat.subtitle ?? "");
    setImageUrl(cat.imageUrl ?? "");
    setIsVisible(cat.isVisible !== false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    const cleanSlug = (slug.trim() || cleanLabel).trim();
    if (!cleanLabel || !cleanSlug) {
      showToast("Category name is required.");
      return;
    }

    setBusy(true);
    try {
      const data = isNew
        ? await apiFetch<CategoriesApiResponse>("/categories", {
            method: "POST",
            body: JSON.stringify({
              label: cleanLabel,
              slug: cleanSlug,
              subtitle: subtitle.trim(),
              imageUrl: imageUrl.trim(),
              isVisible,
            }),
          })
        : await apiFetch<CategoriesApiResponse>("/categories", {
            method: "PATCH",
            body: JSON.stringify({
              oldSlug,
              label: cleanLabel,
              slug: cleanSlug,
              subtitle: subtitle.trim(),
              imageUrl: imageUrl.trim(),
              isVisible,
            }),
          });
      setCategories(data.categories ?? []);
      setCounts(data.counts ?? {});
      setModalOpen(false);
      await refreshAll();
      showToast(
        isNew
          ? `Category "${cleanLabel}" created.`
          : `Category "${cleanLabel}" updated across storefront & products.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save category");
    } finally {
      setBusy(false);
    }
  };

  const handleConvertUnisexToPerfumes = async () => {
    if (!unisexLegacy) return;
    setBusy(true);
    try {
      const data = await apiFetch<CategoriesApiResponse>("/categories", {
        method: "PATCH",
        body: JSON.stringify({
          oldSlug: unisexLegacy.slug,
          slug: "Perfumes",
          label: "Perfumes",
          subtitle: unisexLegacy.subtitle || "Signature Luxury Eau de Parfums",
          imageUrl: unisexLegacy.imageUrl,
          isVisible: true,
        }),
      });
      setCategories(data.categories ?? []);
      setCounts(data.counts ?? {});
      await refreshAll();
      showToast('Converted "Unisex" category and products to "Perfumes".');
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Conversion failed");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    [next[idx], next[target]] = [next[target], next[idx]];
    const reordered = next.map((c, i) => ({ ...c, sortOrder: i + 1 }));
    setCategories(reordered);

    try {
      const data = await apiFetch<CategoriesApiResponse>("/categories", {
        method: "PATCH",
        body: JSON.stringify({ reorder: reordered }),
      });
      setCategories(data.categories ?? reordered);
      await refreshAll();
      showToast("Category order saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Reorder failed");
      void loadCategories();
    }
  };

  const handleToggleVisible = async (cat: CategoryConfigItem) => {
    setBusy(true);
    try {
      const data = await apiFetch<CategoriesApiResponse>("/categories", {
        method: "PATCH",
        body: JSON.stringify({
          oldSlug: cat.slug,
          slug: cat.slug,
          label: cat.label,
          subtitle: cat.subtitle ?? "",
          imageUrl: cat.imageUrl ?? "",
          isVisible: cat.isVisible === false,
        }),
      });
      setCategories(data.categories ?? []);
      await refreshAll();
      showToast(
        cat.isVisible === false
          ? `"${cat.label}" is now visible on website.`
          : `"${cat.label}" hidden from website menu.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Visibility update failed");
    } finally {
      setBusy(false);
    }
  };

  const openDeleteModal = (cat: CategoryConfigItem) => {
    const other = categories.find(
      (c) => c.slug.toLowerCase() !== cat.slug.toLowerCase()
    );
    setReassignTo(other?.slug ?? "");
    setDeleteTarget(cat);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const data = await apiFetch<CategoriesApiResponse>("/categories", {
        method: "DELETE",
        body: JSON.stringify({
          slug: deleteTarget.slug,
          reassignTo,
        }),
      });
      setCategories(data.categories ?? []);
      setCounts(data.counts ?? {});
      setDeleteTarget(null);
      await refreshAll();
      showToast(`Deleted "${deleteTarget.label}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete category");
    } finally {
      setBusy(false);
    }
  };

  const handleCropConfirmed = async (croppedFile: File) => {
    setCropFile(null);
    setUploading(true);
    try {
      const savedImg = !isNew
        ? categories.find((c) => c.slug === oldSlug)?.imageUrl
        : undefined;
      const draftToReplace =
        imageUrl && imageUrl !== savedImg ? imageUrl : undefined;
      const url = await uploadImage(croppedFile, draftToReplace);
      setImageUrl(url);
      showToast("Category image uploaded.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Categories
          </h1>
          <p className="text-xs text-neutral-500">
            Create, rename, reorder, hide, or delete categories synced across Admin &amp; Website.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCategories()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E2D7] bg-white px-3 py-2 text-xs font-semibold hover:border-[#B88933]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
          >
            <Plus className="h-4 w-4" /> Add Category
          </button>
        </div>
      </div>

      {unisexLegacy && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D6B166] bg-[#FBF7EE] p-4 text-xs">
          <div>
            <p className="flex items-center gap-1.5 font-bold text-[#8A641B]">
              <Sparkles className="h-4 w-4" /> Convert &ldquo;Unisex&rdquo; to &ldquo;Perfumes&rdquo;
            </p>
            <p className="mt-0.5 text-neutral-700">
              Rename existing <strong>{unisexLegacy.label}</strong> category and move all tagged items to <strong>Perfumes</strong> in one click.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConvertUnisexToPerfumes()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-3.5 py-2 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
          >
            Convert Now
          </button>
        </div>
      )}

      {loading && categories.length === 0 ? (
        <div className="flex items-center justify-center rounded-xl border border-[#E8E2D7] bg-white p-12 text-xs text-neutral-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading categories...
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E8E2D7] bg-white p-10 text-center text-xs">
          <FolderTree className="mx-auto h-8 w-8 text-[#B88933]" />
          <p className="mt-3 font-serif text-lg font-semibold">No Categories Yet</p>
          <p className="mt-1 text-neutral-500">
            Add your first category to organize Perfumes, Attars, Oud, Bakhoor, and Items.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {categories.map((cat, idx) => {
            const productCount = counts[cat.slug.trim().toLowerCase()] ?? 0;
            return (
              <div
                key={`${cat.slug}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E2D7] bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || busy}
                      onClick={() => void handleMove(idx, -1)}
                      className="rounded border border-[#E8E2D7] bg-[#FAF8F4] p-1 hover:border-[#B88933] disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categories.length - 1 || busy}
                      onClick={() => void handleMove(idx, 1)}
                      className="rounded border border-[#E8E2D7] bg-[#FAF8F4] p-1 hover:border-[#B88933] disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt={cat.label}
                      className="h-14 w-14 shrink-0 rounded-lg border border-[#E8E2D7] object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] text-neutral-400">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-lg font-semibold text-[#0E0E10]">
                        {cat.label}
                      </h2>
                      <span className="rounded bg-[#FAF8F4] px-2 py-0.5 font-mono text-[10px] text-neutral-600 border border-[#E8E2D7]">
                        Key: {cat.slug}
                      </span>
                      <span className="rounded-full bg-[#FBF7EE] px-2 py-0.5 text-[10px] font-bold text-[#8A641B]">
                        {productCount} product{productCount === 1 ? "" : "s"}
                      </span>
                    </div>
                    {cat.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-neutral-500">
                        {cat.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleVisible(cat)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
                      cat.isVisible !== false
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {cat.isVisible !== false ? (
                      <>
                        <Eye className="h-3 w-3" /> Visible
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3 w-3" /> Hidden
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openEdit(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit / Rename
                  </button>

                  <button
                    type="button"
                    disabled={busy || categories.length <= 1}
                    onClick={() => openDeleteModal(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 sm:p-6 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                {isNew ? "Add New Category" : "Edit Category"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Category Display Name *
                </label>
                <input
                  required
                  value={label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLabel(val);
                    if (isNew && !slugEditedManually) {
                      setSlug(val);
                    }
                  }}
                  placeholder="e.g. Perfumes"
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm focus:border-[#B88933] focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Category Key / Product Value *
                </label>
                <input
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugEditedManually(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="e.g. Perfumes"
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm focus:border-[#B88933] focus:outline-none"
                />
                {!isNew && oldSlug.toLowerCase() !== slug.trim().toLowerCase() && (
                  <p className="mt-1 text-[11px] font-medium text-[#8A641B]">
                    All products under &ldquo;{oldSlug}&rdquo; will be updated to &ldquo;{slug.trim()}&rdquo;.
                  </p>
                )}
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Subtitle (Optional)
                </label>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Signature Luxury Eau de Parfums"
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm focus:border-[#B88933] focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold uppercase tracking-wider text-neutral-600">
                    Category Tile Image
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-1.5 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white">
                    {uploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                    {uploading ? "Uploading..." : "Upload & Crop"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) setCropFile(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {imageUrl && (
                  <div className="flex items-center gap-3">
                    <img
                      src={imageUrl}
                      alt={label || "Category"}
                      className="h-14 w-14 rounded-lg border border-[#E8E2D7] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      className="rounded border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700"
                    >
                      Remove Photo
                    </button>
                  </div>
                )}

                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste CDN / image URL..."
                  className="w-full rounded-lg border border-[#E8E2D7] bg-white px-2.5 py-1.5"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="h-4 w-4 accent-[#B88933]"
                />
                Visible on Website Navigation &amp; Shop by Category
              </label>

              <div className="flex justify-end gap-2 border-t border-[#E8E2D7] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#E8E2D7] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || uploading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-5 py-2 font-semibold uppercase text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {isNew ? "Create Category" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-5 text-xs shadow-2xl">
            <h3 className="font-serif text-lg font-semibold">
              Delete Category &ldquo;{deleteTarget.label}&rdquo;?
            </h3>
            <p className="text-neutral-600">
              {(counts[deleteTarget.slug.trim().toLowerCase()] ?? 0) > 0
                ? `${counts[deleteTarget.slug.trim().toLowerCase()]} product(s) currently belong to this category. Choose where to move them:`
                : "No products are currently assigned to this category."}
            </p>
            {(counts[deleteTarget.slug.trim().toLowerCase()] ?? 0) > 0 && (
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Move Existing Products To
                </label>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm"
                >
                  {categories
                    .filter(
                      (c) =>
                        c.slug.toLowerCase() !==
                        deleteTarget.slug.toLowerCase()
                    )
                    .map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.label} ({c.slug})
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#E8E2D7] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}

      <ImageCropperModal
        file={cropFile}
        title="Crop Category Image"
        defaultAspect="1:1"
        onCancel={() => setCropFile(null)}
        onConfirm={(croppedFile) => void handleCropConfirmed(croppedFile)}
      />
    </div>
  );
}

