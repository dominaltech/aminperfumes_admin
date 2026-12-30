"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  Gift,
  ImagePlus,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ImageCropperModal } from "@/components/ImageCropperModal";
import { apiFetch } from "@/lib/api";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";
import type { Product, ProductVariant } from "@/lib/types";

interface DiscoveryBuyerRow {
  id: string;
  name: string;
  phone: string;
  discoveryRewardUnlocked: boolean;
  discoveryRewardRedeemed: boolean;
  discoveryRewardUnlockedAt: string | null;
  discoveryRewardRedeemedAt: string | null;
}

interface DiscoveryStatsResponse {
  unlockedCount: number;
  redeemedCount: number;
  buyers: DiscoveryBuyerRow[];
  migrationRequired?: boolean;
}

export default function AdminDiscoverySetPage() {
  const {
    isAdmin,
    permissions,
    products,
    settings,
    saveProduct,
    toggleProductActive,
    deleteProduct,
    uploadImage,
    updateSettings,
    showToast,
  } = useAdminState();

  const canManage = isAdmin || permissions.canManageProducts;
  const showPrices = isAdmin || permissions.canViewPrices;

  // Reward rule configuration state
  const [rewardEnabled, setRewardEnabled] = useState<boolean>(
    settings?.discoveryRewardEnabled ?? true
  );
  const [rewardType, setRewardType] = useState<"FLAT" | "PERCENT">(
    settings?.discoveryRewardType === "PERCENT" ? "PERCENT" : "FLAT"
  );
  const [rewardValue, setRewardValue] = useState<number>(
    settings?.discoveryRewardValue ?? 499
  );
  const [savingRule, setSavingRule] = useState(false);

  // Buyer stats from Supabase
  const [stats, setStats] = useState<DiscoveryStatsResponse | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("Discovery set");
  const [packLabel, setPackLabel] = useState("1 pc");
  const [price, setPrice] = useState<number>(499);
  const [mrp, setMrp] = useState<string>("999");
  const [stock, setStock] = useState<number>(50);
  const [sku, setSku] = useState<string>("AMN-DISC-01");
  const [description, setDescription] = useState(
    "Curated AMIN Perfumes discovery sampler set. Purchasing unlocks a one-time reward discount toward your next full-bottle perfume order."
  );
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [cropQueueFile, setCropQueueFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setRewardEnabled(settings?.discoveryRewardEnabled ?? true);
    setRewardType(
      settings?.discoveryRewardType === "PERCENT" ? "PERCENT" : "FLAT"
    );
    setRewardValue(Number(settings?.discoveryRewardValue ?? 499));
  }, [
    settings?.discoveryRewardEnabled,
    settings?.discoveryRewardType,
    settings?.discoveryRewardValue,
  ]);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await apiFetch<DiscoveryStatsResponse>("/discovery-reward");
      setStats(data);
    } catch {
      // Ignore transient errors if unauthenticated or cold start
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const discoveryProducts = products.filter((p) => Boolean(p.isDiscoverySet));
  const legacyCandidates = products.filter(
    (p) => !p.isDiscoverySet && /discovery/i.test(p.name)
  );

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Number(rewardValue) || 0);
    const sanitizedValue =
      rewardType === "PERCENT" ? Math.min(100, numeric) : numeric;
    setSavingRule(true);
    try {
      await updateSettings({
        discoveryRewardEnabled: rewardEnabled,
        discoveryRewardType: rewardType,
        discoveryRewardValue: sanitizedValue,
      });
      setRewardValue(sanitizedValue);
      showToast("Discovery Set repeat-buyer reward saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save rule");
    } finally {
      setSavingRule(false);
    }
  };

  const handleMoveLegacyProduct = async (product: Product) => {
    setMovingId(product.id);
    try {
      await saveProduct(
        {
          ...product,
          isDiscoverySet: true,
          isSingleVariant: true,
        },
        false
      );
      showToast(`"${product.name}" moved to Discovery Set section.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to link product");
    } finally {
      setMovingId(null);
    }
  };

  const openNew = () => {
    setIsNew(true);
    setEditingId(null);
    setName("Discovery set");
    setPackLabel("1 pc");
    setPrice(499);
    setMrp("999");
    setStock(50);
    setSku(`AMN-DISC-${Math.floor(10 + Math.random() * 89)}`);
    setDescription(
      "Curated AMIN Perfumes discovery sampler set. Purchasing unlocks a one-time reward discount toward your next full-bottle perfume order."
    );
    setImages([]);
    setImageUrlInput("");
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    const primary = p.variants[0];
    setIsNew(false);
    setEditingId(p.id);
    setName(p.name);
    setPackLabel(primary?.mlSize || "1 pc");
    setPrice(Number(primary?.price ?? 499));
    setMrp(primary?.mrp != null ? String(primary.mrp) : "");
    setStock(Number(primary?.stock ?? 0));
    setSku(primary?.sku || "AMN-DISC-01");
    setDescription(p.description || "");
    setImages(Array.isArray(p.images) ? p.images.filter(Boolean) : []);
    setImageUrlInput("");
    setModalOpen(true);
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCropQueueFile(file);
  };

  const handleCropConfirmed = async (croppedFile: File) => {
    setCropQueueFile(null);
    setUploading(true);
    try {
      const url = await uploadImage(croppedFile);
      setImages((prev) => [...prev, url]);
      showToast("Discovery set photo cropped & uploaded.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Discovery set name is required.");
      return;
    }
    const existing = products.find((p) => p.id === editingId);
    const existingPrimary = existing?.variants[0];
    const cleanPrice = Math.max(0, Number(price) || 0);
    const cleanMrp =
      mrp.trim() && Number(mrp) > cleanPrice ? Number(mrp) : null;

    const primaryVariant: ProductVariant = {
      id: existingPrimary?.id ?? `var-disc-${Date.now()}`,
      productId: editingId ?? "new",
      mlSize: packLabel.trim() || "1 pc",
      price: showPrices ? cleanPrice : existingPrimary?.price ?? cleanPrice,
      mrp: showPrices ? cleanMrp : existingPrimary?.mrp ?? null,
      stock: Math.max(0, Math.floor(Number(stock) || 0)),
      sku: sku.trim() || `AMN-DISC-${Date.now().toString().slice(-4)}`,
      lowStockThreshold: existingPrimary?.lowStockThreshold ?? 5,
      weightGrams: existingPrimary?.weightGrams ?? null,
      lengthCm: existingPrimary?.lengthCm ?? null,
      breadthCm: existingPrimary?.breadthCm ?? null,
      heightCm: existingPrimary?.heightCm ?? null,
    };

    // Preserve extra variants if editing a multi-variant product, updating first
    const nextVariants =
      existing && existing.variants.length > 1
        ? [primaryVariant, ...existing.variants.slice(1)]
        : [primaryVariant];

    const payload: Product = {
      id: editingId ?? `prod-${Date.now()}`,
      slug:
        existing?.slug ??
        `${name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      brand: existing?.brand || "AMIN Perfumes",
      category: existing?.category || "Gift Sets",
      tags: Array.from(new Set([...(existing?.tags ?? []), "Gift Sets"])),
      scentFamily: existing?.scentFamily || "Oud & Woody",
      concentration: existing?.concentration || "Discovery Set",
      badge: existing?.badge ?? "BESTSELLER",
      rating: existing?.rating ?? 4.9,
      reviewCount: existing?.reviewCount ?? 0,
      description: description.trim() || "Discovery sampler set from AMIN Perfumes.",
      story: existing?.story ?? "",
      images: images.map((u) => u.trim()).filter(Boolean),
      topNotes: existing?.topNotes ?? ["Saffron", "Bergamot"],
      heartNotes: existing?.heartNotes ?? ["Taif Rose", "Oud"],
      baseNotes: existing?.baseNotes ?? ["Amber", "Musk"],
      longevity: existing?.longevity ?? "8-12 Hours",
      sillage: existing?.sillage ?? "Moderate to Strong",
      isActive: existing?.isActive ?? true,
      isFeatured: existing?.isFeatured ?? true,
      isNewArrival: existing?.isNewArrival ?? false,
      isSingleVariant: true,
      isDiscoverySet: true,
      showFreeDelivery: Boolean(existing?.showFreeDelivery),
      variants: nextVariants,
    };

    setSavingProduct(true);
    try {
      await saveProduct(payload, isNew);
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save Discovery Set");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteProduct(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (!canManage) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center">
        <p className="text-sm font-semibold text-neutral-700">
          You do not have permission to manage the Discovery Set section.
        </p>
      </div>
    );
  }

  const readyToRedeemCount = Math.max(
    0,
    (stats?.unlockedCount ?? 0) - (stats?.redeemedCount ?? 0)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6B166]/50 bg-[#FBF7EE] px-3 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#8A641B]">
            <Gift className="h-3 w-3" /> Special Customer Acquisition Offer
          </span>
          <h1 className="mt-2 font-serif text-2xl font-semibold sm:text-3xl">
            Discovery Set &amp; Next-Order Reward
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Customers who buy a Discovery Set using their phone account automatically unlock a one-time discount on their next full perfume order.
          </p>
        </div>
        {showPrices && (
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
          >
            <Plus className="h-4 w-4" /> Upload Discovery Set
          </button>
        )}
      </div>

      {stats?.migrationRequired && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-bold">Database migration pending (026_free_delivery_and_discovery_reward.sql)</p>
          <p className="mt-1">
            Run migration <code className="font-mono">026</code> in Supabase SQL Editor so Discovery Set flagging and one-time phone reward tracking persist in the database.
          </p>
        </div>
      )}

      {/* Legacy Existing Discovery Set Auto-Detection Banner */}
      {legacyCandidates.length > 0 && (
        <div className="rounded-xl border border-[#D6B166]/60 bg-[#FBF7EE] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A641B]">
                <Sparkles className="h-3.5 w-3.5" /> Existing Discovery Set Found in Products
              </p>
              <p className="text-xs text-neutral-700">
                Move{" "}
                {legacyCandidates.map((c) => `"${c.name}"`).join(", ")} into this dedicated Discovery Set section so buying it unlocks the one-time buyer reward.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {legacyCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  disabled={movingId === cand.id}
                  onClick={() => void handleMoveLegacyProduct(cand)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-3.5 py-2 text-xs font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
                >
                  {movingId === cand.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" />
                  )}
                  Link &ldquo;{cand.name}&rdquo; Here
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Section 1: One-Time Next-Order Discount Rule */}
      <div className="grid gap-5 lg:grid-cols-5">
        <form
          onSubmit={handleSaveRule}
          className="space-y-4 rounded-xl border border-[#E8E2D7] bg-white p-5 lg:col-span-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D7] pb-3">
            <div>
              <h2 className="font-serif text-lg font-semibold">
                Repeat-Buyer Next-Order Discount
              </h2>
              <p className="text-[11px] text-neutral-500">
                Strict one-time redemption locked to a single customer phone number.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={rewardEnabled}
                onChange={(e) => setRewardEnabled(e.target.checked)}
                className="accent-[#0E0E10]"
              />
              <span>{rewardEnabled ? "Reward Active" : "Reward Paused"}</span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                Discount Format
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRewardType("FLAT")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    rewardType === "FLAT"
                      ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                      : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-700"
                  }`}
                >
                  Flat Amount (₹)
                </button>
                <button
                  type="button"
                  onClick={() => setRewardType("PERCENT")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    rewardType === "PERCENT"
                      ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                      : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-700"
                  }`}
                >
                  Percentage (%)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                {rewardType === "PERCENT"
                  ? "Discount Percentage (%)"
                  : "Flat Discount Amount (₹)"}
              </label>
              <input
                type="number"
                min={0}
                max={rewardType === "PERCENT" ? 100 : 50000}
                step="1"
                value={rewardValue}
                onChange={(e) => setRewardValue(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm font-semibold focus:border-[#B88933] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3 text-[11px] text-neutral-700 space-y-1">
            <p className="font-semibold text-[#0E0E10]">How this rule works automatically:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>
                Customer signs in with their 10-digit phone number and buys a Discovery Set product below.
              </li>
              <li>
                Once their order succeeds (COD placed or Cashfree paid), their phone number unlocks{" "}
                <strong>
                  1 one-time{" "}
                  {rewardType === "PERCENT"
                    ? `${rewardValue}%`
                    : formatINR(rewardValue)}
                </strong>{" "}
                reward.
              </li>
              <li>
                When they come back and add any regular perfume to cart/checkout, the discount is applied automatically and clearly shown below checkout totals.
              </li>
              <li>
                Once used on a completed order, it is marked redeemed and cannot be used a second time on that phone number.
              </li>
            </ul>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingRule}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
            >
              {savingRule ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Reward Rule
            </button>
          </div>
        </form>

        {/* Reward Tracking Stats */}
        <div className="space-y-4 rounded-xl border border-[#E8E2D7] bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
            <h2 className="font-serif text-lg font-semibold">
              Phone Reward Ledger
            </h2>
            <button
              type="button"
              onClick={() => void loadStats()}
              className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1 text-[11px] font-medium hover:border-[#B88933]"
            >
              <RefreshCw
                className={`h-3 w-3 ${loadingStats ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                Unlocked
              </p>
              <p className="mt-1 font-serif text-xl font-bold text-[#0E0E10]">
                {stats?.unlockedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-emerald-700">
                Ready
              </p>
              <p className="mt-1 font-serif text-xl font-bold text-emerald-800">
                {readyToRedeemCount}
              </p>
            </div>
            <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-2.5">
              <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                Redeemed
              </p>
              <p className="mt-1 font-serif text-xl font-bold text-neutral-700">
                {stats?.redeemedCount ?? 0}
              </p>
            </div>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {!stats || stats.buyers.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E8E2D7] py-6 text-center text-xs text-neutral-500">
                <Users className="mb-1.5 h-5 w-5 text-neutral-400" />
                No Discovery Set rewards unlocked yet.
              </div>
            ) : (
              stats.buyers.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0E0E10]">
                      {b.name}
                    </p>
                    <p className="flex items-center gap-1 font-mono text-[11px] text-neutral-500">
                      <Phone className="h-3 w-3" /> {b.phone}
                    </p>
                  </div>
                  {b.discoveryRewardRedeemed ? (
                    <span className="shrink-0 rounded-full bg-neutral-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-neutral-700">
                      Redeemed Once
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Ready
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Discovery Set Products List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">
            Discovery Set Catalog ({discoveryProducts.length})
          </h2>
          <p className="text-xs text-neutral-500">
            Shown normally on the website catalog; excluded from regular Products list.
          </p>
        </div>

        {discoveryProducts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E8E2D7] bg-white p-10 text-center">
            <Gift className="mx-auto h-9 w-9 text-[#B88933]" />
            <p className="mt-3 font-serif text-lg font-semibold">
              No Discovery Set Uploaded Yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-neutral-500">
              Upload your ₹499 Discovery Set here (or link an existing Discovery set above) so customers see it on the website and unlock their one-time next-order reward automatically.
            </p>
            {showPrices && (
              <button
                type="button"
                onClick={openNew}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
              >
                <Plus className="h-4 w-4" /> Upload Discovery Set
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {discoveryProducts.map((p) => {
              const primary = p.variants[0];
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-[#E8E2D7] bg-white p-4 shadow-sm"
                >
                  <div className="flex gap-4">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-[#E8E2D7] bg-[#F5F1EA]">
                      {p.images[0] ? (
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-neutral-400">
                          <Gift className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-[#FBF7EE] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8A641B]">
                            Discovery Set
                          </span>
                          <h3 className="mt-1 font-serif text-lg font-semibold text-[#0E0E10]">
                            {p.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => void toggleProductActive(p.id)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            p.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {p.isActive ? "Active" : "Hidden"}
                        </button>
                      </div>
                      <p className="text-xs text-neutral-500 line-clamp-2">
                        {p.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                        {showPrices && primary?.price != null && (
                          <span className="font-bold text-[#0E0E10]">
                            {formatINR(primary.price)}
                          </span>
                        )}
                        {primary?.mrp != null && (
                          <span className="text-neutral-400 line-through">
                            {formatINR(primary.mrp)}
                          </span>
                        )}
                        <span className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2 py-0.5 text-[11px]">
                          {primary?.mlSize || "1 pc"}
                        </span>
                        <span className="text-neutral-600">
                          Stock: <strong>{totalStock}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-[#E8E2D7] pt-3 text-xs">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit Discovery Set
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Discovery Set Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                {isNew ? "Upload Discovery Set" : "Edit Discovery Set"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Product Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Discovery set"
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm focus:border-[#B88933] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Pack Size / Label *
                  </label>
                  <input
                    required
                    value={packLabel}
                    onChange={(e) => setPackLabel(e.target.value)}
                    placeholder="1 pc / 6 x 5ml"
                    className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 focus:border-[#B88933] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    SKU *
                  </label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 font-mono focus:border-[#B88933] focus:outline-none"
                  />
                </div>
              </div>

              {showPrices && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="font-semibold uppercase tracking-wider text-neutral-600">
                      Selling Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 font-semibold focus:border-[#B88933] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-semibold uppercase tracking-wider text-neutral-600">
                      MRP (₹ optional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mrp}
                      onChange={(e) => setMrp(e.target.value)}
                      placeholder="999"
                      className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 focus:border-[#B88933] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-semibold uppercase tracking-wider text-neutral-600">
                      Stock Units *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={stock}
                      onChange={(e) => setStock(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 focus:border-[#B88933] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Product Images with Cropping */}
              <div className="space-y-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold uppercase tracking-wider text-neutral-700">
                    Images ({images.length})
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-1.5 text-[11px] font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white">
                    {uploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    {uploading ? "Uploading..." : "Upload & Crop Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                </div>

                {images.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#E8E2D7] bg-white"
                      >
                        <img
                          src={url}
                          alt={`Discovery ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white"
                          title="Remove image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste CDN / image URL..."
                    className="flex-1 rounded-lg border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs focus:border-[#B88933] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = imageUrlInput.trim();
                      if (!trimmed) return;
                      setImages((prev) => [...prev, trimmed]);
                      setImageUrlInput("");
                    }}
                    className="rounded-lg border border-[#E8E2D7] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#B88933]"
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-xs focus:border-[#B88933] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E8E2D7] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#E8E2D7] px-4 py-2 font-semibold text-neutral-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-5 py-2 font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
                >
                  {savingProduct ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Discovery Set
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="font-serif text-lg font-semibold">
              Delete Discovery Set?
            </h3>
            <p className="mt-2 text-xs text-neutral-600">
              Remove <strong>{confirmDelete.name}</strong> from the storefront catalog?
            </p>
            <div className="mt-4 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-[#E8E2D7] px-3.5 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Cropper Modal */}
      <ImageCropperModal
        file={cropQueueFile}
        title="Crop Discovery Set Photo"
        defaultAspect="1:1"
        onCancel={() => setCropQueueFile(null)}
        onConfirm={(croppedFile) => void handleCropConfirmed(croppedFile)}
      />
    </div>
  );
}
