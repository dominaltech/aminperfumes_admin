"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Film,
  Grid,
  Image as ImageIcon,
  Lock,
  Megaphone,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { ImageCropperModal } from "@/components/ImageCropperModal";
import {
  VideoCropConfirmPayload,
  VideoCropperModal,
} from "@/components/VideoCropperModal";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";
import { BannerAd, CategoryConfigItem, Coupon } from "@/lib/types";

const DEFAULT_CATEGORIES: CategoryConfigItem[] = [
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

export default function AdminMarketingPage() {
  const {
    isAdmin,
    permissions,
    banners,
    coupons,
    products,
    settings,
    toggleBannerActive,
    saveBanner,
    deleteBanner,
    toggleCouponActive,
    saveCoupon,
    deleteCoupon,
    updateSettings,
    uploadImage,
    uploadVideo,
    showToast,
  } = useAdminState();

  const [tab, setTab] = useState<"banners" | "coupons" | "categories">("banners");

  const [cropState, setCropState] = useState<{
    file: File;
    target: "BANNER" | number;
    aspect: "16:9" | "1:1";
  } | null>(null);
  const [videoCropFile, setVideoCropFile] = useState<File | null>(null);
  const [catList, setCatList] = useState<CategoryConfigItem[]>(DEFAULT_CATEGORIES);
  const [promoVideoUrl, setPromoVideoUrl] = useState("");
  const [promoVideoTitle, setPromoVideoTitle] = useState("");
  const [promoVideoSubtitle, setPromoVideoSubtitle] = useState("");
  const [promoVideoLink, setPromoVideoLink] = useState("/products");
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoStatsMsg, setVideoStatsMsg] = useState<string | null>(null);
  const [savingMediaSettings, setSavingMediaSettings] = useState(false);
  const [seedingHero, setSeedingHero] = useState(false);

  useEffect(() => {
    if (!settings) return;
    if (Array.isArray(settings.categoryConfig) && settings.categoryConfig.length > 0) {
      setCatList(
        settings.categoryConfig
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
    }
    setPromoVideoUrl(settings.promoVideoUrl ?? "");
    const rawCaption = (settings.promoVideoSubtitle ?? "").trim();
    const isOldSeedCaption =
      rawCaption ===
        "Crafted in Solapur with heritage Kannauj distillations and aged Assam Oud." ||
      rawCaption ===
        "Concentrated extraits, pure attars & signature scents aged to perfection.";
    setPromoVideoTitle(
      settings.promoVideoTitle === "The Art of Royal Blending" ||
        settings.promoVideoTitle === "Crafted for Lasting Presence"
        ? ""
        : settings.promoVideoTitle ?? ""
    );
    setPromoVideoSubtitle(isOldSeedCaption ? "" : rawCaption);
    setPromoVideoLink(settings.promoVideoLink || "/products");
  }, [settings]);

  const [bannerModal, setBannerModal] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bTitle, setBTitle] = useState("");
  const [bEyebrow, setBEyebrow] = useState("LIMITED COLLECTION");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bLink, setBLink] = useState("/products");
  const [bImage, setBImage] = useState("/images/hero-oud.jpg");
  const [bTheme, setBTheme] = useState<"dark" | "light">("dark");
  const [bPosition, setBPosition] = useState<"HERO" | "MID_PROMO">("HERO");

  const [couponModal, setCouponModal] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [cCode, setCCode] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cType, setCType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [cValue, setCValue] = useState(15);
  const [cMin, setCMin] = useState(1999);
  const [cExpiry, setCExpiry] = useState("2028-12-31");
  const [cCategories, setCCategories] = useState<string[]>([]);
  const [cProductIds, setCProductIds] = useState<string[]>([]);
  const [cProductSearch, setCProductSearch] = useState("");

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "banner" | "coupon";
    id: string;
    label: string;
  } | null>(null);

  if (!isAdmin && !permissions.canManageMarketing) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Marketing Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Banners &amp; coupons are hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const openNewBanner = () => {
    setEditingBannerId(null);
    setBEyebrow("LIMITED COLLECTION");
    setBTitle("");
    setBSubtitle("");
    setBLink("/products");
    setBImage("/images/hero-oud.jpg");
    setBTheme("dark");
    setBPosition("HERO");
    setBannerModal(true);
  };

  const openEditBanner = (b: BannerAd) => {
    setEditingBannerId(b.id);
    setBEyebrow(b.eyebrow);
    setBTitle(b.title);
    setBSubtitle(b.subtitle);
    setBLink(b.link);
    setBImage(b.image);
    setBTheme(b.theme === "light" ? "light" : "dark");
    setBPosition(b.position === "MID_PROMO" ? "MID_PROMO" : "HERO");
    setBannerModal(true);
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = !editingBannerId;
    await saveBanner(
      {
        id: editingBannerId || `bn-${Date.now()}`,
        eyebrow: bEyebrow,
        title: bTitle,
        subtitle: bSubtitle || "Crafted in small heritage batches.",
        ctaLabel: "Shop Now",
        link: bLink,
        image: bImage,
        theme: bTheme,
        position: bPosition,
        startDate: "2026-01-01",
        endDate: "2028-12-31",
        sortOrder: banners.length + 1,
        isActive: true,
      },
      isNew
    );
    setBannerModal(false);
    setEditingBannerId(null);
  };

  const generateCouponCode = (pctOrFlat = cValue) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let suffix = "";
    for (let i = 0; i < 4; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const numPart = Math.max(1, Math.round(Number(pctOrFlat) || 10));
    const generated = `AMIN${numPart}${suffix}`;
    setCCode(generated);
    if (!cDesc.trim()) {
      setCDesc(
        cType === "PERCENT"
          ? `${numPart}% off on minimum purchase of ₹${cMin}`
          : `₹${numPart} flat off on minimum purchase of ₹${cMin}`
      );
    }
  };

  const openNewCoupon = () => {
    setEditingCouponId(null);
    setCCode("");
    setCDesc("");
    setCType("PERCENT");
    setCValue(15);
    setCMin(500);
    setCExpiry("2028-12-31");
    setCCategories([]);
    setCProductIds([]);
    setCProductSearch("");
    setCouponModal(true);
  };

  const openEditCoupon = (c: Coupon) => {
    setEditingCouponId(c.id);
    setCCode(c.code);
    setCDesc(c.description);
    setCType(c.type);
    setCValue(c.value);
    setCMin(c.minOrder);
    setCExpiry((c.expiryDate || "2028-12-31").slice(0, 10));
    setCCategories(Array.isArray(c.applicableCategories) ? c.applicableCategories : []);
    setCProductIds(Array.isArray(c.applicableProductIds) ? c.applicableProductIds : []);
    setCProductSearch("");
    setCouponModal(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const isNew = !editingCouponId;
    await saveCoupon(
      {
        id: editingCouponId || `cp-${Date.now()}`,
        code: cCode.trim().toUpperCase(),
        description: cDesc,
        type: cType,
        value: cValue,
        minOrder: cMin,
        usageCount: 0,
        expiryDate: cExpiry || "2028-12-31",
        isActive: true,
        applicableCategories: cCategories,
        applicableProductIds: cProductIds,
      },
      isNew
    );
    setCouponModal(false);
    setEditingCouponId(null);
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.kind === "banner") {
      await deleteBanner(confirmDelete.id);
    } else {
      await deleteCoupon(confirmDelete.id);
    }
    setConfirmDelete(null);
  };

  const handleCropConfirm = async (croppedFile: File) => {
    const target = cropState?.target;
    setCropState(null);
    if (target === undefined) return;
    try {
      let draftToReplace: string | undefined;
      if (target === "BANNER") {
        const savedImg = editingBannerId
          ? banners.find((b) => b.id === editingBannerId)?.image
          : undefined;
        if (bImage && bImage !== savedImg) draftToReplace = bImage;
      } else if (typeof target === "number") {
        const savedCatImg = settings?.categoryConfig?.[target]?.imageUrl;
        const curCatImg = catList[target]?.imageUrl;
        if (curCatImg && curCatImg !== savedCatImg) draftToReplace = curCatImg;
      }
      const url = await uploadImage(croppedFile, draftToReplace);
      if (target === "BANNER") {
        setBImage(url);
        showToast("Banner image cropped & uploaded.");
      } else if (typeof target === "number") {
        setCatList((prev) =>
          prev.map((item, idx) =>
            idx === target ? { ...item, imageUrl: url } : item
          )
        );
        showToast("Category image cropped & uploaded.");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Image upload failed");
    }
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    setCatList((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((c, i) => ({ ...c, sortOrder: i + 1 }));
    });
  };

  const handleSaveVideoOnly = async () => {
    setSavingMediaSettings(true);
    try {
      await updateSettings({
        promoVideoUrl: promoVideoUrl.trim(),
        promoVideoTitle: promoVideoTitle.trim(),
        promoVideoSubtitle: promoVideoSubtitle.trim(),
        promoVideoLink: promoVideoLink.trim() || "/products",
      });
      showToast("Homepage video settings saved live.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save video");
    } finally {
      setSavingMediaSettings(false);
    }
  };

  const handleSaveCategoriesOnly = async () => {
    setSavingMediaSettings(true);
    try {
      const normalizedCats = catList.map((c, i) => ({
        ...c,
        slug: c.slug.trim() || c.label.trim(),
        label: c.label.trim() || c.slug.trim(),
        sortOrder: i + 1,
      }));
      await updateSettings({
        categoryConfig: normalizedCats,
      });
      showToast("Categories order & images saved live.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save categories");
    } finally {
      setSavingMediaSettings(false);
    }
  };

  const handleVideoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setVideoCropFile(file);
  };

  const handleVideoCropConfirm = async (payload: VideoCropConfirmPayload) => {
    setVideoCropFile(null);
    setVideoUploading(true);
    setVideoProgress(5);
    setVideoStatsMsg("Uploading 5%...");
    try {
      const unsavedDraftUrl =
        promoVideoUrl && promoVideoUrl !== (settings?.promoVideoUrl ?? "")
          ? promoVideoUrl
          : undefined;
      const { url, stats } = await uploadVideo(payload.file, {
        crop: payload.crop,
        maxWidth: payload.maxWidth,
        maxHeight: payload.maxHeight,
        videoBitsPerSecond: payload.videoBitsPerSecond,
        replaceDraftUrl: unsavedDraftUrl,
        onProgress: (pct) => {
          setVideoProgress(pct);
          setVideoStatsMsg(`Uploading ${pct}%...`);
        },
      });
      setPromoVideoUrl(url);
      setVideoProgress(100);
      const sizeMb = (stats.compressedBytes / (1024 * 1024)).toFixed(2);
      setVideoStatsMsg(
        `Uploaded (${sizeMb} MB • ${payload.formatLabel}). Click Save Video & Categories to publish.`
      );
      showToast("Video uploaded! Click Save Changes to publish.");
    } catch (err) {
      setVideoStatsMsg(null);
      showToast(err instanceof Error ? err.message : "Video upload failed");
    } finally {
      setVideoUploading(false);
    }
  };

  const handleSeedHeroBanners = async () => {
    setSeedingHero(true);
    try {
      const starterSlides = [
        {
          eyebrow: "ROYAL HERITAGE COLLECTION",
          title: "Rare Assam Oud & Artisanal Attar",
          subtitle:
            "Small-batch pure extraits and traditional deg-bhapka distillations crafted for enduring presence.",
          ctaLabel: "Shop Oud Series",
          link: "/products?category=Oud",
          image: "/images/hero-oud.jpg",
        },
        {
          eyebrow: "NO ALCOHOL • PURE CONCENTRATION",
          title: "Sacred Musk & Taif Rose Attars",
          subtitle:
            "Skin-loving botanical oils bottled in Solapur for devotional serenity and celebration.",
          ctaLabel: "Explore Pure Attars",
          link: "/products?category=Attar",
          image: "/images/hero-attar.jpg",
        },
        {
          eyebrow: "GIFTING & COLLECTOR'S COFFRETS",
          title: "Curated Luxury Perfumes & Bakhoor",
          subtitle:
            "Presented in royal velvet coffrets for weddings, Eid gifting, and distinguished collections.",
          ctaLabel: "Browse Collection",
          link: "/products",
          image: "/images/hero-collection.jpg",
        },
      ];
      for (let i = 0; i < starterSlides.length; i += 1) {
        const s = starterSlides[i];
        await saveBanner(
          {
            id: `bn-seed-${Date.now()}-${i}`,
            eyebrow: s.eyebrow,
            title: s.title,
            subtitle: s.subtitle,
            ctaLabel: s.ctaLabel,
            link: s.link,
            image: s.image,
            theme: "dark",
            position: "HERO",
            startDate: "2026-01-01",
            endDate: "2028-12-31",
            sortOrder: i + 1,
            isActive: true,
          },
          true
        );
      }
      showToast("3 starting Hero images created. Edit & crop any slide anytime.");
    } finally {
      setSeedingHero(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Banners, Categories, Video &amp; Coupons
          </h1>
          <p className="text-xs text-neutral-500">
            Control homepage hero slides, category images &amp; menu sort order, promo video, and discount coupons.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("banners")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold uppercase ${
              tab === "banners"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "border border-[#E8E2D7] bg-white"
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" /> Hero Banners ({banners.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold uppercase ${
              tab === "categories"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "border border-[#E8E2D7] bg-white"
            }`}
          >
            <Grid className="h-3.5 w-3.5" /> Categories &amp; Video
          </button>
          <button
            type="button"
            onClick={() => setTab("coupons")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold uppercase ${
              tab === "coupons"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "border border-[#E8E2D7] bg-white"
            }`}
          >
            <Tag className="h-3.5 w-3.5" /> Coupons ({coupons.length})
          </button>
        </div>
      </div>

      {tab === "banners" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-neutral-600">
              First 3 active <strong>HERO</strong> banners power the main starting slider on the homepage.
            </p>
            <div className="flex flex-wrap gap-2">
              {banners.filter((b) => b.position === "HERO").length === 0 && (
                <button
                  type="button"
                  disabled={seedingHero}
                  onClick={() => void handleSeedHeroBanners()}
                  className="inline-flex items-center gap-2 border border-[#B88933] bg-[#FAF8F4] px-4 py-2.5 text-xs font-semibold uppercase text-[#141414] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 text-[#B88933]" />
                  {seedingHero ? "Loading..." : "Load 3 Starting Hero Slides"}
                </button>
              )}
              <button
                type="button"
                onClick={openNewBanner}
                className="inline-flex items-center gap-2 bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase text-[#D6B166]"
              >
                <Plus className="h-4 w-4" /> Create Banner Ad
              </button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {banners.map((b) => (
              <div
                key={b.id}
                className="overflow-hidden rounded-xl border border-[#E8E2D7] bg-white"
              >
                <div className="relative h-40">
                  <img
                    src={b.image}
                    alt={b.title}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 bg-[#0E0E10]/85 px-2.5 py-1 text-[10px] font-bold uppercase text-[#D6B166]">
                    {b.position}
                  </span>
                </div>
                <div className="space-y-2.5 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[#B88933]">
                        {b.eyebrow}
                      </p>
                      <h2 className="font-serif text-lg font-semibold">
                        {b.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleBannerActive(b.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        b.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {b.isActive ? "Active" : "Paused"}
                    </button>
                  </div>
                  <p className="text-neutral-500">{b.subtitle}</p>
                  <div className="flex gap-2 border-t border-[#F4EFE6] pt-2">
                    <button
                      type="button"
                      onClick={() => openEditBanner(b)}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: "banner",
                          id: b.id,
                          label: b.title,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "categories" ? (
        <div className="space-y-6">
          {/* Promo Video Showcase Card */}
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4EFE6] pb-3">
              <div className="flex items-center gap-2.5">
                <Film className="h-5 w-5 text-[#B88933]" />
                <div>
                  <h2 className="font-serif text-lg font-semibold">
                    Homepage Promo Video Showcase
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    Upload &amp; format the featured video displayed on your storefront homepage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingMediaSettings}
                onClick={() => void handleSaveVideoOnly()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-4 py-2 font-semibold uppercase text-[#D6B166] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingMediaSettings ? "Saving..." : "Save Video"}
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Upload Video (MP4 / WebM / MOV)
                  </label>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#B88933] bg-[#FAF8F4] px-3.5 py-2 font-semibold text-[#141414] hover:bg-[#B88933] hover:text-white">
                      <UploadCloud className="h-4 w-4 text-[#B88933]" />
                      {videoUploading
                        ? `Uploading ${videoProgress}%...`
                        : "Choose Video, Crop & Format"}
                      <input
                        type="file"
                        accept="video/*"
                        disabled={videoUploading}
                        onChange={handleVideoPick}
                        className="hidden"
                      />
                    </label>
                    {promoVideoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoVideoUrl("");
                          setVideoStatsMsg(null);
                        }}
                        className="rounded border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>
                  {videoStatsMsg && (
                    <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                      {videoStatsMsg}
                    </p>
                  )}
                </div>

                <input
                  value={promoVideoUrl}
                  onChange={(e) => setPromoVideoUrl(e.target.value)}
                  placeholder="Promo video URL (auto-filled after upload)"
                  className="w-full border border-[#E8E2D7] px-3 py-2"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={promoVideoSubtitle}
                    onChange={(e) => setPromoVideoSubtitle(e.target.value)}
                    placeholder="Optional Video Caption (leave blank for none)"
                    className="w-full border border-[#E8E2D7] px-3 py-2"
                  />
                  <input
                    value={promoVideoLink}
                    onChange={(e) => setPromoVideoLink(e.target.value)}
                    placeholder="Explore Products Link (/products)"
                    className="w-full border border-[#E8E2D7] px-3 py-2"
                  />
                </div>
              </div>

              <div className="flex items-center justify-center overflow-hidden rounded-xl border border-[#E8E2D7] bg-white min-h-[180px] p-2">
                {promoVideoUrl.trim() ? (
                  <video
                    src={promoVideoUrl.trim()}
                    controls
                    loop
                    playsInline
                    className="max-h-64 w-full bg-white object-contain"
                  />
                ) : (
                  <div className="p-6 text-center text-neutral-400">
                    <Film className="mx-auto mb-2 h-7 w-7 text-[#B88933]" />
                    <p>No promo video uploaded yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Categories Images & Menu Sort Order */}
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4EFE6] pb-3">
              <div>
                <h2 className="font-serif text-lg font-semibold">
                  Categories Images &amp; Menu Order
                </h2>
                <p className="text-[11px] text-neutral-500">
                  Use arrows to sort how categories appear in the Storefront Menu &amp; &quot;Shop By Category&quot; section.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCatList((prev) => [
                      ...prev,
                      {
                        slug: `Category ${prev.length + 1}`,
                        label: `New Category ${prev.length + 1}`,
                        subtitle: "Curated Fragrance Series",
                        imageUrl: "",
                        sortOrder: prev.length + 1,
                        isVisible: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E8E2D7] px-3 py-2 font-semibold hover:border-[#B88933]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Category
                </button>
                <button
                  type="button"
                  disabled={savingMediaSettings}
                  onClick={() => void handleSaveCategoriesOnly()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-4 py-2 font-semibold uppercase text-[#D6B166] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingMediaSettings ? "Saving..." : "Save Categories"}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {catList.map((cat, idx) => (
                <div
                  key={`${cat.slug}-${idx}`}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E8E2D7] bg-[#FAF8F4]/70 p-3"
                >
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveCategory(idx, -1)}
                      className="rounded border border-[#E8E2D7] bg-white p-1 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === catList.length - 1}
                      onClick={() => moveCategory(idx, 1)}
                      className="rounded border border-[#E8E2D7] bg-white p-1 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt={cat.label}
                      className="h-16 w-16 shrink-0 rounded-lg border border-[#E8E2D7] object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-[#E8E2D7] bg-white text-neutral-400">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="grid min-w-[220px] flex-1 gap-2 sm:grid-cols-3">
                    <input
                      value={cat.label}
                      onChange={(e) =>
                        setCatList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Display Label"
                      className="border border-[#E8E2D7] bg-white px-2.5 py-1.5 font-semibold"
                    />
                    <input
                      value={cat.slug}
                      onChange={(e) =>
                        setCatList((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, slug: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Filter Key (e.g. Oud)"
                      className="border border-[#E8E2D7] bg-white px-2.5 py-1.5"
                    />
                    <input
                      value={cat.subtitle ?? ""}
                      onChange={(e) =>
                        setCatList((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, subtitle: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Subtitle"
                      className="border border-[#E8E2D7] bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#E8E2D7] bg-white px-3 py-1.5 font-semibold hover:border-[#B88933]">
                      <UploadCloud className="h-3.5 w-3.5 text-[#B88933]" />
                      Upload &amp; Crop
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          setCropState({
                            file: f,
                            target: idx,
                            aspect: "1:1",
                          });
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCatList((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, isVisible: !item.isVisible }
                              : item
                          )
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        cat.isVisible
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-500"
                      }`}
                    >
                      {cat.isVisible ? "Visible" : "Hidden"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewCoupon}
              className="inline-flex items-center gap-2 bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase text-[#D6B166]"
            >
              <Plus className="h-4 w-4" /> Create Promo Coupon
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="space-y-3 rounded-xl border border-[#E8E2D7] bg-white p-5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="border border-dashed border-[#B88933] bg-[#FAF8F4] px-3 py-1 font-mono text-sm font-bold text-[#141414]">
                    {c.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleCouponActive(c.id)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {c.isActive ? "Active" : "Disabled"}
                  </button>
                </div>
                <p className="font-semibold">
                  {c.type === "PERCENT"
                    ? `${c.value}% Off`
                    : `${formatINR(c.value)} Flat Off`}{" "}
                  • Min Order {formatINR(c.minOrder)}
                </p>
                <p className="text-neutral-500">{c.description}</p>
                <div className="flex flex-wrap gap-1">
                  {Array.isArray(c.applicableCategories) &&
                  c.applicableCategories.length > 0 &&
                    c.applicableCategories.map((cat) => (
                      <span
                        key={cat}
                        className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-semibold text-[#654D3E]"
                      >
                        {cat}
                      </span>
                    ))}
                  {Array.isArray(c.applicableProductIds) &&
                    c.applicableProductIds.length > 0 && (
                      <span className="rounded border border-[#C5A059] bg-[#FAF8F4] px-2 py-0.5 text-[10px] font-semibold text-[#8A641B]">
                        {c.applicableProductIds.length} product
                        {c.applicableProductIds.length === 1 ? "" : "s"}
                      </span>
                    )}
                  {(!Array.isArray(c.applicableCategories) ||
                    c.applicableCategories.length === 0) &&
                    (!Array.isArray(c.applicableProductIds) ||
                      c.applicableProductIds.length === 0) && (
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        All Categories &amp; Products
                      </span>
                    )}
                </div>
                <div className="flex items-center justify-between text-[11px] text-neutral-500">
                  <span>Used {c.usageCount} times</span>
                  <span>Exp: {(c.expiryDate || "").slice(0, 10)}</span>
                </div>
                <div className="flex gap-2 border-t border-[#F4EFE6] pt-2.5">
                  <button
                    type="button"
                    onClick={() => openEditCoupon(c)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-[#E8E2D7] py-1.5 font-semibold hover:border-[#B88933]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        kind: "coupon",
                        id: c.id,
                        label: c.code,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {bannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveBanner}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                {editingBannerId ? "Edit Banner" : "New Banner"}
              </h2>
              <button type="button" onClick={() => setBannerModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={bEyebrow}
              onChange={(e) => setBEyebrow(e.target.value)}
              placeholder="Eyebrow"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <input
              required
              value={bTitle}
              onChange={(e) => setBTitle(e.target.value)}
              placeholder="Banner Headline"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <input
              value={bSubtitle}
              onChange={(e) => setBSubtitle(e.target.value)}
              placeholder="Subtitle"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <div className="flex gap-2">
              <input
                value={bImage}
                onChange={(e) => setBImage(e.target.value)}
                placeholder="Image URL"
                className="flex-1 border border-[#E8E2D7] px-3 py-2"
              />
              <label className="inline-flex cursor-pointer items-center gap-1 border border-[#E8E2D7] px-3 py-2 font-semibold">
                <UploadCloud className="h-3.5 w-3.5 text-[#B88933]" /> Crop &amp; Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    setCropState({
                      file: f,
                      target: "BANNER",
                      aspect: "16:9",
                    });
                  }}
                />
              </label>
            </div>
            <input
              value={bLink}
              onChange={(e) => setBLink(e.target.value)}
              placeholder="Link (/products?category=Oud)"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={bPosition}
                onChange={(e) =>
                  setBPosition(e.target.value as "HERO" | "MID_PROMO")
                }
                className="w-full border border-[#E8E2D7] px-3 py-2"
              >
                <option value="HERO">HERO Carousel</option>
                <option value="MID_PROMO">MID_PROMO Strip</option>
              </select>
              <select
                value={bTheme}
                onChange={(e) =>
                  setBTheme(e.target.value === "light" ? "light" : "dark")
                }
                className="w-full border border-[#E8E2D7] px-3 py-2"
              >
                <option value="dark">White Text (Recommended)</option>
                <option value="light">Dark / Brown Text</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase text-[#D6B166]"
            >
              {editingBannerId ? "Update Banner" : "Publish Banner"}
            </button>
          </form>
        </div>
      )}

      {couponModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveCoupon}
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl bg-white p-6 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                {editingCouponId ? "Edit Coupon" : "New Coupon"}
              </h2>
              <button type="button" onClick={() => setCouponModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Coupon Code *
              </label>
              <div className="mt-1 flex items-stretch overflow-hidden border border-[#E8E2D7] bg-white focus-within:border-[#0E0E10]">
                <input
                  required
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value.toUpperCase())}
                  placeholder="Enter or click Generate"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono font-bold uppercase outline-none"
                />
                <button
                  type="button"
                  onClick={() => generateCouponCode(cValue)}
                  className="inline-flex shrink-0 items-center gap-1 bg-[#0E0E10] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate
                </button>
              </div>
            </div>
            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Description
              </label>
              <input
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                placeholder="e.g. 15% off on orders above ₹500"
                className="mt-1 w-full border border-[#E8E2D7] px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Type
                </label>
                <select
                  value={cType}
                  onChange={(e) =>
                    setCType(e.target.value as "PERCENT" | "FLAT")
                  }
                  className="mt-1 w-full border border-[#E8E2D7] px-2 py-2"
                >
                  <option value="PERCENT">% Discount</option>
                  <option value="FLAT">Flat ₹ Off</option>
                </select>
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  {cType === "PERCENT" ? "Discount (%)" : "Discount (₹)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={cType === "PERCENT" ? 100 : undefined}
                  required
                  value={cValue === 0 ? "" : cValue}
                  onChange={(e) =>
                    setCValue(e.target.value === "" ? 0 : Number(e.target.value))
                  }
                  placeholder={cType === "PERCENT" ? "e.g. 15" : "e.g. 200"}
                  className="mt-1 w-full border border-[#E8E2D7] px-2 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Min Purchase (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={cMin === 0 ? "" : cMin}
                  onChange={(e) =>
                    setCMin(e.target.value === "" ? 0 : Number(e.target.value))
                  }
                  placeholder="e.g. 500"
                  className="mt-1 w-full border border-[#E8E2D7] px-2 py-2"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Applicable Categories
                </label>
                <button
                  type="button"
                  onClick={() => setCCategories([])}
                  className={`text-[10px] font-semibold underline ${
                    cCategories.length === 0
                      ? "text-emerald-700"
                      : "text-neutral-500 hover:text-[#141414]"
                  }`}
                >
                  All Categories ({cCategories.length === 0 ? "Selected" : "Clear"})
                </button>
              </div>
              <p className="mt-0.5 text-[10px] text-neutral-500">
                Leave unselected for all products, or select categories where this coupon applies.
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(catList.length > 0
                  ? catList.map((c) => c.slug)
                  : ["Perfumes", "Attar", "Oud", "Men", "Women", "Bakhoor", "Gift Sets", "Items", "Accessories"]
                ).map((slug) => {
                  const selected = cCategories.includes(slug);
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() =>
                        setCCategories((prev) =>
                          prev.includes(slug)
                            ? prev.filter((item) => item !== slug)
                            : [...prev, slug]
                        )
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        selected
                          ? "border-[#141414] bg-[#141414] text-[#D6B166]"
                          : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-600 hover:border-[#B88933]"
                      }`}
                    >
                      {slug}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Applicable Products (Optional)
                </label>
                {cProductIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCProductIds([])}
                    className="text-[10px] font-semibold text-neutral-500 underline hover:text-[#141414]"
                  >
                    Clear ({cProductIds.length})
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-[10px] text-neutral-500">
                Choose specific products where this coupon applies (works together with sections/categories above).
              </p>
              <input
                type="text"
                value={cProductSearch}
                onChange={(e) => setCProductSearch(e.target.value)}
                placeholder="Search product name..."
                className="mt-1.5 w-full border border-[#E8E2D7] px-3 py-1.5 text-xs outline-none focus:border-[#B88933]"
              />
              <div className="mt-1.5 max-h-36 space-y-1 overflow-y-auto rounded border border-[#E8E2D7] bg-[#FAF8F4] p-2">
                {products
                  .filter((p) => {
                    const q = cProductSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.name.toLowerCase().includes(q) ||
                      p.category.toLowerCase().includes(q)
                    );
                  })
                  .map((p) => {
                    const checked = cProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCProductIds((prev) =>
                              prev.includes(p.id)
                                ? prev.filter((id) => id !== p.id)
                                : [...prev, p.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#B88933]"
                        />
                        <span className="truncate font-medium text-[#141414]">
                          {p.name}
                        </span>
                        <span className="ml-auto shrink-0 text-[10px] text-neutral-500">
                          {p.category}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Expiry Date
              </label>
              <input
                type="date"
                value={cExpiry}
                onChange={(e) => setCExpiry(e.target.value)}
                className="mt-1 w-full border border-[#E8E2D7] px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase text-[#D6B166]"
            >
              {editingCouponId ? "Update Coupon" : "Create Coupon"}
            </button>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-xs shadow-2xl">
            <h2 className="font-serif text-xl font-semibold">
              Delete {confirmDelete.kind === "banner" ? "Banner" : "Coupon"}?
            </h2>
            <p className="text-neutral-600">
              Permanently remove <strong>{confirmDelete.label}</strong>?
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
                onClick={() => void handleDeleteConfirm()}
                className="bg-red-600 px-4 py-2 font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <ImageCropperModal
        file={cropState?.file ?? null}
        title={
          cropState?.target === "BANNER"
            ? "Crop Homepage Banner Image"
            : "Crop Category Image"
        }
        defaultAspect={cropState?.aspect ?? "1:1"}
        onCancel={() => setCropState(null)}
        onConfirm={(croppedFile) => void handleCropConfirm(croppedFile)}
      />

      <VideoCropperModal
        file={videoCropFile}
        onCancel={() => setVideoCropFile(null)}
        onConfirm={(payload) => void handleVideoCropConfirm(payload)}
      />
    </div>
  );
}
