"use client";

import React, { useState } from "react";
import { Save, Truck } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export function DeliveryChargesCard() {
  const { staffUser, settings, updateSettings, showToast } = useAdminState();
  const [draftCharge, setDraftCharge] = useState<number | null>(null);
  const [draftThreshold, setDraftThreshold] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!staffUser) return null;

  const deliveryCharge = Math.max(
    0,
    draftCharge ?? settings?.deliveryCharge ?? 99
  );
  const freeDeliveryAbove = Math.max(
    0,
    draftThreshold ?? settings?.freeDeliveryAbove ?? 999
  );

  const isAlwaysFree = deliveryCharge === 0;
  const statusBadge = isAlwaysFree
    ? "Free Delivery on All Orders"
    : freeDeliveryAbove > 0
    ? `${formatINR(deliveryCharge)} below ${formatINR(freeDeliveryAbove)} • Free Delivery ${formatINR(freeDeliveryAbove)}+`
    : `${formatINR(deliveryCharge)} on All Orders`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        deliveryCharge: Math.max(0, Math.round(Number(deliveryCharge) || 0)),
        freeDeliveryAbove: Math.max(
          0,
          Math.round(Number(freeDeliveryAbove) || 0)
        ),
      });
      setDraftCharge(null);
      setDraftThreshold(null);
      showToast(
        deliveryCharge === 0
          ? "Saved: Free Delivery on all orders"
          : freeDeliveryAbove > 0
          ? `Saved: Free Delivery on orders ${formatINR(freeDeliveryAbove)}+ (${formatINR(deliveryCharge)} below)`
          : `Saved: Delivery charge ${formatINR(deliveryCharge)} on all orders`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save delivery rules"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      id="delivery"
      onSubmit={handleSave}
      className="rounded-xl border border-[#C5A059] bg-white p-5 sm:p-6 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D7] pb-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#B88933]">
            <Truck className="h-4 w-4" /> Universal Delivery Rule
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-semibold">
            Delivery Charge &amp; Free Delivery Threshold
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Applies universally to every product and every category on the
            website.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase ${
            isAlwaysFree || freeDeliveryAbove > 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-[#E8E2D7] bg-[#FAF8F4] text-[#141414]"
          }`}
        >
          {statusBadge}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 text-xs">
        <div>
          <label className="font-semibold uppercase tracking-wider text-neutral-600">
            Free Delivery Threshold (₹)
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={freeDeliveryAbove}
            onChange={(e) =>
              setDraftThreshold(Math.max(0, Number(e.target.value)))
            }
            placeholder="e.g. 999"
            className="mt-1 w-full rounded border border-[#E8E2D7] px-3 py-2 text-sm font-semibold outline-none focus:border-[#C5A059]"
          />
          <p className="mt-1 text-[11px] text-neutral-500">
            {freeDeliveryAbove > 0
              ? `Orders of ${formatINR(freeDeliveryAbove)} & above get Free Delivery automatically.`
              : "Set to e.g. 999 for Free Delivery above ₹999."}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="font-semibold uppercase tracking-wider text-neutral-600">
              Delivery Charge Below Threshold (₹)
            </label>
            {isAlwaysFree && (
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                Free Delivery
              </span>
            )}
          </div>
          <input
            type="number"
            min={0}
            step={1}
            value={deliveryCharge}
            onChange={(e) =>
              setDraftCharge(Math.max(0, Number(e.target.value)))
            }
            placeholder="e.g. 99"
            className="mt-1 w-full rounded border border-[#E8E2D7] px-3 py-2 text-sm font-semibold outline-none focus:border-[#C5A059]"
          />
          <p className="mt-1 text-[11px] text-neutral-500">
            {isAlwaysFree
              ? "Free Delivery is shown directly across the website (never ₹0)."
              : freeDeliveryAbove > 0
              ? `Orders below ${formatINR(freeDeliveryAbove)} will be charged ${formatINR(deliveryCharge)}.`
              : `All online orders will be charged ${formatINR(deliveryCharge)}.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F4EFE6] pt-3">
        <p className="text-[11px] font-medium text-neutral-700">
          {isAlwaysFree ? (
            <span className="font-semibold text-emerald-700">
              Free Delivery applies to every order &amp; every category.
            </span>
          ) : freeDeliveryAbove > 0 ? (
            <>
              <span className="font-semibold text-emerald-700">
                Free Delivery
              </span>{" "}
              on orders of <strong>{formatINR(freeDeliveryAbove)}</strong> &amp;
              above • <strong>{formatINR(deliveryCharge)}</strong> below{" "}
              {formatINR(freeDeliveryAbove)}.
            </>
          ) : (
            <>
              Standard delivery fee of{" "}
              <strong>{formatINR(deliveryCharge)}</strong> applies to all
              orders.
            </>
          )}
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#0E0E10] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Delivery Rules"}
        </button>
      </div>
    </form>
  );
}
