"use client";

import React, { useEffect, useState } from "react";
import { BellRing, Download, Lock, Save, Send, ShieldCheck } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";
import {
  DEFAULT_MANAGER_PERMISSIONS,
  ManagerPermissions,
  ShopSettings,
} from "@/lib/types";

const MANAGER_TOGGLE_ITEMS: Array<{
  key: keyof ManagerPermissions;
  label: string;
  desc: string;
}> = [
    {
      key: "canViewAnalytics",
      label: "Show Analytics & Charts",
      desc: "Allows Manager to view Analytics page and revenue charts in Admin & CRM.",
    },
    {
      key: "canViewTotalSales",
      label: "Show Total Sales & Revenue KPIs",
      desc: "Shows combined online/offline revenue totals and customer lifetime spend.",
    },
    {
      key: "canViewPrices",
      label: "Show Product Prices, MRP & Order/Bill Amounts",
      desc: "When OFF, prices and order/bill monetary amounts are masked across Admin & CRM.",
    },
    {
      key: "canViewReports",
      label: "Show Excel / CSV Reports",
      desc: "Allows Manager to access and export report tables.",
    },
    {
      key: "canManageProducts",
      label: "Allow Product & Variant Management",
      desc: "Allows Manager to view/edit products and ML variants.",
    },
    {
      key: "canManageStock",
      label: "Allow Stock & Audit Ledger Adjustments",
      desc: "Allows Manager to inspect stock alerts and post manual stock adjustments.",
    },
    {
      key: "canManageOrders",
      label: "Allow Online Order Fulfillment",
      desc: "Allows Manager to view online orders and update fulfillment status.",
    },
    {
      key: "canViewBills",
      label: "Allow Counter Billing & Offline Bills",
      desc: "Allows Manager to view offline bills and create counter bills in CRM.",
    },
    {
      key: "canViewCustomers",
      label: "Allow Customers Directory",
      desc: "Allows Manager to inspect customer contact details and visit counts.",
    },
    {
      key: "canManageMarketing",
      label: "Allow Banners & Coupons Management",
      desc: "Allows Manager to edit promotional banners and coupon codes.",
    },
    {
      key: "canApplyDiscounts",
      label: "Allow Manager to Apply Bill Discounts in CRM",
      desc: "When OFF, Managers cannot enter manual discounts during counter billing.",
    },
  ];

export default function AdminSettingsPage() {
  const {
    isAdmin,
    settings,
    updateSettings,
    canInstallApp,
    isAppInstalled,
    promptInstallApp,
    pushSupported,
    pushSubscribed,
    notificationPermission,
    enableWebPush,
    sendTestPush,
  } = useAdminState();
  const [form, setForm] = useState<ShopSettings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const DeviceSetupCard = (
    <div className="rounded-xl border border-[#C5A059] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D7] pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B88933]">
            Device App &amp; Background Alerts
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-semibold">
            Install App &amp; Push Notifications
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Receive instant order and pending payment alerts on this phone even
            when the app is closed.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
            pushSubscribed
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          {pushSubscribed ? "Notifications Active" : "Not Subscribed Yet"}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <button
          type="button"
          onClick={() => void promptInstallApp()}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-4 py-3 font-semibold text-[#141414] hover:border-[#B88933]"
        >
          <Download className="h-4 w-4 text-[#B88933]" />
          {isAppInstalled
            ? "App Already Installed"
            : canInstallApp
            ? "Install Admin App"
            : "Install App Guide"}
        </button>

        <button
          type="button"
          disabled={!pushSupported || enablingPush}
          onClick={async () => {
            setEnablingPush(true);
            try {
              await enableWebPush(true);
            } finally {
              setEnablingPush(false);
            }
          }}
          className="flex items-center justify-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-3 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-50"
        >
          <BellRing className="h-4 w-4" />
          {enablingPush
            ? "Activating..."
            : pushSubscribed
            ? "Refresh Notifications"
            : "Allow Notifications"}
        </button>

        <button
          type="button"
          disabled={sendingTest}
          onClick={async () => {
            setSendingTest(true);
            try {
              await sendTestPush();
            } finally {
              setSendingTest(false);
            }
          }}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#E8E2D7] bg-white px-4 py-3 font-semibold text-[#141414] hover:border-[#B88933] disabled:opacity-50"
        >
          <Send className="h-4 w-4 text-[#B88933]" />
          {sendingTest ? "Sending..." : "Test Notification"}
        </button>
      </div>

      {notificationPermission === "denied" && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
          Browser notifications are currently blocked for this site. Tap the
          lock/site icon in Chrome address bar &rarr; Permissions &rarr;
          Notifications &rarr; Allow, then tap Allow Notifications again.
        </p>
      )}
    </div>
  );

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        {DeviceSetupCard}
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
          <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
          <h1 className="mt-3 font-serif text-2xl font-semibold">
            Admin Access Only
          </h1>
          <p className="mt-1 text-neutral-500">
            Shop settings and Manager visibility toggles can only be edited by
            an Admin account.
          </p>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="space-y-6">
        {DeviceSetupCard}
        <p className="text-xs text-neutral-500">Loading shop settings...</p>
      </div>
    );
  }

  const toggleManagerPerm = (key: keyof ManagerPermissions) => {
    setForm((prev) =>
      prev
        ? {
          ...prev,
          managerPermissions: {
            ...(prev.managerPermissions ?? DEFAULT_MANAGER_PERMISSIONS),
            [key]: !prev.managerPermissions[key],
          },
        }
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">
          Shop Settings &amp; Manager Permission Toggles
        </h1>
        <p className="text-xs text-neutral-500">
          Synced live across Storefront checkout fees, counter receipts, and
          Manager access controls.
        </p>
      </div>

      {DeviceSetupCard}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Manager Permission Toggles Panel */}
        <div className="rounded-xl border border-[#C5A059] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D7] pb-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#B88933]">
                <ShieldCheck className="h-4 w-4" /> Manager Access &amp;
                Visibility Controls
              </p>
              <h2 className="mt-1 font-serif text-xl font-semibold">
                Toggle What Managers Can View in Admin &amp; CRM
              </h2>
            </div>
            <span className="rounded-full bg-[#0E0E10] px-3 py-1 text-[10px] font-bold uppercase text-[#D6B166]">
              Admin-Only Control
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {MANAGER_TOGGLE_ITEMS.map((item) => {
              const enabled = Boolean(form.managerPermissions[item.key]);
              return (
                <label
                  key={item.key}
                  className={`flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-4 transition-colors ${enabled
                      ? "border-[#C5A059] bg-[#FAF8F4]"
                      : "border-[#E8E2D7] bg-white"
                    }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#141414]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      {item.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleManagerPerm(item.key)}
                    className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? "bg-[#0E0E10]" : "bg-neutral-300"
                      }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full transition-transform ${enabled
                          ? "translate-x-5 bg-[#D6B166]"
                          : "translate-x-1 bg-white"
                        }`}
                    />
                  </button>
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-6 space-y-4 text-xs">
            <h2 className="font-serif text-xl font-semibold">
              Shop, GST &amp; Thermal Receipt Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Shop Name
                </label>
                <input
                  value={form.shopName}
                  onChange={(e) =>
                    setForm({ ...form, shopName: e.target.value })
                  }
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  GSTIN
                </label>
                <input
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Support Phone
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Concierge Email
                </label>
                <input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Boutique Address
              </label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Thermal &amp; Tax Invoice Footer
              </label>
              <textarea
                rows={2}
                value={form.invoiceFooter}
                onChange={(e) =>
                  setForm({ ...form, invoiceFooter: e.target.value })
                }
                className="mt-1 w-full border border-[#E8E2D7] p-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Delivery Charge (₹)
                </label>
                <input
                  type="number"
                  value={form.deliveryCharge}
                  onChange={(e) =>
                    setForm({ ...form, deliveryCharge: Number(e.target.value) })
                  }
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Free Delivery Above (₹)
                </label>
                <input
                  type="number"
                  value={form.freeDeliveryAbove}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      freeDeliveryAbove: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-semibold uppercase tracking-wider text-neutral-600">
                  Default Low Stock Alert
                </label>
                <input
                  type="number"
                  value={form.lowStockDefault}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lowStockDefault: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.helperCanDiscount}
                onChange={(e) =>
                  setForm({ ...form, helperCanDiscount: e.target.checked })
                }
                className="h-4 w-4 accent-[#B88933]"
              />
              Allow Counter Helpers to apply bill discounts in CRM app
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 bg-[#0E0E10] px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />{" "}
              {saving ? "Saving..." : "Save Settings & Toggles"}
            </button>
          </div>

          <aside className="rounded-xl border border-[#E8E2D7] bg-white p-5 h-fit">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B88933]">
              Live 80mm Receipt Preview
            </p>
            <div className="mt-4 border border-dashed border-neutral-400 bg-white p-4 font-mono text-[11px]">
              <div className="border-b border-dashed border-neutral-300 pb-2 text-center">
                <p className="text-sm font-bold uppercase">{form.shopName}</p>
                <p className="text-[10px]">{form.address}</p>
                <p className="text-[10px]">Ph: {form.phone}</p>
                <p className="text-[10px]">GSTIN: {form.gstin}</p>
              </div>
              <div className="my-3 space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span>Sample Item (50ml) ×1</span>
                  <span>{formatINR(3899)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-neutral-300 pt-1 font-bold">
                  <span>TOTAL (UPI)</span>
                  <span>{formatINR(3899)}</span>
                </div>
              </div>
              <p className="border-t border-dashed border-neutral-300 pt-2 text-center text-[9px] text-neutral-500">
                {form.invoiceFooter}
              </p>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}

