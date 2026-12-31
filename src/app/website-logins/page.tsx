"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Globe,
  Lock,
  MapPin,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { apiFetch } from "@/lib/api";
import { formatDateIST, formatINR, formatShortDate } from "@/lib/format";
import { Address } from "@/lib/types";

interface WebsiteLoginRecord {
  id: string;
  customerId: string | null;
  name: string;
  phone: string;
  dateOfBirth: string;
  lastAction: "REGISTER" | "LOGIN" | string;
  loginCount: number;
  lastLoginAt: string;
  createdAt: string;
  addresses: Address[];
  ordersCount: number;
  totalSpend: number | null;
  discoveryRewardUnlocked: boolean;
  discoveryRewardRedeemed: boolean;
}

export default function WebsiteLoginsPage() {
  const { isAdmin, permissions, showToast } = useAdminState();
  const [rows, setRows] = useState<WebsiteLoginRecord[]>([]);
  const [usingFallback, setUsingFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<WebsiteLoginRecord | null>(null);

  const loadLogins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        usingFallback?: boolean;
        logins: WebsiteLoginRecord[];
      }>("/website-logins");
      setRows(res.logins ?? []);
      setUsingFallback(Boolean(res.usingFallback));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load website logins"
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isAdmin || permissions.canViewCustomers) {
      void loadLogins();
    }
  }, [isAdmin, permissions.canViewCustomers, loadLogins]);

  if (!isAdmin && !permissions.canViewCustomers) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Website Logins Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Customer visibility is disabled for your role by Admin settings.
        </p>
      </div>
    );
  }

  const showSpend =
    isAdmin || (permissions.canViewTotalSales && permissions.canViewPrices);

  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      !q ||
      r.name.toLowerCase().includes(q) ||
      r.phone.includes(q) ||
      r.dateOfBirth.toLowerCase().includes(q)
  );

  const todayKey = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });
  const activeTodayCount = rows.filter((r) => {
    const d = new Date(r.lastLoginAt);
    if (Number.isNaN(d.getTime())) return false;
    return (
      d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayKey
    );
  }).length;
  const withOrdersCount = rows.filter((r) => r.ordersCount > 0).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl font-semibold sm:text-3xl">
            <Globe className="h-6 w-6 text-[#B88933]" />
            Website Logins
          </h1>
          <p className="text-xs text-neutral-500">
            Customers who created an account or signed in on aminperfumes.in
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLogins()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8E2D7] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#141414] hover:border-[#B88933] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {usingFallback && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Showing legacy Customer website accounts until Migration{" "}
          <span className="font-semibold">029</span> is run in Supabase to
          activate live WebsiteCustomer tracking.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Website Accounts
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#141414]">
            {rows.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Active Today (IST)
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#B88933]">
            {activeTodayCount}
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-[#E8E2D7] bg-white p-4 sm:col-span-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
            Converted Buyers
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-emerald-700">
            {withOrdersCount}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by customer name, 10-digit phone, or DOB..."
          className="w-full rounded-xl border border-[#E8E2D7] bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
        />
      </div>

      {loading && rows.length === 0 ? (
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs text-neutral-500">
          Loading website customer logins...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs text-neutral-500">
          No matching website logins found.
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                className="cursor-pointer rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#141414]">{item.name}</p>
                    <p className="font-mono text-[11px] text-neutral-600">
                      +91 {item.phone}
                    </p>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      item.lastAction === "REGISTER"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-[#FAF8F4] text-[#B88933] border border-[#E8E2D7]"
                    }`}
                  >
                    {item.lastAction === "REGISTER" ? "Signed Up" : "Signed In"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-[#B88933]" />
                    DOB: {item.dateOfBirth}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3 w-3 text-neutral-400" />
                    Logins: {item.loginCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShoppingBag className="h-3 w-3 text-neutral-400" />
                    Orders: {item.ordersCount}
                  </span>
                </div>
                <p className="mt-2 text-[10px] text-neutral-400">
                  Last active: {formatDateIST(item.lastLoginAt)}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E8E2D7] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[10px] uppercase tracking-wider text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Date of Birth</th>
                    <th className="px-4 py-3">Last Activity</th>
                    <th className="px-4 py-3">Logins</th>
                    <th className="px-4 py-3">Last Login (IST)</th>
                    <th className="px-4 py-3">Online Orders</th>
                    {showSpend && <th className="px-4 py-3">Total Spend</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EFE6]">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className="cursor-pointer hover:bg-[#FAF8F4]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#141414]">
                          {item.name}
                        </p>
                        <p className="font-mono text-[11px] text-neutral-500">
                          +91 {item.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-neutral-700">
                        {item.dateOfBirth}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.lastAction === "REGISTER"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-[#FAF8F4] text-[#B88933] border border-[#E8E2D7]"
                          }`}
                        >
                          {item.lastAction === "REGISTER"
                            ? "Signed Up"
                            : "Signed In"}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#141414]">
                        {item.loginCount}x
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {formatDateIST(item.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3">
                        {item.ordersCount > 0 ? (
                          <span className="font-semibold text-[#141414]">
                            {item.ordersCount} order(s)
                          </span>
                        ) : (
                          <span className="text-neutral-400">Browse only</span>
                        )}
                      </td>
                      {showSpend && (
                        <td className="px-4 py-3 font-semibold text-[#B88933]">
                          {formatINR(item.totalSpend)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#E8E2D7] bg-white p-6 text-xs shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-[#F4EFE6] pb-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#141414]">
                  {selected.name}
                </h2>
                <p className="font-mono text-xs text-neutral-500">
                  +91 {selected.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded border border-[#E8E2D7] px-2.5 py-1 text-[11px] font-semibold text-neutral-600 hover:border-[#141414]"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#FAF8F4] p-3">
              <div>
                <p className="text-[10px] uppercase text-neutral-500">
                  Date of Birth
                </p>
                <p className="font-mono font-semibold text-[#141414]">
                  {selected.dateOfBirth}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-neutral-500">
                  Total Logins
                </p>
                <p className="font-semibold text-[#141414]">
                  {selected.loginCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-neutral-500">
                  First Joined
                </p>
                <p className="font-medium text-neutral-700">
                  {formatShortDate(selected.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-neutral-500">
                  Last Login (IST)
                </p>
                <p className="font-medium text-neutral-700">
                  {formatDateIST(selected.lastLoginAt)}
                </p>
              </div>
            </div>

            {selected.discoveryRewardUnlocked && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#B88933]" />
                <span>
                  Discovery Set Reward:{" "}
                  {selected.discoveryRewardRedeemed
                    ? "Redeemed"
                    : "Unlocked & Available"}
                </span>
              </div>
            )}

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                <MapPin className="h-3.5 w-3.5 text-[#B88933]" /> Saved
                Addresses ({selected.addresses.length})
              </p>
              {selected.addresses.length === 0 ? (
                <p className="text-neutral-400">
                  No delivery address saved yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selected.addresses.map((addr, idx) => (
                    <div
                      key={addr.id || idx}
                      className="rounded border border-[#E8E2D7] p-2.5 text-[11px]"
                    >
                      <p className="font-semibold text-[#141414]">
                        {addr.recipientName} ({addr.label || "Home"})
                      </p>
                      <p className="text-neutral-600">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city},{" "}
                        {addr.state} - {addr.pincode}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
