"use client";

import React, { useState } from "react";
import { Save, Truck } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export function DeliveryChargesCard() {
  const { staffUser, settings, updateSettings, showToast } = useAdminState();
  const [draftCharge, setDraftCharge] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!staffUser) return null;

  const deliveryCharge = draftCharge ?? settings?.deliveryCharge ?? 99;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        deliveryCharge: Math.max(0, Number(deliveryCharge) || 0),
        freeDeliveryAbove: 0,
      });
      setDraftCharge(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save delivery charges"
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
            <Truck className="h-4 w-4" /> Storefront Fallback Shipping Rate
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-semibold">
            Standard Delivery Charge
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Fallback flat charge used only when live ShipPrime courier rates
            are disabled or temporarily unavailable.
          </p>
        </div>
        <span className="rounded-full border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-1 text-[10px] font-bold uppercase text-[#141414]">
          {settings?.shipprimeLiveRatesEnabled
            ? `ShipPrime Live • Fallback ${formatINR(deliveryCharge)}`
            : `${formatINR(deliveryCharge)} on All Orders`}
        </span>
      </div>

      <div className="max-w-xs text-xs">
        <label className="font-semibold uppercase tracking-wider text-neutral-600">
          Standard / Fallback Delivery Charge (₹)
        </label>
        <input
          type="number"
          min={0}
          value={deliveryCharge}
          onChange={(e) =>
            setDraftCharge(Math.max(0, Number(e.target.value)))
          }
          className="mt-1 w-full rounded border border-[#E8E2D7] px-3 py-2 text-sm font-semibold"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F4EFE6] pt-3">
        <p className="text-[11px] text-neutral-600">
          {settings?.shipprimeLiveRatesEnabled
            ? `Live ShipPrime courier rates apply to every order (fallback ${formatINR(deliveryCharge)}).`
            : `All storefront orders charge ${formatINR(deliveryCharge)} for delivery.`}
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#0E0E10] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Delivery Charge"}
        </button>
      </div>
    </form>
  );
}
