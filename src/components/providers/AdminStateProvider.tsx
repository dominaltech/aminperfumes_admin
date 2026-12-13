"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  apiFetch,
  clearStoredTokens,
  getStoredTokens,
  saveStoredTokens,
} from "@/lib/api";
import { compressImageToWebP } from "@/lib/image-compress";
import {
  AnalyticsSummary,
  AuthStaffUser,
  BannerAd,
  Coupon,
  Customer,
  DEFAULT_MANAGER_PERMISSIONS,
  ManagerPermissions,
  OfflineBill,
  OnlineOrder,
  OnlineOrderStatus,
  Product,
  ShopSettings,
  StaffRole,
  StaffUser,
  StockLedgerEntry,
  StockReason,
} from "@/lib/types";

interface AdminStateContextValue {
  ready: boolean;
  loadingData: boolean;
  staffUser: AuthStaffUser | null;
  permissions: ManagerPermissions;
  isAdmin: boolean;

  products: Product[];
  orders: OnlineOrder[];
  bills: OfflineBill[];
  customers: Customer[];
  stockLedger: StockLedgerEntry[];
  banners: BannerAd[];
  coupons: Coupon[];
  staff: StaffUser[];
  settings: ShopSettings | null;
  analytics: AnalyticsSummary | null;

  loginStaff: (
    identifier: string,
    password: string,
    expectedRole: "ADMIN" | "MANAGER"
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutStaff: () => void;
  refreshAll: () => Promise<void>;

  toggleProductActive: (productId: string) => Promise<void>;
  saveProduct: (product: Product, isNew?: boolean) => Promise<void>;
  adjustStock: (params: {
    variantId: string;
    delta: number;
    reason: StockReason;
    refId: string;
    note?: string;
  }) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OnlineOrderStatus) => Promise<void>;
  refundOrder: (orderId: string) => Promise<void>;
  cancelOfflineBill: (billId: string) => Promise<void>;
  toggleBannerActive: (bannerId: string) => Promise<void>;
  saveBanner: (banner: BannerAd, isNew?: boolean) => Promise<void>;
  toggleCouponActive: (couponId: string) => Promise<void>;
  saveCoupon: (coupon: Coupon) => Promise<void>;
  toggleStaffActive: (staffId: string) => Promise<void>;
  addStaffMember: (member: {
    name: string;
    username: string;
    phone: string;
    password: string;
    role: StaffRole;
  }) => Promise<void>;
  resetStaffPassword: (staffId: string, password: string) => Promise<void>;
  updateSettings: (next: Partial<ShopSettings>) => Promise<void>;
  uploadImage: (file: File) => Promise<string>;
  fetchReportExport: (type: string) => Promise<Record<string, unknown>[]>;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AdminStateContext = createContext<AdminStateContextValue | null>(null);

export function AdminStateProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [staffUser, setStaffUser] = useState<AuthStaffUser | null>(null);
  const [permissions, setPermissions] = useState<ManagerPermissions>(
    DEFAULT_MANAGER_PERMISSIONS
  );

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OnlineOrder[]>([]);
  const [bills, setBills] = useState<OfflineBill[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stockLedger, setStockLedger] = useState<StockLedgerEntry[]>([]);
  const [banners, setBanners] = useState<BannerAd[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isAdmin = staffUser?.role === "ADMIN";

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const loadAuthorizedData = useCallback(
    async (user: AuthStaffUser, perms: ManagerPermissions) => {
      setLoadingData(true);
      try {
        const admin = user.role === "ADMIN";
        const safe = async <T,>(
          allowed: boolean,
          fn: () => Promise<T>,
          fallback: T
        ): Promise<T> => {
          if (!allowed) return fallback;
          try {
            return await fn();
          } catch {
            return fallback;
          }
        };

        const [
          settingsRes,
          productsRes,
          ordersRes,
          billsRes,
          customersRes,
          ledgerRes,
          bannersRes,
          couponsRes,
          staffRes,
          analyticsRes,
        ] = await Promise.all([
          safe(true, () => apiFetch<ShopSettings>("/settings"), null),
          safe(
            admin || perms.canManageProducts || perms.canManageStock,
            () => apiFetch<Product[]>("/products?includeInactive=true"),
            []
          ),
          safe(
            admin || perms.canManageOrders,
            () => apiFetch<OnlineOrder[]>("/orders"),
            []
          ),
          safe(
            admin || perms.canViewBills,
            () => apiFetch<OfflineBill[]>("/bills"),
            []
          ),
          safe(
            admin || perms.canViewCustomers,
            () => apiFetch<Customer[]>("/customers"),
            []
          ),
          safe(
            admin || perms.canManageStock,
            () => apiFetch<StockLedgerEntry[]>("/stock/ledger"),
            []
          ),
          safe(
            admin || perms.canManageMarketing,
            () => apiFetch<BannerAd[]>("/marketing/banners?all=true"),
            []
          ),
          safe(
            admin || perms.canManageMarketing,
            () => apiFetch<Coupon[]>("/marketing/coupons"),
            []
          ),
          safe(admin, () => apiFetch<StaffUser[]>("/staff"), []),
          safe(
            admin || perms.canViewAnalytics,
            () => apiFetch<AnalyticsSummary>("/analytics/summary"),
            null
          ),
        ]);

        setSettings(settingsRes);
        setProducts(productsRes);
        setOrders(ordersRes);
        setBills(billsRes);
        setCustomers(customersRes);
        setStockLedger(ledgerRes);
        setBanners(bannersRes);
        setCoupons(couponsRes);
        setStaff(staffRes);
        setAnalytics(analyticsRes);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  const refreshAll = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setStaffUser(null);
      setReady(true);
      return;
    }
    try {
      const me = await Promise.race([
        apiFetch<{
          user: AuthStaffUser;
          role: StaffRole;
          type: string;
          managerPermissions?: ManagerPermissions;
        }>("/auth/me"),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Session timeout")), 8000)
        ),
      ]);
      if (me.type !== "staff") {
        clearStoredTokens();
        setStaffUser(null);
        setReady(true);
        return;
      }
      const perms = me.managerPermissions ?? DEFAULT_MANAGER_PERMISSIONS;
      setStaffUser(me.user);
      setPermissions(perms);
      setReady(true);
      void loadAuthorizedData(me.user, perms);
    } catch {
      clearStoredTokens();
      setStaffUser(null);
      setReady(true);
    }
  }, [loadAuthorizedData]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const loginStaff = async (
    identifier: string,
    password: string,
    expectedRole: "ADMIN" | "MANAGER"
  ) => {
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: AuthStaffUser;
        managerPermissions: ManagerPermissions;
      }>(
        "/auth/staff/login",
        {
          method: "POST",
          body: JSON.stringify({ identifier, password, expectedRole }),
        },
        false
      );
      saveStoredTokens(res.accessToken, res.refreshToken);
      setStaffUser(res.user);
      setPermissions(res.managerPermissions);
      await loadAuthorizedData(res.user, res.managerPermissions);
      showToast(`Signed in as ${res.user.name} (${res.user.role})`);
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      showToast(message);
      return { ok: false, error: message };
    }
  };

  const logoutStaff = () => {
    clearStoredTokens();
    setStaffUser(null);
    setProducts([]);
    setOrders([]);
    setBills([]);
    setCustomers([]);
    setStockLedger([]);
    setBanners([]);
    setCoupons([]);
    setStaff([]);
    setSettings(null);
    setAnalytics(null);
    showToast("Signed out.");
  };

  const toggleProductActive = async (productId: string) => {
    await apiFetch(`/products/${productId}/toggle`, { method: "PATCH" });
    await refreshAll();
    showToast("Product visibility updated.");
  };

  const saveProduct = async (product: Product, isNew = false) => {
    const payload = {
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      category: product.category,
      tags: product.tags ?? [],
      scentFamily: product.scentFamily,
      concentration: product.concentration,
      badge: product.badge ?? null,
      description: product.description,
      story: product.story ?? "",
      images: product.images,
      topNotes: product.topNotes,
      heartNotes: product.heartNotes,
      baseNotes: product.baseNotes,
      longevity: product.longevity ?? "",
      sillage: product.sillage ?? "",
      isActive: product.isActive,
      isFeatured: product.isFeatured,
      isNewArrival: product.isNewArrival,
      variants: product.variants.map((v) => ({
        id: isNew || v.id.startsWith("var-") ? undefined : v.id,
        mlSize: v.mlSize,
        price: v.price ?? undefined,
        mrp: v.mrp ?? undefined,
        stock: v.stock,
        sku: v.sku,
        lowStockThreshold: v.lowStockThreshold,
      })),
    };

    if (isNew) {
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } else {
      await apiFetch(`/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    }
    await refreshAll();
    showToast(`Saved "${product.name}".`);
  };

  const adjustStock = async (params: {
    variantId: string;
    delta: number;
    reason: StockReason;
    refId: string;
    note?: string;
  }) => {
    await apiFetch("/stock/adjust", {
      method: "POST",
      body: JSON.stringify(params),
    });
    await refreshAll();
    showToast("Stock adjusted and recorded in Supabase ledger.");
  };

  const updateOrderStatus = async (
    orderId: string,
    status: OnlineOrderStatus
  ) => {
    await apiFetch(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await refreshAll();
    showToast(`Order status updated to ${status}.`);
  };

  const refundOrder = async (orderId: string) => {
    await apiFetch(`/orders/${orderId}/refund`, { method: "POST" });
    await refreshAll();
    showToast("Order refunded and stock restored.");
  };

  const cancelOfflineBill = async (billId: string) => {
    await apiFetch(`/bills/${billId}/cancel`, { method: "POST" });
    await refreshAll();
    showToast("Offline bill cancelled and stock restored.");
  };

  const toggleBannerActive = async (bannerId: string) => {
    await apiFetch(`/marketing/banners/${bannerId}/toggle`, {
      method: "PATCH",
    });
    await refreshAll();
    showToast("Banner status updated.");
  };

  const saveBanner = async (banner: BannerAd, isNew = true) => {
    const payload = {
      eyebrow: banner.eyebrow,
      title: banner.title,
      subtitle: banner.subtitle,
      ctaLabel: banner.ctaLabel,
      link: banner.link,
      image: banner.image,
      theme: banner.theme,
      position: banner.position,
      startDate: banner.startDate,
      endDate: banner.endDate,
      sortOrder: banner.sortOrder,
      isActive: banner.isActive,
    };
    if (isNew) {
      await apiFetch("/marketing/banners", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } else {
      await apiFetch(`/marketing/banners/${banner.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    }
    await refreshAll();
    showToast("Banner saved.");
  };

  const toggleCouponActive = async (couponId: string) => {
    await apiFetch(`/marketing/coupons/${couponId}/toggle`, {
      method: "PATCH",
    });
    await refreshAll();
    showToast("Coupon status updated.");
  };

  const saveCoupon = async (coupon: Coupon) => {
    await apiFetch("/marketing/coupons", {
      method: "POST",
      body: JSON.stringify({
        code: coupon.code,
        description: coupon.description,
        type: coupon.type,
        value: coupon.value,
        minOrder: coupon.minOrder,
        expiryDate: coupon.expiryDate,
        isActive: coupon.isActive,
      }),
    });
    await refreshAll();
    showToast(`Coupon ${coupon.code} created.`);
  };

  const toggleStaffActive = async (staffId: string) => {
    await apiFetch(`/staff/${staffId}/toggle`, { method: "PATCH" });
    await refreshAll();
    showToast("Staff account status updated.");
  };

  const addStaffMember = async (member: {
    name: string;
    username: string;
    phone: string;
    password: string;
    role: StaffRole;
  }) => {
    await apiFetch("/staff", {
      method: "POST",
      body: JSON.stringify(member),
    });
    await refreshAll();
    showToast(`${member.role} account created.`);
  };

  const resetStaffPassword = async (staffId: string, password: string) => {
    await apiFetch(`/staff/${staffId}/password`, {
      method: "PATCH",
      body: JSON.stringify({ password }),
    });
    showToast("Staff password updated.");
  };

  const updateSettings = async (next: Partial<ShopSettings>) => {
    const updated = await apiFetch<ShopSettings>("/settings", {
      method: "PATCH",
      body: JSON.stringify(next),
    });
    setSettings(updated);
    if (isAdmin) {
      setPermissions({
        canViewAnalytics: true,
        canViewTotalSales: true,
        canViewPrices: true,
        canViewReports: true,
        canManageProducts: true,
        canManageStock: true,
        canManageOrders: true,
        canViewBills: true,
        canViewCustomers: true,
        canManageMarketing: true,
        canApplyDiscounts: true,
      });
    }
    showToast("Settings & Manager permissions saved to Supabase.");
  };

  const uploadImage = async (file: File) => {
    const optimized = await compressImageToWebP(file, {
      maxWidth: 1200,
      maxHeight: 1200,
      quality: 0.82,
    });
    const fd = new FormData();
    fd.append("file", optimized);
    const res = await apiFetch<{ url: string }>("/storage/upload", {
      method: "POST",
      body: fd,
    });
    return res.url;
  };

  const fetchReportExport = async (type: string) =>
    apiFetch<Record<string, unknown>[]>(
      `/analytics/reports/export?type=${encodeURIComponent(type)}`
    );

  return (
    <AdminStateContext.Provider
      value={{
        ready,
        loadingData,
        staffUser,
        permissions,
        isAdmin,
        products,
        orders,
        bills,
        customers,
        stockLedger,
        banners,
        coupons,
        staff,
        settings,
        analytics,
        loginStaff,
        logoutStaff,
        refreshAll,
        toggleProductActive,
        saveProduct,
        adjustStock,
        updateOrderStatus,
        refundOrder,
        cancelOfflineBill,
        toggleBannerActive,
        saveBanner,
        toggleCouponActive,
        saveCoupon,
        toggleStaffActive,
        addStaffMember,
        resetStaffPassword,
        updateSettings,
        uploadImage,
        fetchReportExport,
        toastMessage,
        showToast,
      }}
    >
      {children}
      {toastMessage && (
        <div className="no-print fixed bottom-5 right-5 z-50 border border-[#C5A059] bg-[#121212] px-5 py-3 text-xs font-medium text-white shadow-xl">
          {toastMessage}
        </div>
      )}
    </AdminStateContext.Provider>
  );
}

export function useAdminState() {
  const ctx = useContext(AdminStateContext);
  if (!ctx) {
    throw new Error("useAdminState must be used inside AdminStateProvider");
  }
  return ctx;
}

