"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, MapPin, Phone, Printer, RefreshCcw, Search, Truck, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatDateIST, formatINR } from "@/lib/format";
import { OnlineOrder, OnlineOrderStatus } from "@/lib/types";

const STATUSES: OnlineOrderStatus[] = [
  "PLACED",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

function formatShippingAddress(addr?: {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
}) {
  if (!addr) return "";
  return [addr.line1, addr.line2, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(", ");
}

export default function AdminOrdersPage() {
  const {
    isAdmin,
    permissions,
    orders,
    paymentSessions,
    updateOrderStatus,
    refundOrder,
    settings,
  } = useAdminState();
  const [viewMode, setViewMode] = useState<"ORDERS" | "ATTEMPTS">("ORDERS");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState<OnlineOrder | null>(null);

  if (!isAdmin && !permissions.canManageOrders) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Online Orders Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Online order management is hidden for Manager logins by Admin
          settings.
        </p>
      </div>
    );
  }

  const showPrices = isAdmin || permissions.canViewPrices;

  const filtered = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.orderStatus !== statusFilter) return false;
    if (
      query.trim() &&
      !o.orderNo.toLowerCase().includes(query.toLowerCase()) &&
      !o.customerName.toLowerCase().includes(query.toLowerCase()) &&
      !o.customerPhone.includes(query)
    ) {
      return false;
    }
    return true;
  });

  const incompleteSessions = paymentSessions.filter((s) => s.status !== "PAID");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Online Orders
          </h1>
          <p className="text-xs text-neutral-500">
            Confirmed orders &amp; pending / incomplete checkout attempts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(isAdmin || permissions.canManageOrders) && (
            <Link
              href="/delivery"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5A059] bg-white px-3 py-2 text-xs font-semibold text-[#141414] hover:bg-[#FAF8F4]"
            >
              <Truck className="h-3.5 w-3.5 text-[#B88933]" />
              Delivery Fee:{" "}
              {settings?.deliveryCharge
                ? `${formatINR(settings.deliveryCharge)}${
                    settings.freeDeliveryAbove > 0
                      ? ` (Free ${formatINR(settings.freeDeliveryAbove)}+)`
                      : " (All Orders)"
                  }`
                : "Free"}
            </Link>
          )}
          <div className="flex rounded-lg border border-[#E8E2D7] bg-white p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewMode("ORDERS")}
            className={`rounded-md px-3 py-1.5 ${
              viewMode === "ORDERS"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "text-neutral-600"
            }`}
          >
            Confirmed ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("ATTEMPTS")}
            className={`rounded-md px-3 py-1.5 ${
              viewMode === "ATTEMPTS"
                ? "bg-[#0E0E10] text-[#D6B166]"
                : "text-neutral-600"
            }`}
          >
            Pending / Incomplete ({incompleteSessions.length})
          </button>
        </div>
        </div>
      </div>

      {viewMode === "ATTEMPTS" ? (
        <>
          <div className="space-y-3 md:hidden">
            {incompleteSessions.length === 0 ? (
              <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs text-neutral-500">
                No pending or incomplete online checkouts recorded.
              </div>
            ) : (
              incompleteSessions.map((s) => {
                const fullAddr = formatShippingAddress(s.address) || s.city;
                return (
                  <div
                    key={s.id}
                    className="space-y-2 rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#141414]">
                          {s.customerName}
                        </p>
                        <p className="font-mono text-[11px] text-neutral-600">
                          +91 {s.customerPhone}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          s.status === "FAILED"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {s.status === "STARTED" ? "PAYMENT PENDING" : s.status}
                      </span>
                    </div>
                    {fullAddr && (
                      <p className="flex items-start gap-1 text-[11px] text-neutral-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B88933]" />
                        <span>{fullAddr}</span>
                      </p>
                    )}
                    {s.items && s.items.length > 0 && (
                      <div className="text-[11px] text-neutral-600">
                        {s.items.map((it, idx) => (
                          <p key={idx}>
                            {it.productName} ({it.mlSize}) &times; {it.qty}
                          </p>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-[#F4EFE6] pt-2">
                      <span className="text-[11px] text-neutral-500">
                        {formatDateIST(s.createdAt)}
                      </span>
                      <span className="font-bold text-[#141414]">
                        {showPrices && s.total != null
                          ? formatINR(s.total)
                          : "Hidden"}
                      </span>
                    </div>
                    {s.failureReason && (
                      <p className="text-[11px] text-red-700">
                        {s.failureReason}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Checkout Time</th>
                  <th className="px-4 py-3">Customer &amp; Phone</th>
                  <th className="px-4 py-3">Shipping Address</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status &amp; Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EFE6]">
                {incompleteSessions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-neutral-500"
                    >
                      No pending or incomplete online checkouts recorded.
                    </td>
                  </tr>
                ) : (
                  incompleteSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-[11px] font-bold">
                          {s.cashfreeOrderId}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {formatDateIST(s.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold">{s.customerName}</p>
                        <p className="font-mono text-[11px] text-neutral-500">
                          +91 {s.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-neutral-600">
                        {formatShippingAddress(s.address) || s.city || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-[11px]">
                        {(s.items ?? []).map((it, idx) => (
                          <p key={idx}>
                            {it.productName} ({it.mlSize}) &times; {it.qty}
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 font-bold">
                        {showPrices && s.total != null
                          ? formatINR(s.total)
                          : "Hidden"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            s.status === "FAILED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {s.status === "STARTED" ? "PAYMENT PENDING" : s.status}
                        </span>
                        {s.failureReason && (
                          <p className="mt-1 text-[11px] text-neutral-600">
                            {s.failureReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-60 flex-1 sm:max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search order #, customer, phone..."
                className="w-full rounded-lg border border-[#E8E2D7] bg-white py-2 pl-9 pr-3 text-xs outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["ALL", ...STATUSES].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold uppercase sm:px-3 sm:text-[11px] ${
                    statusFilter === s
                      ? "bg-[#0E0E10] text-[#D6B166]"
                      : "border border-[#E8E2D7] bg-white text-neutral-600"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile Order Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((ord) => {
              const fullAddr = formatShippingAddress(ord.address);
              return (
                <div
                  key={ord.id}
                  className="space-y-2.5 rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#141414]">{ord.orderNo}</p>
                      <p className="text-[11px] text-neutral-500">
                        {formatDateIST(ord.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">
                        {showPrices ? formatINR(ord.total) : "Hidden"}
                      </p>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          ord.paymentStatus === "REFUNDED"
                            ? "text-purple-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 border-t border-[#F4EFE6] pt-2">
                    <p className="font-semibold text-[#141414]">
                      {ord.customerName}
                    </p>
                    <p className="flex items-center gap-1 font-mono text-[11px] text-neutral-600">
                      <Phone className="h-3 w-3 text-[#B88933]" /> +91{" "}
                      {ord.customerPhone}
                    </p>
                    {fullAddr && (
                      <p className="flex items-start gap-1 text-[11px] text-neutral-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B88933]" />
                        <span>{fullAddr}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-0.5 border-t border-[#F4EFE6] pt-2 text-[11px]">
                    {ord.items.map((i) => (
                      <p key={i.variantId}>
                        {i.productName} ({i.mlSize}) &times; {i.qty}
                      </p>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[#F4EFE6] pt-2.5">
                    <select
                      value={ord.orderStatus}
                      onChange={(e) =>
                        void updateOrderStatus(
                          ord.id,
                          e.target.value as OnlineOrderStatus
                        )
                      }
                      className="flex-1 rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {showPrices && (
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(ord)}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold"
                      >
                        <Printer className="h-3.5 w-3.5" /> Invoice
                      </button>
                    )}
                    {isAdmin && ord.paymentStatus !== "REFUNDED" && (
                      <button
                        type="button"
                        onClick={() => void refundOrder(ord.id)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 font-semibold text-red-700"
                      >
                        <RefreshCcw className="h-3.5 w-3.5" /> Refund
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer &amp; Shipping Address</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EFE6]">
                {filtered.map((ord) => {
                  const fullAddr = formatShippingAddress(ord.address);
                  return (
                    <tr key={ord.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-bold">{ord.orderNo}</p>
                        <p className="text-[11px] text-neutral-500">
                          {formatDateIST(ord.createdAt)}
                        </p>
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <p className="font-semibold">{ord.customerName}</p>
                        <p className="font-mono text-[11px] text-neutral-600">
                          +91 {ord.customerPhone}
                        </p>
                        {fullAddr && (
                          <p className="mt-0.5 text-[11px] text-neutral-500">
                            {fullAddr}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {ord.items.map((i) => (
                          <p key={i.variantId} className="text-[11px]">
                            {i.productName} ({i.mlSize}) &times; {i.qty}
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold">
                          {showPrices ? formatINR(ord.total) : "Price Hidden"}
                        </p>
                        <span
                          className={`text-[10px] font-semibold uppercase ${
                            ord.paymentStatus === "REFUNDED"
                              ? "text-purple-700"
                              : "text-emerald-700"
                          }`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={ord.orderStatus}
                          onChange={(e) =>
                            void updateOrderStatus(
                              ord.id,
                              e.target.value as OnlineOrderStatus
                            )
                          }
                          className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="space-x-2 px-4 py-3.5 text-right whitespace-nowrap">
                        {showPrices && (
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(ord)}
                            className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold hover:border-[#B88933]"
                          >
                            <Printer className="h-3.5 w-3.5" /> Invoice
                          </button>
                        )}
                        {isAdmin && ord.paymentStatus !== "REFUNDED" && (
                          <button
                            type="button"
                            onClick={() => void refundOrder(ord.id)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                          >
                            <RefreshCcw className="h-3.5 w-3.5" /> Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {invoiceOrder && showPrices && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-xs shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                Tax Invoice — {invoiceOrder.orderNo}
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 bg-[#0E0E10] px-3 py-1.5 font-semibold text-[#D6B166]"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
                <button type="button" onClick={() => setInvoiceOrder(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex justify-between border-b border-[#E8E2D7] pb-3">
                <div>
                  <p className="font-serif text-lg font-bold">
                    {settings?.shopName ?? "AMIN Perfumes"}
                  </p>
                  <p className="text-neutral-500">{settings?.address}</p>
                  {settings?.gstin && (
                    <p className="text-neutral-500">GSTIN: {settings.gstin}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-bold">{invoiceOrder.orderNo}</p>
                  <p>{formatDateIST(invoiceOrder.createdAt)}</p>
                </div>
              </div>
              <div className="border-b border-[#E8E2D7] pb-3">
                <p className="font-semibold">
                  {invoiceOrder.customerName} (+91 {invoiceOrder.customerPhone})
                </p>
                <p className="text-neutral-600">
                  {formatShippingAddress(invoiceOrder.address)}
                </p>
              </div>
              <div className="space-y-1.5 border-b border-[#E8E2D7] pb-3">
                {invoiceOrder.items.map((it) => (
                  <div key={it.variantId} className="flex justify-between">
                    <span>
                      {it.productName} ({it.mlSize}) &times; {it.qty}
                    </span>
                    <span>{formatINR((it.unitPrice ?? 0) * it.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-sm font-bold">
                <span>Grand Total</span>
                <span className="text-[#B88933]">
                  {formatINR(invoiceOrder.total)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
