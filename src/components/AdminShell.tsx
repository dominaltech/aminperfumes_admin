"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { ManagerPermissions } from "@/lib/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  permKey?: keyof ManagerPermissions;
}

const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  {
    label: "Products & ML",
    href: "/products",
    icon: Package,
    permKey: "canManageProducts",
  },
  {
    label: "Stock & Ledger",
    href: "/stock",
    icon: Boxes,
    permKey: "canManageStock",
  },
  {
    label: "Online Orders",
    href: "/orders",
    icon: ShoppingBag,
    permKey: "canManageOrders",
  },
  {
    label: "Offline Bills",
    href: "/bills",
    icon: Receipt,
    permKey: "canViewBills",
  },
  {
    label: "Customers",
    href: "/customers",
    icon: Users,
    permKey: "canViewCustomers",
  },
  {
    label: "Banners & Coupons",
    href: "/marketing",
    icon: Megaphone,
    permKey: "canManageMarketing",
  },
  { label: "Staff & Managers", href: "/staff", icon: UserCog, adminOnly: true },
  {
    label: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    permKey: "canViewAnalytics",
  },
  {
    label: "Excel Reports",
    href: "/reports",
    icon: FileSpreadsheet,
    permKey: "canViewReports",
  },
  {
    label: "Settings & Toggles",
    href: "/settings",
    icon: Settings,
    adminOnly: true,
  },
];

const STOREFRONT_URL =
  process.env.NEXT_PUBLIC_STOREFRONT_URL || "http://localhost:3000";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    ready,
    loadingData,
    staffUser,
    permissions,
    isAdmin,
    products,
    orders,
    notifications,
    unreadNotificationsCount,
    pushSubscribed,
    pushSupported,
    enableWebPush,
    sendTestPush,
    markAllNotificationsRead,
    logoutStaff,
    refreshAll,
  } = useAdminState();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E0E10] text-xs uppercase tracking-[0.25em] text-[#D6B166]">
        Checking Session...
      </div>
    );
  }

  if (!staffUser) {
    return <AdminLoginForm />;
  }

  const visibleNav = ADMIN_NAV.filter((item) => {
    if (isAdmin) return true;
    if (item.adminOnly) return false;
    if (item.permKey) return Boolean(permissions[item.permKey]);
    return true;
  });

  const lowStockCount = products
    .flatMap((p) => p.variants)
    .filter((v) => v.stock <= v.lowStockThreshold).length;
  const pendingOrdersCount = orders.filter(
    (o) => !["DELIVERED", "CANCELLED"].includes(o.orderStatus)
  ).length;

  const NavList = (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {visibleNav.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center justify-between rounded-[2px] px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
              active
                ? "bg-[#C5A059] text-[#121212]"
                : "text-neutral-300 hover:bg-white/5 hover:text-[#D4AF37]"
            }`}
          >
            <span className="flex items-center gap-3">
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </span>
            {item.href === "/stock" && lowStockCount > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? "bg-[#121212] text-[#D4AF37]"
                    : "bg-[#C5A059]/20 text-[#D4AF37]"
                }`}
              >
                {lowStockCount}
              </span>
            )}
            {item.href === "/orders" && pendingOrdersCount > 0 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? "bg-[#121212] text-[#D4AF37]"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {pendingOrdersCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF8F4] text-[#141414]">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0A0A0B] text-white lg:flex">
        <div className="border-b border-white/10 px-6 py-5">
          <p className="font-serif text-2xl font-semibold tracking-[0.26em] text-white">
            AMIN
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D4AF37]">
            {isAdmin ? "Admin Executive Portal" : "Manager Operations Portal"}
          </p>
        </div>

        {NavList}

        <div className="space-y-2 border-t border-white/10 p-4 text-xs">
          <div className="rounded bg-white/5 px-3 py-2">
            <p className="font-semibold text-white">{staffUser.name}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#D4AF37]">
              Role: {staffUser.role}
            </p>
          </div>
          <a
            href={STOREFRONT_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between border border-white/15 px-3 py-2 text-[11px] uppercase tracking-wider text-neutral-300 hover:border-[#D4AF37] hover:text-white"
          >
            Open Storefront <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => {
              logoutStaff();
              router.push("/login");
            }}
            className="flex w-full items-center justify-between px-3 py-2 text-[11px] uppercase tracking-wider text-neutral-400 hover:text-red-400"
          >
            Sign Out <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="flex w-72 flex-col bg-[#0A0A0B] text-white">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <span className="font-serif text-xl tracking-[0.22em]">AMIN</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin navigation"
              >
                <X className="h-5 w-5 text-white" />
              </button>
            </div>
            {NavList}
          </div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E8E2D7] bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B88933]">
                AMIN Perfumes • Standalone {isAdmin ? "Admin" : "Manager"} Portal
              </p>
              <p className="text-xs font-medium text-neutral-500">
                Live Supabase PostgreSQL • Synced with Website &amp; CRM
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Admin Payment & Order Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative inline-flex items-center gap-1.5 rounded-full border border-[#E8E2D7] px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933]"
              >
                <Bell className="h-3.5 w-3.5 text-[#B88933]" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadNotificationsCount > 0 && (
                  <span className="rounded-full bg-[#B91C1C] px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-3 top-16 z-50 max-h-[75vh] overflow-y-auto rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
                  <div className="flex items-center justify-between border-b border-[#F4EFE6] pb-2.5">
                    <div>
                      <p className="font-serif text-base font-semibold">
                        Order &amp; Payment Alerts
                      </p>
                      <p className="text-[10px] text-neutral-500">
                        Paid, started &amp; incomplete Cashfree checkouts
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notifications"
                      className="rounded p-1 text-neutral-400 hover:text-black"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="my-3 flex flex-wrap items-center gap-2">
                    {pushSupported && (
                      <button
                        type="button"
                        onClick={() => void enableWebPush()}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                          pushSubscribed
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "bg-[#0E0E10] text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                        }`}
                      >
                        {pushSubscribed
                          ? "Push Active on Device"
                          : "Enable Instant Push"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void sendTestPush()}
                      className="rounded-lg border border-[#E8E2D7] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#B88933]"
                    >
                      Test Push
                    </button>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="ml-auto text-[11px] font-semibold text-[#B88933] underline"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-[11px] text-neutral-500">
                      No payment or order alerts yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F4EFE6]">
                      {notifications.slice(0, 15).map((n) => (
                        <Link
                          key={n.id}
                          href={n.url || "/orders"}
                          onClick={() => setNotifOpen(false)}
                          className={`block py-2.5 hover:bg-[#FAF8F4] ${
                            !n.isRead ? "bg-[#FAF8F4]/70 px-2 -mx-2 rounded" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                n.type === "PAYMENT_PAID"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : n.type === "PAYMENT_INCOMPLETE" ||
                                    n.type === "PAYMENT_FAILED"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {n.type.replace("PAYMENT_", "")}
                            </span>
                            {!n.isRead && (
                              <span className="h-2 w-2 rounded-full bg-[#B91C1C]" />
                            )}
                          </div>
                          <p className="mt-1 font-semibold text-[#141414]">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-neutral-600">
                            {n.body}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E2D7] px-3 py-1.5 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
              />
              Sync
            </button>
            {lowStockCount > 0 && (isAdmin || permissions.canManageStock) && (
              <Link
                href="/stock"
                className="hidden items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 sm:inline-flex"
              >
                <Bell className="h-3.5 w-3.5" /> {lowStockCount} Low Stock
              </Link>
            )}
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                isAdmin
                  ? "bg-[#0E0E10] text-[#D6B166]"
                  : "border border-[#C5A059] bg-[#FAF8F4] text-[#9C7A38]"
              }`}
            >
              {staffUser.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

