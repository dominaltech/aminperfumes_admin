"use client";

import React, { useState } from "react";
import { Lock, Search, UserCheck, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { Customer } from "@/lib/types";

export default function AdminCustomersPage() {
  const { isAdmin, permissions, customers, orders, bills } = useAdminState();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);

  if (!isAdmin && !permissions.canViewCustomers) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Customers Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Customers directory is hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const showSpend =
    isAdmin || (permissions.canViewTotalSales && permissions.canViewPrices);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.phone.includes(query)
  );

  const customerOrders = selected
    ? orders.filter((o) => o.customerPhone === selected.phone)
    : [];
  const customerBills = selected
    ? bills.filter((b) => b.customerPhone === selected.phone)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">
          Unified Customers CRM
        </h1>
        <p className="text-xs text-neutral-500">
          Deduplicated across Online Storefront &amp; Offline Boutique POS in
          Supabase.
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-[#E8E2D7] bg-white px-4 py-3">
        <Search className="h-4 w-4 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer name or 10-digit mobile..."
          className="w-full text-sm outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Website Login</th>
              <th className="px-4 py-3">Online + Offline</th>
              {showSpend && <th className="px-4 py-3">Lifetime Spend</th>}
              <th className="px-4 py-3 text-right">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFE6]">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-[#FAF8F4]/60">
                <td className="px-4 py-3.5 font-semibold">{c.name}</td>
                <td className="px-4 py-3.5 font-mono">+91 {c.phone}</td>
                <td className="px-4 py-3.5">
                  {c.dobSet ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <UserCheck className="h-3.5 w-3.5" /> DOB Linked
                    </span>
                  ) : (
                    <span className="text-neutral-400">Walk-in POS only</span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  {c.onlineOrdersCount} Online • {c.offlineBillsCount} Counter
                </td>
                {showSpend && (
                  <td className="px-4 py-3.5 font-bold text-[#B88933]">
                    {formatINR(c.totalSpend)}
                  </td>
                )}
                <td className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => setSelected(c)}
                    className="rounded border border-[#E8E2D7] px-3 py-1.5 font-semibold hover:border-[#B88933]"
                  >
                    View Ledger
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 text-xs shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold">
                  {selected.name}
                </h2>
                <p className="font-mono text-neutral-500">
                  +91 {selected.phone} • Joined{" "}
                  {formatShortDate(selected.joinedAt)}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <h3 className="font-semibold uppercase tracking-wider text-neutral-500">
                Online Orders ({customerOrders.length})
              </h3>
              <div className="mt-2 space-y-2">
                {customerOrders.map((o) => (
                  <div
                    key={o.id}
                    className="flex justify-between rounded border border-[#E8E2D7] p-2.5"
                  >
                    <span>
                      {o.orderNo} • {o.orderStatus}
                    </span>
                    <span className="font-bold">
                      {showSpend ? formatINR(o.total) : "Restricted"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold uppercase tracking-wider text-neutral-500">
                Offline Bills ({customerBills.length})
              </h3>
              <div className="mt-2 space-y-2">
                {customerBills.map((b) => (
                  <div
                    key={b.id}
                    className="flex justify-between rounded border border-[#E8E2D7] p-2.5"
                  >
                    <span>
                      {b.billNo} • {b.paymentMode}
                    </span>
                    <span className="font-bold">
                      {showSpend ? formatINR(b.total) : "Restricted"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

