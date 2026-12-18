"use client";

import React, { useEffect, useState } from "react";
import { Save, Truck } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export function DeliveryChargesCard() {
  const { staffUser, settings, updateSettings, showToast } = useAdminState();
  const [deliveryCharge, setDeliveryCharge] = useState<number>(
    settings?.deliveryCharge ?? 99
  );
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState<number>(
    settings?.freeDeliveryAbove ?? 999
  );
  const [lastThreshold, setLastThreshold] = useState<number>(
    settings?.freeDeliveryAbove && settings.freeDeliveryAbove > 0
      ? settings.freeDeliveryAbove
      : 999
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setDeliveryCharge(settings.deliveryCharge);
    setFreeDeliveryAbove(settings.freeDeliveryAbove);
    if (settings.freeDeliveryAbove > 0) {
      setLastThreshold(settings.freeDeliveryAbove);
    }
  }, [settings]);

  if (!staffUser) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        deliveryCharge: Math.max(0, Number(deliveryCharge) || 0),
        freeDeliveryAbove: Math.max(0, Number(freeDeliveryAbove) || 0),
      });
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
            <Truck className="h-4 w-4" /> Storefront Shipping Rules
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-semibold">
            Delivery Charges
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Set a delivery fee applicable to all customer orders or waive it
            above a minimum order value.
          </p>
        </div>
        <span className="rounded-full border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-1 text-[10px] font-bold uppercase text-[#141414]">
          {deliveryCharge <= 0
            ? "Free Shipping for All"
            : freeDeliveryAbove <= 0
            ? `${formatINR(deliveryCharge)} on All Orders`
            : `${formatINR(deliveryCharge)} (Free ${formatINR(freeDeliveryAbove)}+)`}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 text-xs">
        <div>
          <label className="font-semibold uppercase tracking-wider text-neutral-600">
            Delivery Charge Amount (₹)
          </label>
          <input
            type="number"
            min={0}
            value={deliveryCharge}
            onChange={(e) =>
              setDeliveryCharge(Math.max(0, Number(e.target.value)))
            }
            className="mt-1 w-full rounded border border-[#E8E2D7] px-3 py-2 text-sm font-semibold"
          />
          <p className="mt-1 text-[11px] text-neutral-500">
            Enter 0 for completely free delivery on every order.
          </p>
        </div>

        <div>
          <label className="font-semibold uppercase tracking-wider text-neutral-600">
            Applicability Mode
          </label>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (freeDeliveryAbove > 0) {
                  setLastThreshold(freeDeliveryAbove);
                }
                setFreeDeliveryAbove(0);
              }}
              className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${
                freeDeliveryAbove <= 0
                  ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                  : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-700"
              }`}
            >
              Apply to All Orders
            </button>
            <button
              type="button"
              onClick={() =>
                setFreeDeliveryAbove(
                  freeDeliveryAbove > 0
                    ? freeDeliveryAbove
                    : lastThreshold || 999
                )
              }
              className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${
                freeDeliveryAbove > 0
                  ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                  : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-700"
              }`}
            >
              Free Above Amount
            </button>
          </div>
        </div>
      </div>

      {freeDeliveryAbove > 0 && (
        <div className="max-w-xs text-xs">
          <label className="font-semibold uppercase tracking-wider text-neutral-600">
            Free Delivery Above (₹)
          </label>
          <input
            type="number"
            min={1}
            value={freeDeliveryAbove}
            onChange={(e) => {
              const v = Math.max(1, Number(e.target.value));
              setLastThreshold(v);
              setFreeDeliveryAbove(v);
            }}
            className="mt-1 w-full rounded border border-[#E8E2D7] px-3 py-2 text-sm"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F4EFE6] pt-3">
        <p className="text-[11px] text-neutral-600">
          {deliveryCharge <= 0
            ? "Active rule: Customers pay ₹0 delivery on all storefront orders."
            : freeDeliveryAbove <= 0
            ? `Active rule: Every storefront order will be charged ${formatINR(deliveryCharge)} for delivery.`
            : `Active rule: Orders below ${formatINR(freeDeliveryAbove)} pay ${formatINR(deliveryCharge)}; ${formatINR(freeDeliveryAbove)}+ ships free.`}
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#0E0E10] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Delivery Charges"}
        </button>
      </div>
    </form>
  );
}

