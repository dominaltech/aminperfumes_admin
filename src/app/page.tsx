"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  IndianRupee,
  Lock,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR } from "@/lib/format";

export default function AdminDashboardPage() {
  const { isAdmin, permissions, orders, bills, products, analytics } =
    useAdminState();

  const showTotalSales =
    isAdmin || (permissions.canViewTotalSales && permissions.canViewPrices);
  const showAnalytics = isAdmin || permissions.canViewAnalytics;

  const onlineTotal = orders
    .filter((o) => o.orderStatus !== "CANCELLED")
    .reduce((acc, o) => acc + (o.total ?? 0), 0);
  const offlineTotal = bills
    .filter((b) => b.status === "ACTIVE")
    .reduce((acc, b) => acc + (b.total ?? 0), 0);
  const combinedTotal =
    analytics?.combinedTotal ?? onlineTotal + offlineTotal;

  const onlinePct =
    combinedTotal > 0 ? Math.round((onlineTotal / combinedTotal) * 100) : 50;
  const offlinePct = 100 - onlinePct;

  const dailySeries = analytics?.dailySeries ?? [];
  const maxDayVal = Math.max(
    1,
    ...dailySeries.map((d) => d.online + d.offline)
  );

  const lowStockVariants = products.flatMap((p) =>
    p.variants
      .filter((v) => v.stock <= v.lowStockThreshold)
      .map((v) => ({ product: p, variant: v }))
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#B88933]">
            Live Operations Overview
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#141414]">
            {isAdmin ? "Executive Dashboard" : "Manager Operations Dashboard"}
          </h1>
        </div>
        {showAnalytics && (
          <div className="flex gap-2">
            <Link
              href="/reports"
              className="border border-[#E8E2D7] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-[#B88933]"
            >
              Export Reports
            </Link>
            <Link
              href="/products"
              className="bg-[#0E0E10] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
            >
              + Add Perfume
            </Link>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {showTotalSales ? (
          <>
            <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Combined Total Sales</span>
                <IndianRupee className="h-4 w-4 text-[#B88933]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
                {formatINR(combinedTotal)}
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Live synced store &amp; counter records
              </p>
            </div>

            <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Online Storefront Sales</span>
                <ShoppingBag className="h-4 w-4 text-[#B88933]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
                {formatINR(analytics?.onlineTotal ?? onlineTotal)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {orders.length} online orders
              </p>
            </div>

            <div className="rounded-xl border border-[#E8E2D7] bg-white p-5">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Offline Counter CRM Sales</span>
                <Receipt className="h-4 w-4 text-[#B88933]" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
                {formatINR(analytics?.offlineTotal ?? offlineTotal)}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {bills.length} boutique counter bills
              </p>
            </div>
          </>
        ) : (
          <div className="sm:col-span-3 rounded-xl border border-[#E8E2D7] bg-white p-5 flex items-center gap-3 text-xs text-neutral-600">
            <Lock className="h-5 w-5 text-[#B88933] shrink-0" />
            <div>
              <p className="font-semibold text-[#141414]">
                Sales Totals &amp; Revenue Figures Restricted
              </p>
              <p className="mt-0.5 text-neutral-500">
                Your Manager account has total sales and price visibility hidden
                by Admin settings. You have {orders.length} online orders and{" "}
                {bills.length} counter bills in operational queues.
              </p>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-5">
          <div className="flex items-center justify-between text-xs text-amber-900">
            <span>Low Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-amber-700" />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-amber-900">
            {lowStockVariants.length} SKUs
          </p>
          <Link
            href="/stock"
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-900 underline"
          >
            Review central stock <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Revenue Split & Chart (only when analytics & sales allowed) */}
      {showAnalytics && showTotalSales ? (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold">
                  7-Day Online vs Offline Revenue
                </h2>
                <p className="text-xs text-neutral-500">
                  Live daily totals across Website &amp; Counter CRM
                </p>
              </div>
              <TrendingUp className="h-4 w-4 text-[#B88933]" />
            </div>

            <div className="mt-6 grid grid-cols-7 items-end gap-3 h-52 border-b border-[#E8E2D7] pb-2">
              {dailySeries.map((d) => {
                const onlineH = Math.round((d.online / maxDayVal) * 165);
                const offlineH = Math.round((d.offline / maxDayVal) * 165);
                return (
                  <div
                    key={d.day}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <div className="flex w-full items-end justify-center gap-1 h-44">
                      <div
                        style={{ height: `${Math.max(4, onlineH)}px` }}
                        className="w-3.5 rounded-t bg-[#0E0E10]"
                        title={`Online: ${formatINR(d.online)}`}
                      />
                      <div
                        style={{ height: `${Math.max(4, offlineH)}px` }}
                        className="w-3.5 rounded-t bg-[#C69749]"
                        title={`Offline: ${formatINR(d.offline)}`}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-neutral-600">
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-6 text-xs text-neutral-600">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0E0E10]" /> Online
                Storefront
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#C69749]" /> Offline
                CRM
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8E2D7] bg-white p-6 space-y-5">
            <div>
              <h2 className="font-serif text-xl font-semibold">
                Channel Revenue Split
              </h2>
              <p className="text-xs text-neutral-500">
                Share between Website &amp; Counter POS
              </p>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-[#EFE9DC] flex">
              <div
                style={{ width: `${onlinePct}%` }}
                className="bg-[#0E0E10]"
              />
              <div
                style={{ width: `${offlinePct}%` }}
                className="bg-[#C69749]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <p className="text-neutral-500">Online Share</p>
                <p className="mt-1 text-lg font-bold">{onlinePct}%</p>
              </div>
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <p className="text-neutral-500">Offline POS Share</p>
                <p className="mt-1 text-lg font-bold text-[#B88933]">
                  {offlinePct}%
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Low Stock & Recent Operational Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        {(isAdmin || permissions.canManageStock) && (
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold">
                Low Stock Variants
              </h2>
              <Link
                href="/stock"
                className="text-xs font-semibold text-[#B88933] hover:underline"
              >
                Manage Stock →
              </Link>
            </div>
            <div className="mt-4 divide-y divide-[#F4EFE6]">
              {lowStockVariants.length === 0 ? (
                <p className="py-4 text-xs text-neutral-500">
                  All perfume variants are stocked above thresholds.
                </p>
              ) : (
                lowStockVariants.slice(0, 6).map(({ product, variant }) => (
                  <div
                    key={variant.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Package className="h-4 w-4 text-amber-700" />
                      <div>
                        <p className="font-semibold">
                          {product.name} ({variant.mlSize})
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          SKU: {variant.sku}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      {variant.stock} left
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {(isAdmin || permissions.canManageOrders) && (
          <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold">
                Recent Online Orders
              </h2>
              <Link
                href="/orders"
                className="text-xs font-semibold text-[#B88933] hover:underline"
              >
                All Orders →
              </Link>
            </div>
            <div className="mt-4 divide-y divide-[#F4EFE6]">
              {orders.length === 0 ? (
                <p className="py-4 text-xs text-neutral-500">
                  No online orders yet.
                </p>
              ) : (
                orders.slice(0, 5).map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold">
                        {ord.orderNo} • {ord.customerName}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {ord.items.length} item(s) • {ord.orderStatus}
                      </p>
                    </div>
                    <span className="font-bold">
                      {permissions.canViewPrices || isAdmin
                        ? formatINR(ord.total)
                        : "Hidden"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

