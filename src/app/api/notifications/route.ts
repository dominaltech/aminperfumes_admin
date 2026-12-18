import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission, paiseToRupees } from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { getVapidConfig } from "@/lib/server/web-push";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { allowed, permissions } = await checkStaffPermission(
    auth.role,
    "canManageOrders"
  );
  if (!allowed && auth.role !== "ADMIN") {
    return NextResponse.json({
      notifications: [],
      paymentSessions: [],
      unreadCount: 0,
      vapidPublicKey: getVapidConfig().publicKey,
    });
  }

  const showPrices = auth.role === "ADMIN" || permissions.canViewPrices;
  const sb = getSupabaseAdmin();

  const [notifRes, sessRes] = await Promise.all([
    sb
      .from("AdminNotification")
      .select("*")
      .order("createdAt", { ascending: false })
      .limit(40),
    sb
      .from("PaymentSession")
      .select("*")
      .order("createdAt", { ascending: false })
      .limit(40),
  ]);

  const notifications = (notifRes.error ? [] : notifRes.data ?? []).map((n) => ({
    id: n.id,
    type: n.type,
    title: showPrices ? n.title : String(n.title || "").replace(/₹[\d,]+/g, "₹•••"),
    body: n.body,
    url: n.url || "/orders",
    cashfreeOrderId: n.cashfreeOrderId,
    orderId: n.orderId,
    customerName: n.customerName,
    customerPhone: n.customerPhone,
    amount: showPrices && n.amountPaise != null ? paiseToRupees(n.amountPaise) : null,
    isRead: Boolean(n.isRead),
    createdAt: n.createdAt,
  }));

  const rawSessions = sessRes.error ? [] : sessRes.data ?? [];
  const variantIds = Array.from(
    new Set(
      rawSessions.flatMap((s) =>
        Array.isArray(s.items)
          ? (s.items as Array<{ variantId?: string }>)
              .map((it) => it.variantId)
              .filter(Boolean)
          : []
      )
    )
  ) as string[];

  const variantLookup = new Map<string, { productName: string; mlSize: string }>();
  if (variantIds.length > 0) {
    const { data: vRows } = await sb
      .from("Variant")
      .select("id, mlSize, product:Product(name)")
      .in("id", variantIds);
    for (const v of vRows ?? []) {
      const prod = v.product as { name?: string } | null;
      variantLookup.set(String(v.id), {
        productName: prod?.name || "Fragrance",
        mlSize: String(v.mlSize || ""),
      });
    }
  }

  const paymentSessions = rawSessions.map((s) => {
    const addr = (s.shippingAddress ?? {}) as {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pincode?: string;
    };
    const items = (Array.isArray(s.items) ? s.items : []).map(
      (it: { variantId?: string; qty?: number }) => {
        const meta = it.variantId ? variantLookup.get(String(it.variantId)) : undefined;
        return {
          productName: meta?.productName || "Fragrance",
          mlSize: meta?.mlSize || "",
          qty: Number(it.qty ?? 1),
        };
      }
    );
    return {
      id: s.id,
      cashfreeOrderId: s.cashfreeOrderId,
      customerName: s.customerName,
      customerPhone: s.customerPhone,
      city: addr.city || "",
      address: addr,
      items,
      total: showPrices ? paiseToRupees(s.totalPaise) : null,
      status: s.status,
      failureReason: s.failureReason || null,
      orderId: s.orderId || null,
      createdAt: s.createdAt,
    };
  });

  return NextResponse.json({
    notifications,
    paymentSessions,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    vapidPublicKey: getVapidConfig().publicKey,
  });
}

export async function POST(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
  const sb = getSupabaseAdmin();

  if (Array.isArray(body.ids) && body.ids.length > 0) {
    await sb
      .from("AdminNotification")
      .update({ isRead: true })
      .in("id", body.ids);
  } else {
    await sb
      .from("AdminNotification")
      .update({ isRead: true })
      .eq("isRead", false);
  }

  return NextResponse.json({ ok: true });
}

