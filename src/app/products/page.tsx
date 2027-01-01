"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Edit3,
  Image as ImageIcon,
  Lock,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { ImageCropperModal } from "@/components/ImageCropperModal";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";
import {
  DEFAULT_TOP_NOTE_OPTIONS,
  LONGEVITY_OPTIONS,
  SILLAGE_OPTIONS,
} from "@/lib/fragrance-options";
import {
  GenderCategory,
  Product,
  ProductVariant,
  ScentFamily,
} from "@/lib/types";

const FALLBACK_CATEGORIES: GenderCategory[] = [
  "Oud",
  "Attar",
  "Men",
  "Women",
  "Perfumes",
  "Bakhoor",
  "Gift Sets",
  "Items",
  "Accessories",
];

const SCENT_FAMILIES: ScentFamily[] = [
  "Oud & Woody",
  "Floral & Rose",
  "Amber & Spicy",
  "Fresh & Aquatic",
  "Musk & Oriental",
];

const CONCENTRATIONS = [
  "Eau de Parfum",
  "Extrait de Parfum",
  "Concentrated Attar Oil",
  "Pure Oud Oil",
  "Bakhoor / Incense",
  "Gift Set",
  "Individual Item",
  "Spray Bottle / Accessory",
];

type ProductKind = "PERFUME" | "ATTAR" | "ITEM";

export default function AdminProductsPage() {
  const {
    isAdmin,
    permissions,
    products,
    settings,
    toggleProductActive,
    saveProduct,
    deleteProduct,
    uploadImage,
    updateSettings,
    showToast,
  } = useAdminState();

  const canManage = isAdmin || permissions.canManageProducts;
  const showPrices = isAdmin || permissions.canViewPrices;

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [kind, setKind] = useState<ProductKind>("PERFUME");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("AMIN Signature");
  const [category, setCategory] = useState<GenderCategory>("Oud");
  const [scentFamily, setScentFamily] = useState<ScentFamily>("Oud & Woody");
  const [concentration, setConcentration] = useState("Eau de Parfum");
  const [badge, setBadge] = useState<Product["badge"]>(null);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [isSingleVariant, setIsSingleVariant] = useState(false);
  const [showFreeDelivery, setShowFreeDelivery] = useState(false);
  const [showOnWebsite, setShowOnWebsite] = useState(true);
  const [topNotes, setTopNotes] = useState<string[]>(["Saffron", "Bergamot"]);
  const [topNotesDropdownOpen, setTopNotesDropdownOpen] = useState(false);
  const [noteSearch, setNoteSearch] = useState("");
  const [newDropdownNote, setNewDropdownNote] = useState("");
  const [customNoteInput, setCustomNoteInput] = useState("");
  const [savingNotesLib, setSavingNotesLib] = useState(false);
  const [longevity, setLongevity] = useState("10-14 Hours");
  const [sillage, setSillage] = useState("Strong");
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [cropQueueFile, setCropQueueFile] = useState<File | null>(null);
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

  const categoryOptions = useMemo(() => {
    const configured =
      Array.isArray(settings?.categoryConfig) &&
      settings.categoryConfig.length > 0
        ? settings.categoryConfig
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((c) => c.slug)
        : FALLBACK_CATEGORIES;
    const extras = products
      .map((p) => p.category)
      .filter((c) => c && !configured.includes(c));
    return Array.from(new Set([...configured, ...extras]));
  }, [settings?.categoryConfig, products]);

  const topNoteLibrary = useMemo(() => {
    const saved = Array.isArray(settings?.topNoteOptions)
      ? settings.topNoteOptions
      : [];
    const base = saved.length > 0 ? saved : DEFAULT_TOP_NOTE_OPTIONS;
    return Array.from(new Set(base.map((n) => n.trim()).filter(Boolean)));
  }, [settings?.topNoteOptions]);

  const discoveryCount = products.filter((p) => Boolean(p.isDiscoverySet)).length;

  const filtered = products.filter((p) => {
    if (p.isDiscoverySet) return false;
    if (catFilter !== "ALL" && p.category !== catFilter) return false;
    if (
      query.trim() &&
      !p.name.toLowerCase().includes(query.toLowerCase()) &&
      !p.category.toLowerCase().includes(query.toLowerCase()) &&
      !p.variants.some((v) => v.sku.toLowerCase().includes(query.toLowerCase()))
    ) {
      return false;
    }
    return true;
  });

  const applyKindPreset = (nextKind: ProductKind) => {
    setKind(nextKind);
    const rand = Math.floor(100 + Math.random() * 899);
    if (nextKind === "PERFUME") {
      const perfumeCat =
        categoryOptions.find((c) => /^perfumes?$/i.test(c)) ??
        categoryOptions.find((c) => c === "Men") ??
        "Perfumes";
      setCategory(perfumeCat);
      setConcentration("Eau de Parfum");
      setShowFreeDelivery(true);
      if (isNew) {
        setVariants([
          {
            id: `var-${Date.now()}-1`,
            productId: "new",
            mlSize: "50ml",
            price: 1499,
            mrp: 1799,
            stock: 15,
            sku: `AMN-EDP-${rand}`,
            lowStockThreshold: 5,
          },
          {
            id: `var-${Date.now()}-2`,
            productId: "new",
            mlSize: "100ml",
            price: 2499,
            mrp: 2999,
            stock: 10,
            sku: `AMN-EDP-${rand + 1}`,
            lowStockThreshold: 5,
          },
        ]);
      }
    } else if (nextKind === "ATTAR") {
      setCategory("Attar");
      setConcentration("Concentrated Attar Oil");
      if (isNew) {
        setShowFreeDelivery(false);
        setVariants([
          {
            id: `var-${Date.now()}-1`,
            productId: "new",
            mlSize: "3ml",
            price: 299,
            mrp: 399,
            stock: 20,
            sku: `AMN-ATT-${rand}-3`,
            lowStockThreshold: 6,
          },
          {
            id: `var-${Date.now()}-2`,
            productId: "new",
            mlSize: "6ml",
            price: 549,
            mrp: 699,
            stock: 20,
            sku: `AMN-ATT-${rand}-6`,
            lowStockThreshold: 6,
          },
          {
            id: `var-${Date.now()}-3`,
            productId: "new",
            mlSize: "12ml",
            price: 999,
            mrp: 1299,
            stock: 15,
            sku: `AMN-ATT-${rand}-12`,
            lowStockThreshold: 5,
          },
        ]);
      }
    } else {
      setCategory("Items");
      setConcentration("Individual Item");
      if (isNew) {
        setShowFreeDelivery(false);
        setVariants([
          {
            id: `var-${Date.now()}-1`,
            productId: "new",
            mlSize: "1 Piece",
            price: 499,
            mrp: 599,
            stock: 20,
            sku: `AMN-ITM-${rand}`,
            lowStockThreshold: 5,
          },
        ]);
      }
    }
  };

  const openNew = () => {
    if (!showPrices) {
      showToast(
        "Price visibility is disabled for Manager logins in Admin Settings."
      );
      return;
    }
    setIsNew(true);
    setEditingId(null);
    setName("");
    setBrand("AMIN Signature");
    setScentFamily("Oud & Woody");
    setBadge(null);
    setIsFeatured(false);
    setIsNewArrival(true);
    setIsSingleVariant(false);
    const defaultPerfumeCat =
      categoryOptions.find((c) => /^perfumes?$/i.test(c)) ?? "Perfumes";
    setShowFreeDelivery(true);
    setShowOnWebsite(true);
    setTopNotes(["Saffron", "Bergamot"]);
    setTopNotesDropdownOpen(false);
    setNoteSearch("");
    setNewDropdownNote("");
    setCustomNoteInput("");
    setLongevity("10-14 Hours");
    setSillage("Strong");
    setImages([]);
    setImageUrlInput("");
    setDescription("");
    setKind("PERFUME");
    setCategory(defaultPerfumeCat);
    setConcentration("Eau de Parfum");
    setVariants([
      {
        id: `var-${Date.now()}-1`,
        productId: "new",
        mlSize: "50ml",
        price: 1499,
        mrp: 1799,
        stock: 20,
        sku: `AMN-NEW-${Math.floor(100 + Math.random() * 899)}`,
        lowStockThreshold: 6,
      },
    ]);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setIsNew(false);
    setEditingId(p.id);
    setName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setScentFamily(p.scentFamily);
    setConcentration(p.concentration);
    setBadge(p.badge ?? null);
    setIsFeatured(Boolean(p.isFeatured));
    setIsNewArrival(Boolean(p.isNewArrival));
    setIsSingleVariant(Boolean(p.isSingleVariant));
    setShowFreeDelivery(
      p.showFreeDelivery !== undefined
        ? Boolean(p.showFreeDelivery)
        : /^perfumes?$/i.test(p.category.trim())
    );
    setShowOnWebsite(
      p.showOnWebsite !== undefined
        ? Boolean(p.showOnWebsite)
        : Boolean(p.isActive)
    );
    setTopNotes(
      Array.isArray(p.topNotes) && p.topNotes.length > 0
        ? p.topNotes
        : ["Saffron", "Bergamot"]
    );
    setTopNotesDropdownOpen(false);
    setNoteSearch("");
    setNewDropdownNote("");
    setCustomNoteInput("");
    setLongevity(p.longevity || "10-14 Hours");
    setSillage(p.sillage || "Strong");
    setImages(Array.isArray(p.images) ? p.images.filter(Boolean) : []);
    setImageUrlInput("");
    setDescription(p.description);
    if (p.category === "Attar" || /attar|oil/i.test(p.concentration)) {
      setKind("ATTAR");
    } else if (
      ["Items", "Accessories", "Bakhoor", "Gift Sets"].includes(p.category) ||
      /item|bakhoor|gift|accessory/i.test(p.concentration)
    ) {
      setKind("ITEM");
    } else {
      setKind("PERFUME");
    }
    setVariants(p.variants.map((v) => ({ ...v })));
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
      showToast("Product photo cropped & uploaded.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const toggleTopNote = (note: string) => {
    setTopNotes((prev) =>
      prev.some((n) => n.toLowerCase() === note.toLowerCase())
        ? prev.filter((n) => n.toLowerCase() !== note.toLowerCase())
        : [...prev, note]
    );
  };

  const handleAddNoteToDropdownLibrary = async () => {
    const clean = newDropdownNote.trim();
    if (!clean) return;
    const exists = topNoteLibrary.some(
      (n) => n.toLowerCase() === clean.toLowerCase()
    );
    const nextLibrary = exists ? topNoteLibrary : [...topNoteLibrary, clean];
    setSavingNotesLib(true);
    try {
      if (!exists) {
        await updateSettings({ topNoteOptions: nextLibrary });
      }
      setTopNotes((prev) =>
        prev.some((n) => n.toLowerCase() === clean.toLowerCase())
          ? prev
          : [...prev, clean]
      );
      setNewDropdownNote("");
      showToast(`"${clean}" saved to Top Notes dropdown.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save note");
    } finally {
      setSavingNotesLib(false);
    }
  };

  const handleDeleteNoteFromDropdown = async (note: string) => {
    const nextLibrary = topNoteLibrary.filter(
      (n) => n.toLowerCase() !== note.toLowerCase()
    );
    if (nextLibrary.length === 0) {
      showToast("Keep at least one note option in the dropdown.");
      return;
    }
    setSavingNotesLib(true);
    try {
      await updateSettings({ topNoteOptions: nextLibrary });
      showToast(`Removed "${note}" from dropdown options.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete note");
    } finally {
      setSavingNotesLib(false);
    }
  };

  const handleAddCustomWrittenNote = () => {
    const pieces = customNoteInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (pieces.length === 0) return;
    setTopNotes((prev) => {
      const merged = [...prev];
      for (const piece of pieces) {
        if (!merged.some((n) => n.toLowerCase() === piece.toLowerCase())) {
          merged.push(piece);
        }
      }
      return merged;
    });
    setCustomNoteInput("");
  };

  const addVariantRow = () => {
    setVariants((prev) => [
      ...prev,
      {
        id: `var-${Date.now()}-${prev.length + 1}`,
        productId: editingId ?? "prod",
        mlSize: kind === "ITEM" ? "1 Pack" : kind === "ATTAR" ? "12ml" : "100ml",
        price: showPrices ? 999 : null,
        mrp: showPrices ? 1199 : null,
        stock: 15,
        sku: `AMN-VAR-${Math.floor(100 + Math.random() * 899)}`,
        lowStockThreshold: 6,
      },
    ]);
  };

  const updateVariantField = (
    idx: number,
    field: keyof ProductVariant,
    value: string | number | null
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || variants.length === 0) {
      showToast("Product name and at least one size/price option are required.");
      return;
    }
    const cleanedVariants = variants.map((v, idx) => ({
      ...v,
      mlSize: v.mlSize.trim() || (kind === "ITEM" ? "1 Piece" : "Standard"),
      sku:
        v.sku.trim() ||
        `AMN-${Date.now().toString().slice(-4)}-${idx + 1}`,
      stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      price: showPrices ? Math.max(0, Number(v.price ?? 0) || 0) : v.price,
      mrp:
        showPrices && v.mrp != null && Number(v.mrp) > 0
          ? Number(v.mrp)
          : null,
      weightGrams:
        v.weightGrams != null && Number(v.weightGrams) > 0
          ? Math.round(Number(v.weightGrams))
          : null,
      lengthCm:
        v.lengthCm != null && Number(v.lengthCm) > 0 ? Number(v.lengthCm) : null,
      breadthCm:
        v.breadthCm != null && Number(v.breadthCm) > 0
          ? Number(v.breadthCm)
          : null,
      heightCm:
        v.heightCm != null && Number(v.heightCm) > 0 ? Number(v.heightCm) : null,
    }));

    const existing = products.find((p) => p.id === editingId);
    const nextProduct: Product = {
      id: editingId ?? `prod-${Date.now()}`,
      slug:
        existing?.slug ??
        `${name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      brand: brand.trim() || "AMIN Signature",
      category,
      tags: Array.from(new Set([...(existing?.tags ?? []), category])),
      scentFamily,
      concentration: concentration.trim() || "Eau de Parfum",
      badge: badge ?? null,
      rating: existing?.rating ?? 4.8,
      reviewCount: existing?.reviewCount ?? 0,
      description:
        description.trim() || "Handcrafted luxury fragrance from AMIN Perfumes.",
      story: existing?.story ?? "",
      images: images.map((u) => u.trim()).filter(Boolean),
      topNotes:
        topNotes.length > 0
          ? topNotes
          : ["Saffron", "Bergamot"],
      heartNotes: existing?.heartNotes ?? ["Aged Oud", "Taif Rose"],
      baseNotes: existing?.baseNotes ?? ["Amber", "Sandalwood"],
      longevity: longevity.trim() || "10-14 Hours",
      sillage: sillage.trim() || "Strong",
      isActive: existing?.isActive ?? true,
      isFeatured,
      isNewArrival,
      isSingleVariant,
      isDiscoverySet: Boolean(existing?.isDiscoverySet),
      showFreeDelivery,
      showOnWebsite,
      variants: cleanedVariants,
    };

    setSaving(true);
    try {
      await saveProduct(nextProduct, isNew);
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Products &amp; Pricing
          </h1>
          <p className="text-xs text-neutral-500">
            Synced live across Website Storefront &amp; Counter Billing.
          </p>
        </div>
        {showPrices && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/discovery-set"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B88933]/40 bg-[#FAF8F4] px-3.5 py-2.5 text-xs font-semibold text-[#8A641B] hover:border-[#B88933] hover:bg-[#F5EFE3]"
            >
              Discovery Set{discoveryCount > 0 ? ` (${discoveryCount})` : ""}
            </a>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
            >
              <Plus className="h-4 w-4" /> Add New Perfume / Item
            </button>
          </div>
        )}
      </div>

      {!showPrices && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Product prices are currently masked for Manager logins in Admin
          Settings (<strong>Show Product Prices, MRP &amp; Order/Bill Amounts</strong>).
          You can still edit product details, sizes, stock, and SKUs.
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-xl border border-[#E8E2D7] bg-white px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search perfume, item name, category, or SKU..."
            className="w-full text-sm outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["ALL", ...categoryOptions].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold uppercase sm:text-[11px] ${
                catFilter === cat
                  ? "bg-[#0E0E10] text-[#D6B166]"
                  : "border border-[#E8E2D7] bg-white text-neutral-600"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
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
                      {p.category} • {p.concentration} • {totalStock} units
                    </p>
                    {p.showFreeDelivery && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <Truck className="h-3 w-3" /> Free Delivery
                      </span>
                    )}
                    {p.showOnWebsite === false && (
                      <span className="mt-1 ml-1 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Hidden on Website
                      </span>
                    )}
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
                    {showPrices ? ` • ${formatINR(v.price)}` : ""} (Stock:{" "}
                    {v.stock})
                  </span>
                ))}
              </div>
              <div className="flex gap-2 border-t border-[#F4EFE6] pt-2.5">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#E8E2D7] py-1.5 font-semibold"
                >
                  <Edit3 className="h-3.5 w-3.5" />{" "}
                  {showPrices ? "Edit / Change Price" : "Edit Product"}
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
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">
                Sizes / Units {showPrices ? "& Prices" : "& SKUs"}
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
                          className="h-12 w-12 rounded-md border border-[#E8E2D7] object-cover"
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
                    <div className="flex flex-col items-start gap-1">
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
                      {p.showOnWebsite === false && (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Hidden on Website
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="space-x-2 px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />{" "}
                      {showPrices ? "Edit & Price" : "Edit"}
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

      {/* Add / Edit Perfume or Particular Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold sm:text-2xl">
                {isNew ? "Add New Perfume / Item" : "Edit Product & Prices"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4 text-xs">
              {/* Kind Selector (Perfume / Attar / Particular Item) */}
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Product Type / Kind
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {[
                    { id: "PERFUME" as const, label: "Perfume / EDP" },
                    { id: "ATTAR" as const, label: "Attar / Oil" },
                    { id: "ITEM" as const, label: "Particular Item / Set" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyKindPreset(opt.id)}
                      className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                        kind === opt.id
                          ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                          : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    {kind === "ITEM" ? "Item Name *" : "Perfume / Attar Name *"}
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      kind === "ITEM"
                        ? "e.g. Royal Bakhoor Burner or Travel Atomizer"
                        : "e.g. Royal Cambodi Oud"
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value as GenderCategory;
                      setCategory(nextCat);
                      if (isNew) {
                        setShowFreeDelivery(/^perfumes?$/i.test(nextCat.trim()));
                      }
                    }}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Type / Concentration
                  </label>
                  <select
                    value={
                      CONCENTRATIONS.includes(concentration)
                        ? concentration
                        : "__CUSTOM__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__CUSTOM__") {
                        setConcentration(e.target.value);
                      }
                    }}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    {CONCENTRATIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    {!CONCENTRATIONS.includes(concentration) && (
                      <option value="__CUSTOM__">{concentration}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Scent / Aroma Profile
                  </label>
                  <select
                    value={scentFamily}
                    onChange={(e) =>
                      setScentFamily(e.target.value as ScentFamily)
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    {SCENT_FAMILIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Brand / Collection
                  </label>
                  <input
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Display Badge (Optional)
                  </label>
                  <select
                    value={badge ?? ""}
                    onChange={(e) =>
                      setBadge(
                        (e.target.value || null) as Product["badge"]
                      )
                    }
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    <option value="BESTSELLER">BESTSELLER</option>
                    <option value="NEW">NEW</option>
                    <option value="PURE OUD">PURE OUD</option>
                    <option value="PURE OIL">PURE OIL</option>
                    <option value="LIMITED">LIMITED</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#B88933]"
                  />
                  Show in Bestsellers / Featured
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isNewArrival}
                    onChange={(e) => setIsNewArrival(e.target.checked)}
                    className="h-4 w-4 accent-[#B88933]"
                  />
                  Show in New Arrivals
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isSingleVariant}
                    onChange={(e) => setIsSingleVariant(e.target.checked)}
                    className="h-4 w-4 accent-[#B88933]"
                  />
                  Single Volume Display Only (No multi-ML switcher)
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border border-[#C5A059] bg-[#FAF8F4] px-2.5 py-1 text-[#141414]">
                  <input
                    type="checkbox"
                    checked={showOnWebsite}
                    onChange={(e) => setShowOnWebsite(e.target.checked)}
                    className="h-4 w-4 accent-[#B88933]"
                  />
                  <span className="font-semibold">Show on Website</span>
                </label>
                <label className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-emerald-900">
                  <input
                    type="checkbox"
                    checked={showFreeDelivery}
                    onChange={(e) => setShowFreeDelivery(e.target.checked)}
                    className="h-4 w-4 accent-emerald-700"
                  />
                  <Truck className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Show &ldquo;Free Delivery Across India&rdquo;</span>
                </label>
              </div>

              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Product Gallery Photos (Crop &amp; Slide Multiple Images)
                </label>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Paste image URL & click Add URL, or upload & crop..."
                    className="min-w-44 flex-1 border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                  {imageUrlInput.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages((prev) => [...prev, imageUrlInput.trim()]);
                        setImageUrlInput("");
                      }}
                      className="border border-[#B88933] bg-[#FAF8F4] px-3 py-2 font-semibold text-[#B88933]"
                    >
                      + Add URL
                    </button>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2 font-semibold hover:border-[#B88933]">
                    <Camera className="h-4 w-4 text-[#B88933]" />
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
                  <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {images.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-1.5"
                      >
                        <img
                          src={imgUrl}
                          alt={`Product ${idx + 1}`}
                          className="aspect-square w-full rounded object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute left-2.5 top-2.5 rounded bg-[#0E0E10]/85 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#D6B166]">
                            Primary
                          </span>
                        )}
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveImage(idx, -1)}
                              className="rounded border border-[#E8E2D7] bg-white p-1 disabled:opacity-30"
                              title="Move left"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === images.length - 1}
                              onClick={() => moveImage(idx, 1)}
                              className="rounded border border-[#E8E2D7] bg-white p-1 disabled:opacity-30"
                              title="Move right"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) =>
                                prev.filter((_, imgIdx) => imgIdx !== idx)
                              )
                            }
                            className="rounded border border-red-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-red-600 hover:bg-red-50"
                            title="Remove photo"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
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

              {/* Fragrance Notes & Performance (Top Notes Dropdown + Custom + Longevity + Sillage) */}
              <div className="space-y-3 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-semibold uppercase tracking-wider text-neutral-700">
                    Fragrance Notes &amp; Performance (Shown Below Buy Now)
                  </label>
                  <button
                    type="button"
                    onClick={() => setTopNotesDropdownOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded border border-[#B88933] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#141414] hover:bg-[#FBF7EE]"
                  >
                    Select Top Notes ({topNotes.length})
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        topNotesDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {/* Selected Top Notes Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {topNotes.length === 0 ? (
                    <span className="text-[11px] text-neutral-500">
                      No top notes selected yet — choose from dropdown or add custom note below.
                    </span>
                  ) : (
                    topNotes.map((note) => (
                      <span
                        key={note}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D6B166] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#141414]"
                      >
                        {note}
                        <button
                          type="button"
                          onClick={() => toggleTopNote(note)}
                          className="text-neutral-400 hover:text-red-600"
                          title="Remove note from product"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Expandable Top Notes Multi-Select & Library CRUD Dropdown */}
                {topNotesDropdownOpen && (
                  <div className="space-y-2.5 rounded-lg border border-[#E8E2D7] bg-white p-3 shadow-sm">
                    <div className="flex items-center gap-2">
                      <input
                        value={noteSearch}
                        onChange={(e) => setNoteSearch(e.target.value)}
                        placeholder="Search top notes (e.g. Saffron, Bergamot, Rose)..."
                        className="flex-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 text-xs focus:border-[#B88933] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setTopNotesDropdownOpen(false)}
                        className="rounded border border-[#E8E2D7] px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        Done
                      </button>
                    </div>

                    <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pr-1">
                      {topNoteLibrary
                        .filter((n) =>
                          n.toLowerCase().includes(noteSearch.trim().toLowerCase())
                        )
                        .map((noteOpt) => {
                          const selected = topNotes.some(
                            (n) => n.toLowerCase() === noteOpt.toLowerCase()
                          );
                          return (
                            <div
                              key={noteOpt}
                              className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] ${
                                selected
                                  ? "border-[#B88933] bg-[#FBF7EE]"
                                  : "border-[#F0EBE1] bg-white hover:bg-[#FAF8F4]"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleTopNote(noteOpt)}
                                className="flex flex-1 items-center gap-1.5 text-left font-medium text-[#141414]"
                              >
                                <span
                                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                                    selected
                                      ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                                      : "border-neutral-300"
                                  }`}
                                >
                                  {selected && <Check className="h-2.5 w-2.5" />}
                                </span>
                                <span className="truncate">{noteOpt}</span>
                              </button>
                              <button
                                type="button"
                                disabled={savingNotesLib}
                                onClick={() =>
                                  void handleDeleteNoteFromDropdown(noteOpt)
                                }
                                title="Delete note from dropdown library"
                                className="ml-1 rounded p-0.5 text-neutral-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                    </div>

                    {/* Add reusable note directly into dropdown list */}
                    <div className="flex gap-2 border-t border-[#F0EBE1] pt-2">
                      <input
                        value={newDropdownNote}
                        onChange={(e) => setNewDropdownNote(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleAddNoteToDropdownLibrary();
                          }
                        }}
                        placeholder="Add permanent note to dropdown library..."
                        className="flex-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 text-xs focus:border-[#B88933] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingNotesLib || !newDropdownNote.trim()}
                        onClick={() => void handleAddNoteToDropdownLibrary()}
                        className="rounded bg-[#0E0E10] px-3 py-1.5 text-[11px] font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-40"
                      >
                        + Save to Dropdown
                      </button>
                    </div>
                  </div>
                )}

                {/* Custom Written Note Input (Product-specific) */}
                <div className="flex flex-wrap gap-2">
                  <input
                    value={customNoteInput}
                    onChange={(e) => setCustomNoteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomWrittenNote();
                      }
                    }}
                    placeholder="Write custom note(s) for this product (comma-separated)..."
                    className="min-w-48 flex-1 rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs focus:border-[#B88933] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!customNoteInput.trim()}
                    onClick={handleAddCustomWrittenNote}
                    className="rounded border border-[#B88933] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#8A641B] hover:bg-[#FBF7EE] disabled:opacity-40"
                  >
                    + Add Custom Note
                  </button>
                </div>

                {/* Editable Longevity & Sillage */}
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                      Longevity
                    </label>
                    <input
                      value={longevity}
                      onChange={(e) => setLongevity(e.target.value)}
                      placeholder="e.g. 10-14 Hours"
                      className="mt-1 w-full rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs font-medium"
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      {LONGEVITY_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setLongevity(opt)}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            longevity === opt
                              ? "bg-[#0E0E10] text-[#D6B166]"
                              : "border border-[#E8E2D7] bg-white text-neutral-600"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-600">
                      Sillage
                    </label>
                    <input
                      value={sillage}
                      onChange={(e) => setSillage(e.target.value)}
                      placeholder="e.g. Strong"
                      className="mt-1 w-full rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs font-medium"
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      {SILLAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSillage(opt)}
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            sillage === opt
                              ? "bg-[#0E0E10] text-[#D6B166]"
                              : "border border-[#E8E2D7] bg-white text-neutral-600"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Variants & Pricing Section */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    {kind === "ITEM"
                      ? "Item Packs / Units & Pricing"
                      : "Bottle Sizes (ML) & Pricing"}
                  </label>
                  <button
                    type="button"
                    onClick={addVariantRow}
                    className="rounded border border-[#B88933] px-2.5 py-1 text-[11px] font-semibold text-[#B88933] hover:bg-[#FAF8F4]"
                  >
                    + Add Size / Price Option
                  </button>
                </div>

                <div className="mt-2 space-y-2.5">
                  {variants.map((v, idx) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                            {kind === "ITEM" ? "Unit / Pack" : "Size (e.g. 50ml)"}
                          </span>
                          <input
                            value={v.mlSize}
                            onChange={(e) =>
                              updateVariantField(idx, "mlSize", e.target.value)
                            }
                            placeholder={kind === "ITEM" ? "1 Piece" : "50ml"}
                            className="mt-0.5 w-full rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs font-semibold"
                          />
                        </div>

                        {showPrices ? (
                          <>
                            <div>
                              <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                                Selling Price (₹)
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={v.price === null ? "" : v.price}
                                onChange={(e) =>
                                  updateVariantField(
                                    idx,
                                    "price",
                                    e.target.value === ""
                                      ? 0
                                      : Math.max(0, Number(e.target.value))
                                  )
                                }
                                placeholder="₹ Price"
                                className="mt-0.5 w-full rounded border border-[#C5A059] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141414]"
                              />
                            </div>
                            <div>
                              <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                                MRP (₹ Optional)
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={v.mrp == null ? "" : v.mrp}
                                onChange={(e) =>
                                  updateVariantField(
                                    idx,
                                    "mrp",
                                    e.target.value === ""
                                      ? null
                                      : Math.max(0, Number(e.target.value))
                                  )
                                }
                                placeholder="Optional"
                                className="mt-0.5 w-full rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </>
                        ) : (
                          <div className="col-span-2 flex items-end pb-1.5 text-[11px] font-medium text-amber-700">
                            Prices hidden by Admin Settings
                          </div>
                        )}

                        <div>
                          <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                            Stock Qty
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) =>
                              updateVariantField(
                                idx,
                                "stock",
                                e.target.value === ""
                                  ? 0
                                  : Math.max(0, Number(e.target.value))
                              )
                            }
                            placeholder="Stock"
                            className="mt-0.5 w-full rounded border border-[#E8E2D7] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="max-w-[160px]">
                          <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                            Weight (g)
                          </span>
                          <input
                            type="number"
                            min={1}
                            value={v.weightGrams ?? ""}
                            onChange={(e) =>
                              updateVariantField(
                                idx,
                                "weightGrams",
                                e.target.value === ""
                                  ? null
                                  : Math.max(1, Number(e.target.value))
                              )
                            }
                            placeholder="Default"
                            className="mt-0.5 w-full rounded border border-[#E8E2D7] bg-white px-2 py-1 text-[11px]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex flex-1 items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase text-neutral-500">
                            SKU:
                          </span>
                          <input
                            value={v.sku}
                            onChange={(e) =>
                              updateVariantField(idx, "sku", e.target.value)
                            }
                            placeholder="SKU"
                            className="w-full max-w-xs rounded border border-[#E8E2D7] bg-white px-2 py-1 font-mono text-[11px]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          disabled={variants.length <= 1}
                          className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#E8E2D7] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="border border-[#E8E2D7] px-5 py-2.5 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#0E0E10] px-6 py-2.5 font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-xs shadow-2xl">
            <h2 className="font-serif text-xl font-semibold">
              Delete Product?
            </h2>
            <p className="text-neutral-600">
              Remove <strong>{confirmDelete.name}</strong> from your live
              catalog?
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

      <ImageCropperModal
        file={cropQueueFile}
        title="Crop Product Photo"
        defaultAspect="1:1"
        onCancel={() => setCropQueueFile(null)}
        onConfirm={(croppedFile) => void handleCropConfirmed(croppedFile)}
      />
    </div>
  );
}
