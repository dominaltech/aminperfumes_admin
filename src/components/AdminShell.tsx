"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BellRing,
  Boxes,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderTree,
  Gift,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Send,
  Settings,
  ShoppingBag,
  Star,
  Truck,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { AminBrandLogo } from "@/components/AminBrandLogo";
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
    label: "Products",
    href: "/products",
    icon: Package,
    permKey: "canManageProducts",
  },
  {
    label: "Discovery Set",
    href: "/discovery-set",
    icon: Gift,
    permKey: "canManageProducts",
  },
  {
    label: "Categories",
    href: "/categories",
    icon: FolderTree,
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
    label: "Website Logins",
    href: "/website-logins",
    icon: Globe,
    permKey: "canViewCustomers",
  },
  {
    label: "Banners, Categories & Video",
    href: "/marketing",
    icon: Megaphone,
    permKey: "canManageMarketing",
  },
  {
    label: "Reviews",
    href: "/reviews",
    icon: Star,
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
    label: "Reports",
    href: "/reports",
    icon: FileSpreadsheet,
    permKey: "canViewReports",
  },
  {
    label: "Delivery & ShipPrime",
    href: "/delivery",
    icon: Truck,
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    adminOnly: true,
  },
];

const STOREFRONT_URL =
  process.env.NEXT_PUBLIC_STOREFRONT_URL || "https://aminperfumes.in";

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
    isAppInstalled,
    promptInstallApp,
    enableWebPush,
    sendTestPush,
    markAllNotificationsRead,
    logoutStaff,
    refreshAll,
  } = useAdminState();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);

  useEffect(() => {
    const onWheel = () => {
      const el = document.activeElement as HTMLInputElement | null;
      if (el && el.tagName === "INPUT" && el.type === "number") {
        el.blur();
      }
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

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

  const handleEnablePush = async (forceRefresh = false) => {
    setEnablingPush(true);
    try {
      await enableWebPush(forceRefresh);
    } finally {
      setEnablingPush(false);
    }
  };

  const handleTestPush = async () => {
    setSendingTest(true);
    try {
      await sendTestPush();
    } finally {
      setSendingTest(false);
    }
  };

  const AppDeviceControls = (
    <div className="space-y-2 border-t border-white/10 p-4 text-xs">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
        App &amp; Alerts Settings
      </p>
      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          onClick={() => void promptInstallApp()}
          className="flex w-full items-center justify-between rounded border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-semibold text-white hover:border-[#D4AF37]"
        >
          <span className="flex items-center gap-2">
            <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
            {isAppInstalled ? "App Installed" : "Install App"}
          </span>
        </button>

        {pushSupported && (
          <button
            type="button"
            disabled={enablingPush}
            onClick={() => void handleEnablePush(true)}
            className={`flex w-full items-center justify-between rounded border px-3 py-2 text-[11px] font-semibold transition-colors ${
              pushSubscribed
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-[#C5A059] bg-[#C5A059] text-[#121212]"
            }`}
          >
            <span className="flex items-center gap-2">
              <BellRing className="h-3.5 w-3.5" />
              {enablingPush
                ? "Activating..."
                : pushSubscribed
                ? "Notifications Allowed (Refresh)"
                : "Allow Notifications"}
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={sendingTest}
          onClick={() => void handleTestPush()}
          className="flex w-full items-center justify-between rounded border border-white/15 px-3 py-2 text-[11px] font-semibold text-neutral-200 hover:border-[#D4AF37] hover:text-white disabled:opacity-60"
        >
          <span className="flex items-center gap-2">
            <Send className="h-3.5 w-3.5 text-[#D4AF37]" />
            {sendingTest ? "Sending..." : "Test Notification"}
          </span>
        </button>
      </div>
    </div>
  );

  const NavList = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-2">
      {visibleNav.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center justify-between rounded-[4px] px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] transition-colors ${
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
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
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
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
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

  const showProductsTab = isAdmin || permissions.canManageProducts;
  const showOrdersTab = isAdmin || permissions.canManageOrders;
  const showCustomersTab = isAdmin || permissions.canViewCustomers;

  return (
    <>
      <div className="flex min-h-screen w-full max-w-full overflow-x-hidden bg-[#FAF8F4] text-[#141414] lg:h-screen lg:overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-white/10 bg-[#0A0A0B] text-white lg:flex">
          <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
            <AminBrandLogo
              variant="mark"
              className="h-8 w-auto shrink-0 text-[#D4AF37]"
              label="AMiN Perfumes"
            />
            <div className="min-w-0">
              <AminBrandLogo
                variant="name"
                className="h-[22px] w-auto text-white"
                label="AMiN"
              />
              <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
                {isAdmin ? "Admin Portal" : "Manager Portal"}
              </p>
            </div>
          </div>

          {NavList}

          <div className="mt-auto space-y-1.5 border-t border-white/10 p-3 text-xs">
            <div className="rounded bg-white/5 px-3 py-1.5">
              <p className="truncate font-semibold text-white">
                {staffUser.name}
              </p>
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

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-y-auto">
          <header className="no-print sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-2 border-b border-[#E8E2D7] bg-white px-3 sm:h-16 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="shrink-0 rounded-lg p-1.5 text-[#141414] hover:bg-[#FAF8F4] lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <AminBrandLogo
                variant="mark"
                className="h-6 w-auto shrink-0 text-[#B88933] lg:hidden"
                label="AMiN"
              />
              <div className="min-w-0">
                <AminBrandLogo
                  variant="wordmark"
                  className="h-[22px] w-auto text-[#141414] sm:h-[25px]"
                  label="AMiN PERFUMES"
                />
                <p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-wider text-[#B88933]">
                  {isAdmin ? "Admin Executive Suite" : "Manager Operations"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              {/* Alerts Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Open notifications"
                  className="relative inline-flex items-center gap-1 rounded-full border border-[#E8E2D7] px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933] sm:px-3"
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
                  <div className="fixed inset-x-3 top-16 z-50 max-h-[78vh] overflow-y-auto rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
                    <div className="flex items-center justify-between border-b border-[#F4EFE6] pb-2.5">
                      <div>
                        <p className="font-serif text-base font-semibold">
                          Order &amp; Payment Alerts
                        </p>
                        <p className="text-[10px] text-neutral-500">
                          Pending checkout &amp; completed payment alerts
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
                          disabled={enablingPush}
                          onClick={() => void handleEnablePush(true)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                            pushSubscribed
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "bg-[#0E0E10] text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                          }`}
                        >
                          {enablingPush
                            ? "Enabling..."
                            : pushSubscribed
                            ? "Notifications Active"
                            : "Allow Notifications"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={sendingTest}
                        onClick={() => void handleTestPush()}
                        className="rounded-lg border border-[#E8E2D7] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#B88933]"
                      >
                        {sendingTest ? "Sending..." : "Test Notification"}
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
                        {notifications.slice(0, 20).map((n) => (
                          <Link
                            key={n.id}
                            href={n.url || "/orders"}
                            onClick={() => setNotifOpen(false)}
                            className={`block py-2.5 hover:bg-[#FAF8F4] ${
                              !n.isRead ? "-mx-2 rounded bg-[#FAF8F4]/70 px-2" : ""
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
                                {n.type === "PAYMENT_STARTED"
                                  ? "PENDING"
                                  : n.type === "SHIPPING_ALERT"
                                  ? "SHIPPING"
                                  : n.type.replace("PAYMENT_", "")}
                              </span>
                              {!n.isRead && (
                                <span className="h-2 w-2 rounded-full bg-[#B91C1C]" />
                              )}
                            </div>
                            <p className="mt-1 font-semibold text-[#141414]">
                              {n.title}
                            </p>
                            <p className="mt-0.5 break-words text-[11px] text-neutral-600">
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
                aria-label="Sync store data"
                className="inline-flex items-center gap-1 rounded-full border border-[#E8E2D7] px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933] sm:px-3"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">Sync</span>
              </button>

              {lowStockCount > 0 && (isAdmin || permissions.canManageStock) && (
                <Link
                  href="/stock"
                  className="hidden items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 md:inline-flex"
                >
                  <Bell className="h-3.5 w-3.5" /> {lowStockCount} Low Stock
                </Link>
              )}

              <span
                className={`hidden rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider sm:inline-flex ${
                  isAdmin
                    ? "bg-[#0E0E10] text-[#D6B166]"
                    : "border border-[#C5A059] bg-[#FAF8F4] text-[#9C7A38]"
                }`}
              >
                {staffUser.role}
              </span>
            </div>
          </header>

          <main className="min-w-0 flex-1 p-3.5 pb-24 sm:p-6 lg:p-8 lg:pb-8">
            {children}
          </main>
        </div>

        {/* Sticky Mobile Bottom Taskbar */}
        <nav
          aria-label="Admin bottom taskbar"
          className="no-print fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-[#E8E2D7] bg-white/95 backdrop-blur lg:hidden"
        >
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname === "/" ? "text-[#B88933]" : "text-neutral-500"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Home</span>
          </Link>

          <Link
            href={showOrdersTab ? "/orders" : "/"}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname.startsWith("/orders")
                ? "text-[#B88933]"
                : "text-neutral-500"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Orders</span>
            {pendingOrdersCount > 0 && (
              <span className="absolute right-3 top-1.5 rounded-full bg-[#B88933] px-1 text-[9px] font-bold text-white">
                {pendingOrdersCount}
              </span>
            )}
          </Link>

          <Link
            href="/products"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname.startsWith("/products")
                ? "text-[#B88933]"
                : "text-neutral-500"
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Products</span>
          </Link>

          <Link
            href={showCustomersTab ? "/customers" : "/"}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              pathname.startsWith("/customers")
                ? "text-[#B88933]"
                : "text-neutral-500"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Customers</span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              sidebarOpen ||
              pathname.startsWith("/settings") ||
              pathname.startsWith("/marketing")
                ? "text-[#B88933]"
                : "text-neutral-500"
            }`}
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </nav>
      </div>

      {/* Mobile Full-Height Menu Drawer (kept outside main shell transform) */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-[70] flex h-[100dvh] w-full lg:hidden">
          <div className="flex h-full w-72 max-w-[84vw] flex-col bg-[#0A0A0B] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <AminBrandLogo
                  variant="mark"
                  className="h-7 w-auto text-[#D4AF37]"
                  label="AMiN"
                />
                <AminBrandLogo
                  variant="name"
                  className="h-[21px] w-auto text-white"
                  label="AMiN"
                />
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin navigation"
                className="rounded p-1 text-neutral-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {NavList}
            {AppDeviceControls}

            <div className="space-y-2 border-t border-white/10 p-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">
                    {staffUser.name}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-[#D4AF37]">
                    {staffUser.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logoutStaff();
                    setSidebarOpen(false);
                    router.push("/login");
                  }}
                  className="inline-flex items-center gap-1 rounded border border-red-400/30 px-2.5 py-1.5 text-[10px] font-semibold uppercase text-red-300"
                >
                  <LogOut className="h-3 w-3" /> Sign Out
                </button>
              </div>
            </div>
          </div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}
    </>
  );
}
