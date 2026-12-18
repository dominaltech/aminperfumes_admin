"use client";

import React, { useState } from "react";
import { Ban, Lock, Printer, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatDateIST, formatINR } from "@/lib/format";
import { OfflineBill } from "@/lib/types";

export default function AdminBillsPage() {
  const { isAdmin, permissions, bills, cancelOfflineBill, settings } =
    useAdminState();
  const [modeFilter, setModeFilter] = useState("ALL");
  const [previewBill, setPreviewBill] = useState<OfflineBill | null>(null);
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");

  if (!isAdmin && !permissions.canViewBills) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Offline Bills Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Offline bills are hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const showPrices = isAdmin || permissions.canViewPrices;
  const filtered = bills.filter(
    (b) => modeFilter === "ALL" || b.paymentMode === modeFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold">
            Offline Counter Bills (CRM)
          </h1>
          <p className="text-xs text-neutral-500">
            Bills synced live from your boutique counter CRM. Cancelling restores
            stock automatically.
          </p>
        </div>
        <div className="flex gap-1.5">
          {["ALL", "CASH", "UPI", "CARD", "SPLIT"].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold uppercase ${
                modeFilter === m
                  ? "bg-[#0E0E10] text-[#D6B166]"
                  : "border border-[#E8E2D7] bg-white"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-4 py-3">Bill No</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">
                Mode {showPrices ? "& Total" : ""}
              </th>
              <th className="px-4 py-3">Billed By</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFE6]">
            {filtered.map((bill) => (
              <tr key={bill.id}>
                <td className="px-4 py-3.5">
                  <p className="font-mono font-bold">{bill.billNo}</p>
                  <p className="text-[11px] text-neutral-500">
                    {formatDateIST(bill.createdAt)}
                  </p>
                </td>
                <td className="px-4 py-3.5">
                  <p className="font-semibold">{bill.customerName}</p>
                  <p className="text-[11px] text-neutral-500">
                    {bill.customerPhone}
                  </p>
                </td>
                <td className="px-4 py-3.5">
                  {bill.items.map((i) => (
                    <p key={i.variantId} className="text-[11px]">
                      {i.productName} ({i.mlSize}) × {i.qty}
                    </p>
                  ))}
                </td>
                <td className="px-4 py-3.5">
                  <p className="font-bold">
                    {showPrices ? formatINR(bill.total) : "Price Hidden"}
                  </p>
                  <span className="text-[10px] font-semibold uppercase text-[#B88933]">
                    {bill.paymentMode}
                  </span>
                </td>
                <td className="px-4 py-3.5">{bill.createdBy}</td>
                <td className="px-4 py-3.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      bill.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {bill.status}
                  </span>
                </td>
                <td className="space-x-2 px-4 py-3.5 text-right">
                  {showPrices && (
                    <button
                      type="button"
                      onClick={() => setPreviewBill(bill)}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Printer className="h-3.5 w-3.5" /> Receipt
                    </button>
                  )}
                  {bill.status === "ACTIVE" && (
                    <button
                      type="button"
                      onClick={() => void cancelOfflineBill(bill.id)}
                      className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Ban className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {previewBill && showPrices && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="no-print flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <div className="flex gap-2">
                {(["58mm", "80mm"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPaperWidth(w)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      paperWidth === w
                        ? "bg-[#0E0E10] text-[#D6B166]"
                        : "border border-[#E8E2D7]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-[#0E0E10] px-3 py-1 text-xs font-semibold text-[#D6B166]"
                >
                  Print
                </button>
                <button type="button" onClick={() => setPreviewBill(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className={`mx-auto mt-4 border border-dashed border-neutral-400 bg-white p-4 font-mono text-[11px] ${
                paperWidth === "58mm" ? "max-w-[230px]" : "max-w-[320px]"
              }`}
            >
              <div className="border-b border-dashed border-neutral-400 pb-2 text-center">
                <p className="text-sm font-bold uppercase">
                  {settings?.shopName ?? "AMIN Perfumes"}
                </p>
                <p className="text-[10px]">{settings?.address}</p>
                <p className="text-[10px]">GSTIN: {settings?.gstin}</p>
              </div>
              <div className="my-2 border-b border-dashed border-neutral-400 pb-2 text-[10px]">
                <p>Bill: {previewBill.billNo}</p>
                <p>Date: {formatDateIST(previewBill.createdAt)}</p>
                <p>
                  Cust: {previewBill.customerName} ({previewBill.customerPhone})
                </p>
              </div>
              <div className="space-y-1 border-b border-dashed border-neutral-400 pb-2 text-[10px]">
                {previewBill.items.map((it) => (
                  <div key={it.variantId} className="flex justify-between">
                    <span>
                      {it.productName} ({it.mlSize}) ×{it.qty}
                    </span>
                    <span>{formatINR((it.unitPrice ?? 0) * it.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-bold">
                <span>TOTAL ({previewBill.paymentMode})</span>
                <span>{formatINR(previewBill.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

