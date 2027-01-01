"use client";

import React, { useState } from "react";
import { Banknote, IndianRupee, Percent, Save, ShieldCheck } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";

export function CodSettingsCard() {
  const { settings, updateSettings, showToast } = useAdminState();
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<{
    codEnabled?: boolean;
    prepaidDiscountType?: "PERCENT" | "FLAT";
    prepaidDiscountPercent?: number;
    prepaidDiscountFlat?: number;
    codExtraCharge?: number;
    codAdvanceAmount?: number;
  }>({});

  if (!settings) return null;

  const form = {
    codEnabled: draft.codEnabled ?? settings.codEnabled ?? true,
    prepaidDiscountType:
      draft.prepaidDiscountType ??
      (settings.prepaidDiscountType === "FLAT" ? "FLAT" : "PERCENT"),
    prepaidDiscountPercent:
      draft.prepaidDiscountPercent ?? settings.prepaidDiscountPercent ?? 0,
    prepaidDiscountFlat:
      draft.prepaidDiscountFlat ?? settings.prepaidDiscountFlat ?? 0,
    codExtraCharge: draft.codExtraCharge ?? settings.codExtraCharge ?? 0,
    codAdvanceAmount: draft.codAdvanceAmount ?? settings.codAdvanceAmount ?? 0,
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        codEnabled: form.codEnabled,
        prepaidDiscountType: form.prepaidDiscountType,
        prepaidDiscountPercent: Math.min(
          50,
          Math.max(0, Number(form.prepaidDiscountPercent) || 0)
        ),
        prepaidDiscountFlat: Math.max(
          0,
          Math.round(Number(form.prepaidDiscountFlat) || 0)
        ),
        codExtraCharge: Math.max(0, Number(form.codExtraCharge) || 0),
        codAdvanceAmount: Math.max(0, Number(form.codAdvanceAmount) || 0),
      });
      setDraft({});
      showToast("COD & Prepaid pricing settings saved");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save COD settings"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-xl border border-[#E8E2D7] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D7] pb-3">
        <div className="flex items-center gap-2">
          <Banknote className="h-5 w-5 text-[#B88933]" />
          <div>
            <h2 className="font-serif text-xl font-semibold">
              COD &amp; Prepaid Discount Rules
            </h2>
            <p className="text-[11px] text-neutral-500">
              Control Cash on Delivery availability, Prepaid online discount (%
              or Flat ₹), and minimum online advance required to confirm a COD
              order.
            </p>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold">
          <input
            type="checkbox"
            checked={form.codEnabled}
            onChange={(e) =>
              setDraft((p) => ({ ...p, codEnabled: e.target.checked }))
            }
            className="h-4 w-4 accent-[#B88933]"
          />
          Enable COD
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              {form.prepaidDiscountType === "FLAT" ? (
                <IndianRupee className="h-3.5 w-3.5 text-[#B88933]" />
              ) : (
                <Percent className="h-3.5 w-3.5 text-[#B88933]" />
              )}
              Prepaid Discount
            </label>
            <div className="inline-flex overflow-hidden rounded border border-[#E8E2D7] bg-[#FAF8F4] text-[10px] font-bold">
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, prepaidDiscountType: "PERCENT" }))
                }
                className={`px-2 py-0.5 transition-colors ${
                  form.prepaidDiscountType === "PERCENT"
                    ? "bg-[#141414] text-[#D6B166]"
                    : "text-neutral-600"
                }`}
              >
                %
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({ ...p, prepaidDiscountType: "FLAT" }))
                }
                className={`px-2 py-0.5 transition-colors ${
                  form.prepaidDiscountType === "FLAT"
                    ? "bg-[#141414] text-[#D6B166]"
                    : "text-neutral-600"
                }`}
              >
                Flat ₹
              </button>
            </div>
          </div>

          {form.prepaidDiscountType === "FLAT" ? (
            <input
              type="number"
              min={0}
              step={1}
              value={form.prepaidDiscountFlat}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  prepaidDiscountFlat: Number(e.target.value),
                }))
              }
              className="w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          ) : (
            <input
              type="number"
              min={0}
              max={50}
              step="0.5"
              value={form.prepaidDiscountPercent}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  prepaidDiscountPercent: Number(e.target.value),
                }))
              }
              className="w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          )}
          <p className="text-[10px] text-neutral-500">
            {form.prepaidDiscountType === "FLAT"
              ? "Flat ₹ amount deducted automatically when customers pay online (Prepaid)."
              : "Percentage (%) saved automatically when customers pay online (Prepaid)."}
          </p>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
            COD Extra Fee (₹)
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={form.codExtraCharge}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                codExtraCharge: Number(e.target.value),
              }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
          />
          <p className="mt-1 text-[10px] text-neutral-500">
            Optional flat handling charge added only on COD orders (0 = free).
          </p>
        </div>

        <div>
          <label className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
            <ShieldCheck className="h-3.5 w-3.5 text-[#B88933]" /> Min Advance to Confirm COD (₹)
          </label>
          <input
            type="number"
            min={0}
            step={10}
            value={form.codAdvanceAmount}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                codAdvanceAmount: Number(e.target.value),
              }))
            }
            className="mt-1.5 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
          />
          <p className="mt-1 text-[10px] text-neutral-500">
            0 = Full COD. e.g. 100 = customer pays ₹100 online, rest on delivery.
          </p>
        </div>
      </div>

      <div className="flex justify-end border-t border-[#E8E2D7] pt-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save COD Settings"}
        </button>
      </div>
    </form>
  );
}
