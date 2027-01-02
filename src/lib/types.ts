export type GenderCategory = string;

export type ScentFamily =
  | "Oud & Woody"
  | "Floral & Rose"
  | "Amber & Spicy"
  | "Fresh & Aquatic"
  | "Musk & Oriental";

export type StaffRole = "ADMIN" | "MANAGER" | "HELPER";

export interface ManagerPermissions {
  canViewAnalytics: boolean;
  canViewTotalSales: boolean;
  canViewPrices: boolean;
  canViewReports: boolean;
  canManageProducts: boolean;
  canManageStock: boolean;
  canManageOrders: boolean;
  canViewBills: boolean;
  canViewCustomers: boolean;
  canManageMarketing: boolean;
  canApplyDiscounts: boolean;
}

export const DEFAULT_MANAGER_PERMISSIONS: ManagerPermissions = {
  canViewAnalytics: false,
  canViewTotalSales: false,
  canViewPrices: false,
  canViewReports: false,
  canManageProducts: true,
  canManageStock: true,
  canManageOrders: true,
  canViewBills: true,
  canViewCustomers: true,
  canManageMarketing: false,
  canApplyDiscounts: false,
};

export interface AuthStaffUser {
  id: string;
  name: string;
  username: string;
  phone: string;
  role: StaffRole;
}

export interface ProductVariant {
  id: string;
  productId: string;
  mlSize: string;
  price: number | null;
  mrp?: number | null;
  stock: number;
  sku: string;
  lowStockThreshold: number;
  weightGrams?: number | null;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
}

export interface CategoryConfigItem {
  slug: string;
  label: string;
  subtitle?: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: GenderCategory;
  tags?: GenderCategory[];
  scentFamily: ScentFamily;
  concentration: string;
  badge?: "BESTSELLER" | "NEW" | "PURE OUD" | "PURE OIL" | "LIMITED" | null;
  rating: number;
  reviewCount: number;
  description: string;
  story: string;
  images: string[];
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: string;
  sillage: string;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSingleVariant?: boolean;
  isDiscoverySet?: boolean;
  showFreeDelivery?: boolean;
  showOnWebsite?: boolean;
  variants: ProductVariant[];
}

export interface Address {
  id?: string;
  label?: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  dobSet: boolean;
  joinedAt: string;
  addresses: Address[];
  onlineOrdersCount: number;
  offlineBillsCount: number;
  totalSpend: number | null;
  lastVisit: string;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  productName: string;
  brand: string;
  image: string;
  mlSize: string;
  sku: string;
  qty: number;
  unitPrice: number | null;
}

export type OnlineOrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PACKED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus = "PAID" | "PENDING" | "FAILED" | "REFUNDED";

export interface TrackingCheckpoint {
  date: string;
  status: string;
  activity: string;
  location: string;
}

export interface ShipprimeRateOption {
  courier: string;
  forwardCharge: number;
  codCharge: number;
  totalCharge: number;
  rtoCharge: number;
}

export interface OnlineOrder {
  id: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number | null;
  discount: number | null;
  couponCode?: string;
  deliveryCharge: number | null;
  total: number | null;
  paymentStatus: PaymentStatus;
  paymentMode?: "PREPAID" | "COD" | "PARTIAL_COD";
  advancePaid?: number | null;
  codBalance?: number | null;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  orderStatus: OnlineOrderStatus;
  address: Address;
  createdAt: string;
  shippingProvider?: string | null;
  shipprimeOrderId?: number | null;
  awbCode?: string | null;
  courierName?: string | null;
  shipprimeStatus?: string | null;
  shipprimeZone?: string | null;
  shippingRate?: number | null;
  estimatedDelivery?: string | null;
  trackingUrl?: string | null;
  labelUrl?: string | null;
  packageWeightKg?: number | null;
  packageLengthCm?: number | null;
  packageBreadthCm?: number | null;
  packageHeightCm?: number | null;
  trackingEvents?: TrackingCheckpoint[];
  shipprimeSyncError?: string | null;
  shipprimeUpdatedAt?: string | null;
}

export type OfflinePaymentMode = "CASH" | "UPI" | "CARD" | "SPLIT";

export interface OfflineBill {
  id: string;
  billNo: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number | null;
  discount: number | null;
  total: number | null;
  paymentMode: OfflinePaymentMode;
  createdBy: string;
  createdById: string;
  status: "ACTIVE" | "CANCELLED";
  createdAt: string;
  syncStatus: "SYNCED" | "PENDING";
  idempotencyKey?: string;
}

export type StockReason =
  | "ONLINE_SALE"
  | "OFFLINE_SALE"
  | "MANUAL_ADJUST"
  | "CANCEL_RETURN";

export interface StockLedgerEntry {
  id: string;
  variantId: string;
  productName: string;
  mlSize: string;
  sku: string;
  change: number;
  balanceAfter: number;
  reason: StockReason;
  refId: string;
  userName: string;
  note?: string;
  timestamp: string;
}

export interface BannerAd {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  link: string;
  image: string;
  theme: "dark" | "light";
  position: "HERO" | "MID_PROMO";
  startDate: string;
  endDate: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: "PERCENT" | "FLAT";
  value: number;
  minOrder: number;
  usageCount: number;
  expiryDate: string;
  isActive: boolean;
  applicableCategories?: string[];
  applicableProductIds?: string[];
}

export interface StaffUser {
  id: string;
  name: string;
  username: string;
  phone: string;
  role: StaffRole;
  isActive: boolean;
  billsCount: number;
  revenueHandled: number;
  lastActive: string;
}

export interface ShopSettings {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  invoiceFooter: string;
  deliveryCharge: number;
  freeDeliveryAbove: number;
  lowStockDefault: number;
  helperCanDiscount: boolean;
  managerPermissions: ManagerPermissions;
  shipprimeLiveRatesEnabled: boolean;
  shipprimeAutoCreateOrder: boolean;
  shipprimeAutoPack: boolean;
  shipprimePreferredTpls: string[];
  shipprimePickupName: string;
  shipprimePickupPhone: string;
  shipprimePickupAddress1: string;
  shipprimePickupAddress2: string;
  shipprimePickupCity: string;
  shipprimePickupState: string;
  shipprimePickupPincode: string;
  shipprimeDefaultWeightGrams: number;
  shipprimeDefaultLengthCm: number;
  shipprimeDefaultBreadthCm: number;
  shipprimeDefaultHeightCm: number;
  shipprimeHsnCode: string;
  codEnabled: boolean;
  prepaidDiscountType?: "PERCENT" | "FLAT";
  prepaidDiscountPercent: number;
  prepaidDiscountFlat?: number;
  codExtraCharge: number;
  codAdvanceAmount: number;
  locationApiKeys?: string[];
  categoryConfig?: CategoryConfigItem[];
  promoVideoUrl?: string | null;
  promoVideoTitle?: string;
  promoVideoSubtitle?: string;
  promoVideoLink?: string;
  discoveryRewardEnabled?: boolean;
  discoveryRewardType?: "FLAT" | "PERCENT";
  discoveryRewardValue?: number;
  topNoteOptions?: string[];
}

export interface AnalyticsSummary {
  onlineOrdersCount: number;
  offlineBillsCount: number;
  onlineTotal: number | null;
  offlineTotal: number | null;
  combinedTotal: number | null;
  dailySeries: Array<{ day: string; online: number; offline: number }>;
  topSkus: Array<{
    productName: string;
    mlSize: string;
    sku: string;
    units: number;
    revenue: number | null;
  }>;
  lowStockVariants: Array<{
    id: string;
    productName: string;
    mlSize: string;
    sku: string;
    stock: number;
    lowStockThreshold: number;
  }>;
  paymentBreakdown: {
    CASH: number;
    UPI: number;
    CARD: number;
    SPLIT: number;
  };
}

export interface AdminNotificationRecord {
  id: string;
  type: string;
  title: string;
  body: string;
  url: string;
  cashfreeOrderId?: string | null;
  orderId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  amount: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface PaymentSessionRecord {
  id: string;
  cashfreeOrderId: string;
  customerName: string;
  customerPhone: string;
  city: string;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  items?: Array<{ productName: string; mlSize: string; qty: number }>;
  total: number | null;
  status: "STARTED" | "INCOMPLETE" | "FAILED" | "PAID";
  failureReason: string | null;
  orderId: string | null;
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productId: string | null;
  productName: string;
  customerId?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  reviewerName: string;
  rating: number;
  comment: string;
  showOnProduct: boolean;
  showOnHome: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}

