"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  PackageCheck,
  PlugZap,
  Save,
  Truck,
  Wallet,
} from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { ShipprimeRateOption, ShopSettings } from "@/lib/types";

const KNOWN_COURIERS = [
  "XPRESSBEES",
  "DTDC",
  "SHADOWFAX",
  "DELHIVERY",
  "AMAZON",
  "EKART",
  "BLUEDART",
] as const;

export function ShipprimeSettingsCard() {
  const { settings, updateSettings, testShipprimeConnection, showToast } =
    useAdminState();

  const [draft, setDraft] = useState<Partial<ShopSettings>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    connected: boolean;
    baseUrl?: string;
    wallet?: {
      balance: number;
      withdrawableBalance: number;
      nonWithdrawableBalance: number;
      walletBanned: boolean;
      currency: string;
    };
    pickupPincode?: string;
    sampleQuote?: {
      deliveryPincode: string;
      zone: string;
      minDays: number | null;
      maxDays: number | null;
      ratesCount: number;
      cheapestRate: ShipprimeRateOption | null;
      rates: ShipprimeRateOption[];
    } | null;
    message?: string;
  } | null>(null);

  if (!settings) return null;

  const form = {
    shipprimeLiveRatesEnabled:
      draft.shipprimeLiveRatesEnabled ?? settings.shipprimeLiveRatesEnabled ?? true,
    shipprimeAutoCreateOrder:
      draft.shipprimeAutoCreateOrder ?? settings.shipprimeAutoCreateOrder ?? true,
    shipprimeAutoPack:
      draft.shipprimeAutoPack ?? settings.shipprimeAutoPack ?? false,
    shipprimePreferredTpls:
      draft.shipprimePreferredTpls ??
      settings.shipprimePreferredTpls ?? [
        "XPRESSBEES",
        "DTDC",
        "SHADOWFAX",
        "DELHIVERY",
      ],
    shipprimePickupName:
      draft.shipprimePickupName ?? settings.shipprimePickupName ?? "AMiN PERFUMES",
    shipprimePickupPhone:
      draft.shipprimePickupPhone ?? settings.shipprimePickupPhone ?? "7020754990",
    shipprimePickupAddress1:
      draft.shipprimePickupAddress1 ??
      settings.shipprimePickupAddress1 ??
      "shop no. 5, Rahat Central Park, Kidwai chawk",
    shipprimePickupAddress2:
      draft.shipprimePickupAddress2 ??
      settings.shipprimePickupAddress2 ??
      "Siddeshwar Peth",
    shipprimePickupCity:
      draft.shipprimePickupCity ?? settings.shipprimePickupCity ?? "Solapur",
    shipprimePickupState:
      draft.shipprimePickupState ?? settings.shipprimePickupState ?? "Maharashtra",
    shipprimePickupPincode:
      draft.shipprimePickupPincode ?? settings.shipprimePickupPincode ?? "413001",
    shipprimeDefaultWeightGrams:
      draft.shipprimeDefaultWeightGrams ??
      settings.shipprimeDefaultWeightGrams ??
      500,
    shipprimeDefaultLengthCm:
      draft.shipprimeDefaultLengthCm ?? settings.shipprimeDefaultLengthCm ?? 15,
    shipprimeDefaultBreadthCm:
      draft.shipprimeDefaultBreadthCm ?? settings.shipprimeDefaultBreadthCm ?? 10,
    shipprimeDefaultHeightCm:
      draft.shipprimeDefaultHeightCm ?? settings.shipprimeDefaultHeightCm ?? 8,
    shipprimeHsnCode:
      draft.shipprimeHsnCode ?? settings.shipprimeHsnCode ?? "330300",
  };

  const toggleCourier = (courier: string) => {
    const current = form.shipprimePreferredTpls;
    const next = current.includes(courier)
      ? current.filter((c) => c !== courier)
      : [...current, courier];
    setDraft((prev) => ({ ...prev, shipprimePreferredTpls: next }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        shipprimeLiveRatesEnabled: form.shipprimeLiveRatesEnabled,
        shipprimeAutoCreateOrder: form.shipprimeAutoCreateOrder,
        shipprimeAutoPack: form.shipprimeAutoPack,
        shipprimePreferredTpls: form.shipprimePreferredTpls,
        shipprimePickupName: form.shipprimePickupName,
        shipprimePickupPhone: form.shipprimePickupPhone,
        shipprimePickupAddress1: form.shipprimePickupAddress1,
        shipprimePickupAddress2: form.shipprimePickupAddress2,
        shipprimePickupCity: form.shipprimePickupCity,
        shipprimePickupState: form.shipprimePickupState,
        shipprimePickupPincode: form.shipprimePickupPincode,
        shipprimeDefaultWeightGrams: Number(form.shipprimeDefaultWeightGrams) || 500,
        shipprimeDefaultLengthCm: Number(form.shipprimeDefaultLengthCm) || 15,
        shipprimeDefaultBreadthCm: Number(form.shipprimeDefaultBreadthCm) || 10,
        shipprimeDefaultHeightCm: Number(form.shipprimeDefaultHeightCm) || 8,
        shipprimeHsnCode: form.shipprimeHsnCode.trim() || "330300",
      });
      setDraft({});
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await testShipprimeConnection();
      setTestResult(res);
      showToast(
        res.connected
          ? `ShipPrime connected • Wallet ₹${res.wallet?.balance ?? 0}`
          : res.message || "ShipPrime connection failed"
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "ShipPrime test failed";
      setTestResult({ connected: false, message });
      showToast(message);
    } finally {
      setTesting(false);
    }
  };

  const allCourierChoices = Array.from(
    new Set([...KNOWN_COURIERS, ...form.shipprimePreferredTpls])
  );

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5 rounded-xl border border-[#C5A059] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D7] pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#B88933]">
            <Truck className="h-4 w-4" /> ShipPrime Logistics Integration
          </p>
          <h2 className="mt-1 font-serif text-xl font-semibold">
            Courier Automation, Pickup Warehouse &amp; Default Box Size
          </h2>
          <p className="text-xs text-neutral-500">
            Configure live checkout shipping rates, auto-order push on Cashfree
            payment, preferred couriers, and default parcel weight/dimensions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={testing}
          className="inline-flex items-center gap-2 rounded-lg border border-[#121212] bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#121212] hover:bg-[#121212] hover:text-white disabled:opacity-60"
        >
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <PlugZap className="h-3.5 w-3.5 text-[#B88933]" />
          )}
          {testing ? "Testing..." : "Test ShipPrime & Wallet"}
        </button>
      </div>

      {testResult && (
        <div
          className={`rounded-lg border p-3.5 text-xs ${
            testResult.connected
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              {testResult.connected
                ? `Connected to ShipPrime (${testResult.baseUrl || "https://api.shipprime.live"})`
                : `Connection issue: ${testResult.message}`}
            </span>
            {testResult.wallet && (
              <span className="inline-flex items-center gap-1.5 rounded bg-white px-2.5 py-1 font-mono text-xs text-emerald-800 border border-emerald-200">
                <Wallet className="h-3.5 w-3.5 text-[#B88933]" />
                Wallet: ₹{testResult.wallet.balance.toLocaleString("en-IN")}
              </span>
            )}
          </div>
          {testResult.wallet?.walletBanned && (
            <p className="mt-1 font-semibold text-red-700">
              Warning: ShipPrime wallet is marked banned/suspended.
            </p>
          )}
          {testResult.sampleQuote && (
            <div className="mt-2 space-y-1 text-[11px] text-emerald-800">
              <p>
                Sample route {testResult.pickupPincode} →{" "}
                {testResult.sampleQuote.deliveryPincode}: Zone{" "}
                <strong>{testResult.sampleQuote.zone || "N/A"}</strong>
                {testResult.sampleQuote.minDays != null &&
                testResult.sampleQuote.maxDays != null
                  ? ` • ${testResult.sampleQuote.minDays}-${testResult.sampleQuote.maxDays} days`
                  : ""}
                {testResult.sampleQuote.cheapestRate
                  ? ` • Best: ${testResult.sampleQuote.cheapestRate.courier} ₹${testResult.sampleQuote.cheapestRate.totalCharge}`
                  : ""}
              </p>
              {testResult.sampleQuote.rates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {testResult.sampleQuote.rates.map((r) => (
                    <span
                      key={r.courier}
                      className="rounded border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-medium"
                    >
                      {r.courier}: ₹{r.totalCharge}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Automation Toggles */}
      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-[#E8E2D7] p-3.5 hover:border-[#C5A059]">
          <div>
            <p className="text-sm font-semibold text-[#121212]">
              Live Courier Rates at Checkout
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Calculates exact ShipPrime delivery charge by customer pincode &amp;
              parcel weight.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.shipprimeLiveRatesEnabled}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                shipprimeLiveRatesEnabled: e.target.checked,
              }))
            }
            className="mt-1 h-4 w-4 accent-[#C5A059]"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-[#E8E2D7] p-3.5 hover:border-[#C5A059]">
          <div>
            <p className="text-sm font-semibold text-[#121212]">
              Auto-Create Order on Payment
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Automatically pushes paid online orders to ShipPrime via{" "}
              <code>POST /v1/forward</code>.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.shipprimeAutoCreateOrder}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                shipprimeAutoCreateOrder: e.target.checked,
              }))
            }
            className="mt-1 h-4 w-4 accent-[#C5A059]"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-[#E8E2D7] p-3.5 hover:border-[#C5A059]">
          <div>
            <p className="text-sm font-semibold text-[#121212]">
              Auto-Pack &amp; Assign AWB Immediately
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              When OFF, orders stay <strong>CONFIRMED</strong> until you pick a
              courier &amp; pack in Orders.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.shipprimeAutoPack}
            onChange={(e) =>
              setDraft((p) => ({ ...p, shipprimeAutoPack: e.target.checked }))
            }
            className="mt-1 h-4 w-4 accent-[#C5A059]"
          />
        </label>
      </div>

      {/* Preferred Couriers */}
      <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
            Preferred Logistics Partners (<code>preferredTpls</code>)
          </p>
          <span className="text-[11px] text-neutral-500">
            Perfumes / liquids: prefer surface partners like Xpressbees, DTDC,
            Shadowfax, Delhivery.
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {allCourierChoices.map((courier) => {
            const active = form.shipprimePreferredTpls.includes(courier);
            return (
              <label
                key={courier}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#121212] bg-[#121212] text-[#D6B166]"
                    : "border-[#E8E2D7] bg-white text-neutral-600 hover:border-[#C5A059]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleCourier(courier)}
                  className="sr-only"
                />
                {courier}
              </label>
            );
          })}
        </div>
      </div>

      {/* Pickup Warehouse Address */}
      <div className="space-y-3 border-t border-[#E8E2D7] pt-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
          Pickup Warehouse Address &amp; HSN Code
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Pickup Contact / Store Name
            </label>
            <input
              type="text"
              required
              value={form.shipprimePickupName}
              onChange={(e) =>
                setDraft((p) => ({ ...p, shipprimePickupName: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Pickup Mobile (10 Digits)
            </label>
            <input
              type="text"
              required
              maxLength={10}
              value={form.shipprimePickupPhone}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimePickupPhone: e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 10),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm font-mono outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Pickup Pincode (6 Digits)
            </label>
            <input
              type="text"
              required
              maxLength={6}
              value={form.shipprimePickupPincode}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimePickupPincode: e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm font-mono outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Perfumes HSN Code
            </label>
            <input
              type="text"
              required
              value={form.shipprimeHsnCode}
              onChange={(e) =>
                setDraft((p) => ({ ...p, shipprimeHsnCode: e.target.value }))
              }
              placeholder="330300"
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm font-mono outline-none focus:border-[#C5A059]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Warehouse Address Line 1
            </label>
            <input
              type="text"
              required
              value={form.shipprimePickupAddress1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimePickupAddress1: e.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Address Line 2 / Locality
            </label>
            <input
              type="text"
              value={form.shipprimePickupAddress2}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimePickupAddress2: e.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              City
            </label>
            <input
              type="text"
              required
              value={form.shipprimePickupCity}
              onChange={(e) =>
                setDraft((p) => ({ ...p, shipprimePickupCity: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              State
            </label>
            <input
              type="text"
              required
              value={form.shipprimePickupState}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimePickupState: e.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
        </div>
      </div>

      {/* Default Packed Box Weight & Dimensions */}
      <div className="space-y-3 border-t border-[#E8E2D7] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-600">
            <PackageCheck className="h-3.5 w-3.5 text-[#B88933]" /> Default Packed
            Box Weight &amp; Dimensions
          </p>
          <span className="text-[11px] text-neutral-500">
            Used when per-variant size/weight isn&apos;t specified in Products.
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Default Weight (Grams)
            </label>
            <input
              type="number"
              min={50}
              step={10}
              required
              value={form.shipprimeDefaultWeightGrams}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimeDefaultWeightGrams: Number(e.target.value),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Length (cm)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              required
              value={form.shipprimeDefaultLengthCm}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimeDefaultLengthCm: Number(e.target.value),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Breadth (cm)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              required
              value={form.shipprimeDefaultBreadthCm}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimeDefaultBreadthCm: Number(e.target.value),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Height (cm)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              required
              value={form.shipprimeDefaultHeightCm}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  shipprimeDefaultHeightCm: Number(e.target.value),
                }))
              }
              className="mt-1 w-full rounded-lg border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#C5A059]"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E2D7] pt-4">
        <p className="text-[11px] text-neutral-500">
          API Token is read securely from Cloudflare Worker Secret{" "}
          <code className="rounded bg-[#FAF8F4] px-1.5 py-0.5 text-[#121212]">
            SHIPPRIME_API_TOKEN
          </code>
          . Webhook endpoint:{" "}
          <code className="rounded bg-[#FAF8F4] px-1.5 py-0.5 text-[#121212]">
            /api/shipping/shipprime/webhook
          </code>
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#121212] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#C5A059] hover:bg-neutral-800 disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save ShipPrime Settings"}
        </button>
      </div>
    </form>
  );
}
