"use client";

import React, { useEffect, useState } from "react";
import { Camera, Edit3, Image as ImageIcon, Lock, Plus, Search, Trash2, UploadCloud, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";
import {
  GenderCategory,
  Product,
  ProductVariant,
  ScentFamily,
} from "@/lib/types";

export default function AdminProductsPage() {
  const {
    isAdmin,
    permissions,
    products,
    toggleProductActive,
    saveProduct,
    deleteProduct,
    uploadImage,
    showToast,
  } = useAdminState();

  const canManage = isAdmin || permissions.canManageProducts;
  const showPrices = isAdmin || permissions.canViewPrices;

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("AMIN Signature");
  const [category, setCategory] = useState<GenderCategory>("Oud");
  const [scentFamily, setScentFamily] = useState<ScentFamily>("Oud & Woody");
  const [concentration, setConcentration] = useState("Eau de Parfum");
  const [image, setImage] = useState("");
  const [description, setDescription] = useState("");
  const [variants, setVariants] = useState<ProductVariant[]>([]);

  if (!canManage) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Products Management Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Product management is hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.category.toLowerCase().includes(query.toLowerCase()) ||
      p.variants.some((v) => v.sku.toLowerCase().includes(query.toLowerCase()))
  );

  const openNew = () => {
    if (!showPrices) {
      showToast("Price visibility must be enabled to create new products.");
      return;
    }
    setIsNew(true);
    setEditingId(null);
    setName("");
    setBrand("AMIN Signature");
    setCategory("Oud");
    setScentFamily("Oud & Woody");
    setConcentration("Eau de Parfum");
    setImage("");
    setDescription("");
    setVariants([
      {
        id: `var-${Date.now()}-1`,
        productId: "new",
        mlSize: "50ml",
        price: 2499,
        mrp: 2899,
        stock: 20,
        sku: `AMN-NEW-${Math.floor(100 + Math.random() * 899)}`,
        lowStockThreshold: 6,
      },
    ]);
    setModalOpen(true);
  };

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      canManage &&
      showPrices &&
      new URLSearchParams(window.location.search).get("new") === "1"
    ) {
      openNew();
      window.history.replaceState(null, "", "/products");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, showPrices]);

  const openEdit = (p: Product) => {
    setIsNew(false);
    setEditingId(p.id);
    setName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setScentFamily(p.scentFamily);
    setConcentration(p.concentration);
    setImage(p.images[0] ?? "");
    setDescription(p.description);
    setVariants(p.variants);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
      showToast("Product photo uploaded.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const addVariantRow = () => {
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${prev.length + 1}`,
        productId: editingId ?? "prod",
        mlSize: "100ml",
        price: showPrices ? 3999 : null,
        stock: 15,
        sku: `AMN-VAR-${Math.floor(100 + Math.random() * 899)}`,
        lowStockThreshold: 6,
      },
    ]);
  };

  const updateVariantField = (
    idx: number,
    field: keyof ProductVariant,
    value: string | number
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || variants.length === 0) return;
    const existing = products.find((p) => p.id === editingId);
    const nextProduct: Product = {
      id: editingId ?? `prod-${Date.now()}`,
      slug:
        existing?.slug ??
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
      name: name.trim(),
      brand: brand.trim(),
      category,
      tags: existing?.tags ?? [category],
      scentFamily,
      concentration,
      badge: existing?.badge ?? null,
      rating: existing?.rating ?? 4.8,
      reviewCount: existing?.reviewCount ?? 0,
      description:
        description.trim() || "Handcrafted luxury fragrance from AMIN Perfumes.",
      story: existing?.story ?? "",
      images: image.trim() ? [image.trim()] : [],
      topNotes: existing?.topNotes ?? ["Saffron", "Bergamot"],
      heartNotes: existing?.heartNotes ?? ["Aged Oud", "Taif Rose"],
      baseNotes: existing?.baseNotes ?? ["Amber", "Sandalwood"],
      longevity: existing?.longevity ?? "10-14 Hours",
      sillage: existing?.sillage ?? "Strong",
      isActive: existing?.isActive ?? true,
      isFeatured: existing?.isFeatured ?? false,
      isNewArrival: existing?.isNewArrival ?? true,
      variants,
    };
    await saveProduct(nextProduct, isNew);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Products &amp; ML Variants
          </h1>
          <p className="text-xs text-neutral-500">
            Synced live across Website Storefront &amp; Counter Billing.
          </p>
        </div>
        {showPrices && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 bg-[#0E0E10] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
          >
            <Plus className="h-4 w-4" /> Add New Perfume
          </button>
        )}
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-[#E8E2D7] bg-white px-4 py-3">
        <Search className="h-4 w-4 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search perfume name, category, or SKU..."
          className="w-full text-sm outline-none"
        />
      </div>

      {/* Mobile Product Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((p) => {
          const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
          return (
            <div
              key={p.id}
              className="space-y-3 rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {p.images[0] ? (
                    <img
                      src={p.images[0]}
                      alt={p.name}
                      className="h-12 w-12 shrink-0 rounded-md border border-[#E8E2D7] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#E8E2D7] bg-[#FAF8F4] text-neutral-400">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-[#141414]">{p.name}</p>
                    <p className="text-[11px] text-neutral-500">
                      {p.category} • {totalStock} units
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleProductActive(p.id)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                    p.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {p.isActive ? "Active" : "Hidden"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {p.variants.map((v) => (
                  <span
                    key={v.id}
                    className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2 py-0.5 text-[11px]"
                  >
                    {v.mlSize}
                    {showPrices ? ` • ${formatINR(v.price)}` : ""} ({v.stock})
                  </span>
                ))}
              </div>
              <div className="flex gap-2 border-t border-[#F4EFE6] pt-2.5">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#E8E2D7] py-1.5 font-semibold"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(p)}
                  className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-4 py-3">Perfume</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">
                ML Variants {showPrices ? "& Prices" : "& SKUs"}
              </th>
              <th className="px-4 py-3">Total Stock</th>
              <th className="px-4 py-3">Visibility</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFE6]">
            {filtered.map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-[#FAF8F4]/60">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      {p.images[0] ? (
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          className="h-12 w-12 rounded-md object-cover border border-[#E8E2D7]"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-md border border-[#E8E2D7] bg-[#FAF8F4] text-neutral-400">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <p className="font-semibold text-[#141414]">{p.name}</p>
                        <p className="text-[11px] text-neutral-500">
                          {p.concentration} • {p.scentFamily}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">{p.category}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {p.variants.map((v) => (
                        <span
                          key={v.id}
                          className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2 py-0.5 text-[11px]"
                        >
                          {v.mlSize}
                          {showPrices ? ` • ${formatINR(v.price)}` : ""} (
                          {v.stock})
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-semibold">
                    {totalStock} units
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => void toggleProductActive(p.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        p.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {p.isActive ? "Active" : "Hidden"}
                    </button>
                  </td>
                  <td className="space-x-2 px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-2xl font-semibold">
                {isNew ? "Add New Perfume" : "Edit Perfume"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Perfume Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as GenderCategory)
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    {[
                      "Oud",
                      "Attar",
                      "Men",
                      "Women",
                      "Unisex",
                      "Bakhoor",
                      "Gift Sets",
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Scent Family
                  </label>
                  <select
                    value={scentFamily}
                    onChange={(e) =>
                      setScentFamily(e.target.value as ScentFamily)
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    {[
                      "Oud & Woody",
                      "Floral & Rose",
                      "Amber & Spicy",
                      "Fresh & Aquatic",
                      "Musk & Oriental",
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Concentration
                  </label>
                  <input
                    value={concentration}
                    onChange={(e) => setConcentration(e.target.value)}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Product Image (Upload Photo or Image URL)
                </label>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="Upload an image or paste image URL..."
                    className="flex-1 border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2 font-semibold hover:border-[#B88933]">
                    <Camera className="h-4 w-4 text-[#B88933]" />
                    {uploading ? "Uploading..." : "Camera / Gallery"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>
                {image.trim() && (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={image.trim()}
                      alt="Product preview"
                      className="h-14 w-14 rounded-md border border-[#E8E2D7] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImage("")}
                      className="text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      Remove image
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full border border-[#E8E2D7] p-2.5 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    ML Variants
                  </label>
                  <button
                    type="button"
                    onClick={addVariantRow}
                    className="text-xs font-semibold text-[#B88933] hover:underline"
                  >
                    + Add Variant
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {variants.map((v, idx) => (
                    <div
                      key={v.id}
                      className="grid grid-cols-5 items-center gap-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-2"
                    >
                      <input
                        value={v.mlSize}
                        onChange={(e) =>
                          updateVariantField(idx, "mlSize", e.target.value)
                        }
                        placeholder="ML"
                        className="border border-[#E8E2D7] bg-white px-2 py-1.5"
                      />
                      {showPrices ? (
                        <input
                          type="number"
                          value={v.price ?? 0}
                          onChange={(e) =>
                            updateVariantField(
                              idx,
                              "price",
                              Number(e.target.value)
                            )
                          }
                          placeholder="Price ₹"
                          className="border border-[#E8E2D7] bg-white px-2 py-1.5"
                        />
                      ) : (
                        <span className="text-[11px] text-neutral-400">
                          Price Hidden
                        </span>
                      )}
                      <input
                        type="number"
                        value={v.stock}
                        onChange={(e) =>
                          updateVariantField(
                            idx,
                            "stock",
                            Number(e.target.value)
                          )
                        }
                        placeholder="Stock"
                        className="border border-[#E8E2D7] bg-white px-2 py-1.5"
                      />
                      <input
                        value={v.sku}
                        onChange={(e) =>
                          updateVariantField(idx, "sku", e.target.value)
                        }
                        placeholder="SKU"
                        className="border border-[#E8E2D7] bg-white px-2 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVariants((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        disabled={variants.length <= 1}
                        className="justify-self-end text-neutral-400 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-[#E8E2D7] px-5 py-2.5 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#0E0E10] px-6 py-2.5 font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-xs shadow-2xl">
            <h2 className="font-serif text-xl font-semibold">
              Delete Product?
            </h2>
            <p className="text-neutral-600">
              Remove <strong>{confirmDelete.name}</strong> from your live catalog?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="border border-[#E8E2D7] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProduct(confirmDelete.id);
                  setConfirmDelete(null);
                }}
                className="bg-red-600 px-4 py-2 font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

