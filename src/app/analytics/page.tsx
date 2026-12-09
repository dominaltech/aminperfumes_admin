"use client";

import React from "react";
import { Lock } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export default function AdminAnalyticsPage() {
  const { isAdmin, permissions, analytics } = useAdminState();

  if (!isAdmin && !permissions.canViewAnalytics) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Analytics Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Analytics &amp; sales summaries are currently hidden for Manager
          logins by Admin settings.
        </p>
      </div>
    );
  }

  const showSales =
    isAdmin || (permissions.canViewTotalSales && permissions.canViewPrices);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">
          Boutique &amp; Storefront Analytics
        </h1>
        <p className="text-xs text-neutral-500">
          Live SKU velocity, payment mode split, and combined channel revenue
          from Supabase.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-neutral-500">
            Combined Revenue
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold">
            {showSales ? formatINR(analytics?.combinedTotal ?? 0) : "Restricted"}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-neutral-500">
            Online Storefront
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold">
            {showSales ? formatINR(analytics?.onlineTotal ?? 0) : "Restricted"}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {analytics?.onlineOrdersCount ?? 0} orders
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-neutral-500">
            Offline Counter CRM
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold">
            {showSales ? formatINR(analytics?.offlineTotal ?? 0) : "Restricted"}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {analytics?.offlineBillsCount ?? 0} bills
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-neutral-500">
            Low Stock Alerts
          </p>
          <p className="mt-1 font-serif text-3xl font-semibold text-amber-800">
            {analytics?.lowStockVariants.length ?? 0} SKUs
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
          <h2 className="font-serif text-xl font-semibold">
            Top Selling Variants
          </h2>
          <div className="mt-4 divide-y divide-[#F4EFE6] text-xs">
            {(analytics?.topSkus ?? []).length === 0 ? (
              <p className="py-4 text-neutral-500">No sales recorded yet.</p>
            ) : (
              analytics!.topSkus.map((s) => (
                <div
                  key={s.sku}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-semibold">
                      {s.productName} ({s.mlSize})
                    </p>
                    <p className="font-mono text-[11px] text-neutral-500">
                      {s.sku}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{s.units} units</p>
                    {showSales && (
                      <p className="text-[11px] text-[#B88933]">
                        {formatINR(s.revenue)}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
          <h2 className="font-serif text-xl font-semibold">
            Counter Payment Modes
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            {Object.entries(
              analytics?.paymentBreakdown ?? {
                CASH: 0,
                UPI: 0,
                CARD: 0,
                SPLIT: 0,
              }
            ).map(([mode, count]) => (
              <div
                key={mode}
                className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-4"
              >
                <p className="text-[11px] font-semibold uppercase text-neutral-500">
                  {mode}
                </p>
                <p className="mt-1 font-serif text-2xl font-semibold">
                  {count} bills
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

