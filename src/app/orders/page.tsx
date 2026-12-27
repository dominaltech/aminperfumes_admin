"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  PackageCheck,
  Phone,
  Printer,
  RefreshCcw,
  RefreshCw,
  Search,
  Truck,
  X,
} from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatDateIST, formatINR } from "@/lib/format";
import { OnlineOrder, OnlineOrderStatus, ShipprimeRateOption } from "@/lib/types";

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

function ShipprimeOrderBadge({ order }: { order: OnlineOrder }) {
  if (order.awbCode) {
    return (
      <div className="mt-1 space-y-0.5 text-[10px]">
        <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
          <PackageCheck className="h-3 w-3" />
          {order.courierName || "ShipPrime"} • {order.awbCode}
        </span>
        {order.shipprimeStatus && (
          <p className="text-neutral-500">
            SP: {order.shipprimeStatus}
            {order.estimatedDelivery ? ` • ETD ${order.estimatedDelivery}` : ""}
          </p>
        )}
      </div>
    );
  }
  if (order.shipprimeOrderId) {
    return (
      <span className="mt-1 inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        <Truck className="h-3 w-3" />
        SP #{order.shipprimeOrderId} ({order.shipprimeStatus || "CONFIRMED"})
      </span>
    );
  }
  if (order.shipprimeSyncError) {
    return (
      <span
        title={order.shipprimeSyncError}
        className="mt-1 inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700"
      >
        <AlertTriangle className="h-3 w-3" />
        SP Sync Failed
      </span>
    );
  }
  return (
    <span className="mt-1 inline-block rounded bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
      Not pushed to ShipPrime
    </span>
  );
}

export default function AdminOrdersPage() {
  const {
    isAdmin,
    permissions,
    orders,
    paymentSessions,
    updateOrderStatus,
    refundOrder,
    fetchOrderCourierRates,
    runOrderShipprimeAction,
    settings,
    showToast,
  } = useAdminState();
  const [viewMode, setViewMode] = useState<"ORDERS" | "ATTEMPTS">("ORDERS");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState<OnlineOrder | null>(null);
  const [labelOrder, setLabelOrder] = useState<OnlineOrder | null>(null);
  const [printedBillIds, setPrintedBillIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("amin_printed_bills");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const markBillPrinted = (orderId: string) => {
    setPrintedBillIds((prev) => {
      if (prev.includes(orderId)) return prev;
      const next = [...prev, orderId];
      try {
        window.localStorage.setItem("amin_printed_bills", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const triggerStoreBillPrint = (ord: OnlineOrder) => {
    markBillPrinted(ord.id);
    window.print();
  };
  const [shipOrderId, setShipOrderId] = useState<string | null>(null);

  // ShipPrime modal state
  const shipOrder = shipOrderId
    ? orders.find((o) => o.id === shipOrderId) ?? null
    : null;
  const [pkgWeightGrams, setPkgWeightGrams] = useState<number>(500);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [courierRates, setCourierRates] = useState<ShipprimeRateOption[]>([]);
  const [eddInfo, setEddInfo] = useState<{
    zone?: string;
    minDays?: number | null;
    maxDays?: number | null;
  } | null>(null);
  const [selectedCourier, setSelectedCourier] = useState<string>("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const openShipModal = (ord: OnlineOrder) => {
    const initialGrams =
      ord.packageWeightKg != null
        ? Math.max(50, Math.round(ord.packageWeightKg * 1000))
        : settings?.shipprimeDefaultWeightGrams ?? 500;
    setShipOrderId(ord.id);
    setPkgWeightGrams(initialGrams);
    setSelectedCourier(ord.courierName ? ord.courierName.toUpperCase() : "");
    setRatesError(null);
    setCourierRates([]);
    setEddInfo(
      ord.shipprimeZone ? { zone: ord.shipprimeZone, minDays: null, maxDays: null } : null
    );

    if (!ord.awbCode && ord.orderStatus !== "CANCELLED") {
      setRatesLoading(true);
      fetchOrderCourierRates(ord.id, { weightGrams: initialGrams })
        .then((res) => {
          setCourierRates(res.rates);
          setEddInfo({
            zone: res.zone,
            minDays: res.minDays,
            maxDays: res.maxDays,
          });
          if (res.selectedRate && !ord.courierName) {
            setSelectedCourier(res.selectedRate.courier);
          }
        })
        .catch((err) => {
          setCourierRates([]);
          setRatesError(
            err instanceof Error
              ? err.message
              : "Could not load ShipPrime courier rates"
          );
        })
        .finally(() => setRatesLoading(false));
    } else {
      setRatesLoading(false);
    }
  };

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
      !o.customerPhone.includes(query) &&
      !(o.awbCode ?? "").toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const incompleteSessions = paymentSessions.filter((s) => s.status !== "PAID");

  const handleLoadRates = async () => {
    if (!shipOrder) return;
    setRatesLoading(true);
    setRatesError(null);
    try {
      const res = await fetchOrderCourierRates(shipOrder.id, {
        weightGrams: pkgWeightGrams,
      });
      setCourierRates(res.rates);
      setEddInfo({
        zone: res.zone,
        minDays: res.minDays,
        maxDays: res.maxDays,
      });
      if (res.selectedRate && !selectedCourier) {
        setSelectedCourier(res.selectedRate.courier);
      }
    } catch (err) {
      setRatesError(
        err instanceof Error ? err.message : "Could not load courier rates"
      );
    } finally {
      setRatesLoading(false);
    }
  };

  const handleShipprimeAction = async (
    action: "create" | "pack" | "track" | "cancel"
  ) => {
    if (!shipOrder) return;
    setActionLoading(action);
    try {
      await runOrderShipprimeAction(shipOrder.id, {
        action,
        courier: selectedCourier || undefined,
        weightGrams: pkgWeightGrams,
        autoPack: action === "pack",
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "ShipPrime action failed"
      );
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Online Orders
          </h1>
          <p className="text-xs text-neutral-500">
            Confirmed orders, ShipPrime dispatch &amp; pending checkout attempts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(isAdmin || permissions.canManageOrders) && (
            <Link
              href="/delivery"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5A059] bg-white px-3 py-2 text-xs font-semibold text-[#141414] hover:bg-[#FAF8F4]"
            >
              <Truck className="h-3.5 w-3.5 text-[#B88933]" />
              {settings?.shipprimeLiveRatesEnabled
                ? `ShipPrime Live • ${settings.shipprimeDefaultWeightGrams}g`
                : settings?.deliveryCharge
                ? `Delivery Fee: ${formatINR(settings.deliveryCharge)}`
                : "Delivery: Free"}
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
                placeholder="Search order #, AWB, customer, phone..."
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
                      <ShipprimeOrderBadge order={ord} />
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
                    <button
                      type="button"
                      onClick={() => openShipModal(ord)}
                      className="inline-flex items-center gap-1 rounded bg-[#0E0E10] px-2.5 py-1.5 font-semibold text-[#D6B166]"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      {ord.awbCode ? "Track / Label" : "ShipPrime"}
                    </button>
                    {ord.awbCode && (
                      <button
                        type="button"
                        onClick={() => setLabelOrder(ord)}
                        className="inline-flex items-center gap-1 rounded border border-[#C5A059] bg-[#FAF8F4] px-2.5 py-1.5 font-semibold text-[#8A6421]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Label
                      </button>
                    )}
                    {showPrices && (
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(ord)}
                        className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold"
                      >
                        <Printer className="h-3.5 w-3.5" />{" "}
                        {printedBillIds.includes(ord.id)
                          ? "Reprint Bill"
                          : "Print Bill"}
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
                  <th className="px-4 py-3">Order &amp; ShipPrime</th>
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
                        <ShipprimeOrderBadge order={ord} />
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
                        <button
                          type="button"
                          onClick={() => openShipModal(ord)}
                          className="inline-flex items-center gap-1 rounded bg-[#0E0E10] px-2.5 py-1.5 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          {ord.awbCode ? "Track / Label" : "Ship / AWB"}
                        </button>
                        {ord.awbCode && (
                          <button
                            type="button"
                            onClick={() => setLabelOrder(ord)}
                            className="inline-flex items-center gap-1 rounded border border-[#C5A059] bg-[#FAF8F4] px-2.5 py-1.5 font-semibold text-[#8A6421] hover:bg-[#F4EFE6]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" /> Label
                          </button>
                        )}
                        {showPrices && (
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(ord)}
                            className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold hover:border-[#B88933]"
                          >
                            <Printer className="h-3.5 w-3.5" />{" "}
                            {printedBillIds.includes(ord.id)
                              ? "Reprint Bill"
                              : "Print Bill"}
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

      {/* ShipPrime Fulfillment & Tracking Modal */}
      {shipOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 sm:p-6 text-xs shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B88933]">
                  ShipPrime Fulfillment &amp; Dispatch
                </p>
                <h2 className="font-serif text-xl font-semibold">
                  {shipOrder.orderNo} — {shipOrder.customerName}
                </h2>
                <p className="text-[11px] text-neutral-500">
                  {formatShippingAddress(shipOrder.address)}
                </p>
              </div>
              <button type="button" onClick={() => setShipOrderId(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {shipOrder.shipprimeSyncError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">ShipPrime Sync Notice</p>
                  <p>{shipOrder.shipprimeSyncError}</p>
                </div>
              </div>
            )}

            {/* Current Shipment Status Summary */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3">
                <p className="text-[10px] font-bold uppercase text-neutral-500">
                  ShipPrime Order
                </p>
                <p className="mt-1 font-mono font-semibold">
                  {shipOrder.shipprimeOrderId
                    ? `#${shipOrder.shipprimeOrderId}`
                    : "Not pushed yet"}
                </p>
                {(eddInfo?.zone || shipOrder.shipprimeZone) && (
                  <p className="font-mono text-[10px] text-neutral-500">
                    Zone: {eddInfo?.zone || shipOrder.shipprimeZone}
                  </p>
                )}
              </div>
              <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3">
                <p className="text-[10px] font-bold uppercase text-neutral-500">
                  Courier &amp; AWB
                </p>
                <p className="mt-1 font-semibold">
                  {shipOrder.courierName || "Unassigned"}
                </p>
                <p className="font-mono text-[11px] text-[#B88933]">
                  {shipOrder.awbCode || "No AWB yet"}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-3">
                <p className="text-[10px] font-bold uppercase text-neutral-500">
                  Status / ETD
                </p>
                <p className="mt-1 font-semibold">
                  {shipOrder.shipprimeStatus || shipOrder.orderStatus}
                </p>
                {shipOrder.estimatedDelivery ? (
                  <p className="text-[10px] text-neutral-500">
                    ETD: {shipOrder.estimatedDelivery}
                  </p>
                ) : eddInfo?.minDays != null && eddInfo?.maxDays != null ? (
                  <p className="text-[10px] text-neutral-500">
                    Est. {eddInfo.minDays}-{eddInfo.maxDays} days
                  </p>
                ) : null}
              </div>
            </div>

            {/* Parcel Weight & Courier Selection (Editable before AWB) */}
            {!shipOrder.awbCode && (
              <div className="rounded-lg border border-[#E8E2D7] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                    <Box className="h-3.5 w-3.5 text-[#B88933]" />
                    Packed Weight &amp; Live Courier Rates
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleLoadRates()}
                    disabled={ratesLoading}
                    className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1 text-[11px] font-semibold hover:border-[#B88933]"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${ratesLoading ? "animate-spin" : ""}`}
                    />
                    Refresh Rates
                  </button>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-48">
                    <label className="text-[10px] font-semibold text-neutral-500">
                      Weight (Grams)
                    </label>
                    <input
                      type="number"
                      step={50}
                      min={50}
                      value={pkgWeightGrams}
                      onChange={(e) => setPkgWeightGrams(Number(e.target.value))}
                      className="mt-0.5 w-full rounded border border-[#E8E2D7] px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <p className="pb-1.5 text-[11px] text-neutral-500">
                    {(pkgWeightGrams / 1000).toFixed(2)} kg • Box{" "}
                    {shipOrder.packageLengthCm ??
                      settings?.shipprimeDefaultLengthCm ??
                      15}
                    ×
                    {shipOrder.packageBreadthCm ??
                      settings?.shipprimeDefaultBreadthCm ??
                      10}
                    ×
                    {shipOrder.packageHeightCm ??
                      settings?.shipprimeDefaultHeightCm ??
                      8}{" "}
                    cm
                  </p>
                </div>

                {/* Available ShipPrime Couriers */}
                <div className="space-y-2 pt-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Available Couriers
                    {eddInfo?.zone ? ` • Zone ${eddInfo.zone}` : ""}
                    {eddInfo?.minDays != null && eddInfo?.maxDays != null
                      ? ` • ${eddInfo.minDays}-${eddInfo.maxDays} days`
                      : ""}
                  </p>
                  {ratesLoading ? (
                    <div className="flex items-center gap-2 py-3 text-neutral-500">
                      <Loader2 className="h-4 w-4 animate-spin text-[#B88933]" />
                      Fetching live ShipPrime courier rates...
                    </div>
                  ) : ratesError ? (
                    <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">
                      {ratesError}
                    </p>
                  ) : courierRates.length === 0 ? (
                    <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                      No courier rates returned for this pincode.
                    </p>
                  ) : (
                    <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                      <label
                        className={`flex cursor-pointer items-center justify-between rounded border px-3 py-2 ${
                          selectedCourier === ""
                            ? "border-[#C5A059] bg-[#FAF8F4]"
                            : "border-[#E8E2D7]"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shipprimeCourier"
                            checked={selectedCourier === ""}
                            onChange={() => setSelectedCourier("")}
                            className="accent-[#B88933]"
                          />
                          <div>
                            <p className="font-semibold text-[#141414]">
                              Auto (Store Courier Priority)
                            </p>
                            <p className="text-[10px] text-neutral-500">
                              Uses configured TPL priorities from Delivery &amp;
                              ShipPrime settings
                            </p>
                          </div>
                        </div>
                      </label>
                      {courierRates.map((c) => (
                        <label
                          key={c.courier}
                          className={`flex cursor-pointer items-center justify-between rounded border px-3 py-2 ${
                            selectedCourier === c.courier
                              ? "border-[#C5A059] bg-[#FAF8F4]"
                              : "border-[#E8E2D7]"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="shipprimeCourier"
                              checked={selectedCourier === c.courier}
                              onChange={() => setSelectedCourier(c.courier)}
                              className="accent-[#B88933]"
                            />
                            <div>
                              <p className="font-semibold text-[#141414]">
                                {c.courier}
                              </p>
                              <p className="text-[10px] text-neutral-500">
                                Forward ₹{Math.round(c.forwardCharge)} • RTO ₹
                                {Math.round(c.rtoCharge)}
                              </p>
                            </div>
                          </div>
                          <span className="font-bold text-[#141414]">
                            {formatINR(Math.round(c.totalCharge))}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Primary Dispatch / Document Actions */}
            <div className="flex flex-wrap gap-2 border-t border-[#E8E2D7] pt-3">
              {!shipOrder.shipprimeOrderId &&
                shipOrder.orderStatus !== "CANCELLED" && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => void handleShipprimeAction("create")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#C5A059] bg-[#FAF8F4] px-4 py-2 font-semibold text-[#141414] hover:border-[#0E0E10] disabled:opacity-60"
                  >
                    {actionLoading === "create" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Truck className="h-3.5 w-3.5 text-[#B88933]" />
                    )}
                    Push Order (CONFIRMED)
                  </button>
                )}

              {!shipOrder.awbCode && shipOrder.orderStatus !== "CANCELLED" && (
                <button
                  type="button"
                  disabled={actionLoading !== null}
                  onClick={() => void handleShipprimeAction("pack")}
                  className="inline-flex items-center gap-1.5 rounded bg-[#0E0E10] px-4 py-2 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
                >
                  {actionLoading === "pack" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Pack &amp; Generate AWB Label
                </button>
              )}

              {shipOrder.labelUrl && (
                <a
                  href={shipOrder.labelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded bg-[#0E0E10] px-3.5 py-2 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Shipping Label
                </a>
              )}

              {(shipOrder.shipprimeOrderId || shipOrder.awbCode) && (
                <button
                  type="button"
                  disabled={actionLoading !== null}
                  onClick={() => void handleShipprimeAction("track")}
                  className="inline-flex items-center gap-1.5 rounded border border-[#E8E2D7] px-3 py-2 font-semibold hover:border-[#B88933] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      actionLoading === "track" ? "animate-spin" : ""
                    }`}
                  />
                  Refresh Tracking
                </button>
              )}

              {shipOrder.trackingUrl && (
                <a
                  href={shipOrder.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-3 py-2 font-semibold hover:border-[#B88933]"
                >
                  Track Page <ExternalLink className="h-3 w-3" />
                </a>
              )}

              {shipOrder.shipprimeOrderId &&
                shipOrder.orderStatus !== "DELIVERED" &&
                shipOrder.shipprimeStatus !== "CANCELLED" && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => void handleShipprimeAction("cancel")}
                    className="ml-auto inline-flex items-center gap-1 rounded border border-red-200 px-3 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    <X className="h-3.5 w-3.5" />
                    {actionLoading === "cancel"
                      ? "Cancelling..."
                      : "Cancel Shipment"}
                  </button>
                )}
            </div>

            {/* Tracking Scan History */}
            {shipOrder.trackingEvents && shipOrder.trackingEvents.length > 0 && (
              <div className="border-t border-[#E8E2D7] pt-3 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Live Scan History
                </p>
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {shipOrder.trackingEvents.map((ev, idx) => (
                    <div
                      key={`${ev.date}-${idx}`}
                      className="flex items-start justify-between gap-2 border-l-2 border-[#C5A059] pl-2.5 text-[11px]"
                    >
                      <div>
                        <p className="font-semibold text-[#141414]">
                          {ev.activity || ev.status}
                        </p>
                        {ev.location && (
                          <p className="text-neutral-500">{ev.location}</p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-neutral-400">
                        {ev.date}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {labelOrder && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold">
                  Shipping Label — {labelOrder.orderNo}
                </h2>
                <p className="text-[11px] text-neutral-500">
                  {labelOrder.courierName || "Courier"} • AWB:{" "}
                  <span className="font-mono font-semibold text-[#141414]">
                    {labelOrder.awbCode || "—"}
                  </span>
                </p>
              </div>
              <button type="button" onClick={() => setLabelOrder(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            {labelOrder.labelUrl ? (
              <div className="mt-5 space-y-3">
                <p className="text-neutral-600">
                  Your official ShipPrime shipping label PDF is ready. Choose an
                  action below:
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <a
                    href={labelOrder.labelUrl}
                    download={`label-${labelOrder.awbCode || labelOrder.orderNo}.pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2.5 font-semibold text-[#141414] hover:border-[#B88933]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Download
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const win = window.open(
                        labelOrder.labelUrl!,
                        "_blank",
                        "noopener,noreferrer"
                      );
                      if (win) {
                        win.focus();
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="text-neutral-600">
                  Shipping label PDF is not attached yet for this order. Open
                  ShipPrime fulfillment to refresh/generate the label.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const ord = labelOrder;
                    setLabelOrder(null);
                    openShipModal(ord);
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166]"
                >
                  <Truck className="h-3.5 w-3.5" /> Open Track / Label
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {invoiceOrder && showPrices && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 print:static print:inset-auto print:block print:bg-white print:p-0">
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #store-bill-print,
              #store-bill-print * {
                visibility: visible !important;
              }
              #store-bill-print {
                position: fixed !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                margin: 0 !important;
                padding: 24px !important;
                border: none !important;
                border-radius: 0 !important;
                box-shadow: none !important;
                background: #ffffff !important;
              }
            }
          `}</style>
          <div
            id="store-bill-print"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-xs shadow-2xl"
          >
            <div className="no-print flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                Store Bill — {invoiceOrder.orderNo}
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => triggerStoreBillPrint(invoiceOrder)}
                  className="inline-flex items-center gap-1 bg-[#0E0E10] px-3 py-1.5 font-semibold text-[#D6B166]"
                >
                  <Printer className="h-3.5 w-3.5" />{" "}
                  {printedBillIds.includes(invoiceOrder.id)
                    ? "Reprint Bill"
                    : "Print Bill"}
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
                  {invoiceOrder.awbCode && (
                    <p className="font-mono text-[10px] text-neutral-500">
                      AWB: {invoiceOrder.awbCode}
                    </p>
                  )}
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
              {invoiceOrder.deliveryCharge != null && (
                <div className="flex justify-between text-neutral-600">
                  <span>Shipping</span>
                  <span>
                    {invoiceOrder.deliveryCharge === 0
                      ? "FREE"
                      : formatINR(invoiceOrder.deliveryCharge)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold">
                <span>Grand Total</span>
                <span className="text-[#B88933]">
                  {formatINR(invoiceOrder.total)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E8E2D7] pt-2 text-[11px] text-neutral-600">
                <span>Payment Mode</span>
                <span className="font-semibold text-[#141414]">
                  {invoiceOrder.paymentMode === "PARTIAL_COD"
                    ? "PARTIAL COD"
                    : invoiceOrder.paymentMode || "PREPAID"}
                </span>
              </div>
              {invoiceOrder.paymentMode &&
                invoiceOrder.paymentMode !== "PREPAID" && (
                  <div className="space-y-1 text-[11px]">
                    {(invoiceOrder.advancePaid ?? 0) > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Advance Paid Online</span>
                        <span className="font-semibold">
                          {formatINR(invoiceOrder.advancePaid ?? 0)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-amber-700">
                      <span>Balance Due on Delivery (COD)</span>
                      <span className="font-bold">
                        {formatINR(
                          invoiceOrder.codBalance ?? invoiceOrder.total ?? 0
                        )}
                      </span>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
