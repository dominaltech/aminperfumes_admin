"use client";

import React, { useState } from "react";
import { Lock, Megaphone, Plus, Tag, UploadCloud, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export default function AdminMarketingPage() {
  const {
    isAdmin,
    permissions,
    banners,
    coupons,
    toggleBannerActive,
    saveBanner,
    toggleCouponActive,
    saveCoupon,
    uploadImage,
    showToast,
  } = useAdminState();

  const [tab, setTab] = useState<"banners" | "coupons">("banners");
  const [bannerModal, setBannerModal] = useState(false);
  const [bTitle, setBTitle] = useState("");
  const [bEyebrow, setBEyebrow] = useState("LIMITED COLLECTION");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bLink, setBLink] = useState("/products");
  const [bImage, setBImage] = useState("/images/hero-oud.jpg");
  const [bPosition, setBPosition] = useState<"HERO" | "MID_PROMO">("HERO");

  const [couponModal, setCouponModal] = useState(false);
  const [cCode, setCCode] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cType, setCType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [cValue, setCValue] = useState(15);
  const [cMin, setCMin] = useState(1999);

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

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveBanner(
      {
        id: `bn-${Date.now()}`,
        eyebrow: bEyebrow,
        title: bTitle,
        subtitle: bSubtitle || "Crafted in small heritage batches.",
        ctaLabel: "Shop Now",
        link: bLink,
        image: bImage,
        theme: "dark",
        position: bPosition,
        startDate: "2026-01-01",
        endDate: "2028-12-31",
        sortOrder: banners.length + 1,
        isActive: true,
      },
      true
    );
    setBannerModal(false);
    setBTitle("");
    setBSubtitle("");
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCoupon({
      id: `cp-${Date.now()}`,
      code: cCode.trim().toUpperCase(),
      description: cDesc,
      type: cType,
      value: cValue,
      minOrder: cMin,
      usageCount: 0,
      expiryDate: "2028-12-31",
      isActive: true,
    });
    setCouponModal(false);
    setCCode("");
    setCDesc("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold">
            Banners, Ads &amp; Promo Coupons
          </h1>
          <p className="text-xs text-neutral-500">
            Synced live to Customer Storefront from Supabase.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("banners")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold uppercase ${
              tab === "banners"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "border border-[#E8E2D7] bg-white"
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" /> Banners ({banners.length})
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
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setBannerModal(true)}
              className="inline-flex items-center gap-2 bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase text-[#D6B166]"
            >
              <Plus className="h-4 w-4" /> Create Banner Ad
            </button>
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
                <div className="space-y-2 p-4 text-xs">
                  <div className="flex items-start justify-between">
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
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCouponModal(true)}
              className="inline-flex items-center gap-2 bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase text-[#D6B166]"
            >
              <Plus className="h-4 w-4" /> Create Promo Coupon
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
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
                <p className="text-[11px] text-neutral-500">
                  Used {c.usageCount} times
                </p>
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
              <h2 className="font-serif text-xl font-semibold">New Banner</h2>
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
                <UploadCloud className="h-3.5 w-3.5 text-[#B88933]" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadImage(f);
                    setBImage(url);
                    showToast("Banner uploaded to Supabase Storage.");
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
            <button
              type="submit"
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase text-[#D6B166]"
            >
              Publish Banner
            </button>
          </form>
        </div>
      )}

      {couponModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveCoupon}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">New Coupon</h2>
              <button type="button" onClick={() => setCouponModal(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={cCode}
              onChange={(e) => setCCode(e.target.value)}
              placeholder="Coupon Code (e.g. FESTIVE15)"
              className="w-full border border-[#E8E2D7] px-3 py-2 uppercase"
            />
            <input
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              placeholder="Description"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={cType}
                onChange={(e) => setCType(e.target.value as "PERCENT" | "FLAT")}
                className="border border-[#E8E2D7] px-2 py-2"
              >
                <option value="PERCENT">PERCENT (%)</option>
                <option value="FLAT">FLAT (₹)</option>
              </select>
              <input
                type="number"
                value={cValue}
                onChange={(e) => setCValue(Number(e.target.value))}
                placeholder="Value"
                className="border border-[#E8E2D7] px-2 py-2"
              />
              <input
                type="number"
                value={cMin}
                onChange={(e) => setCMin(Number(e.target.value))}
                placeholder="Min ₹"
                className="border border-[#E8E2D7] px-2 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase text-[#D6B166]"
            >
              Create Coupon
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

