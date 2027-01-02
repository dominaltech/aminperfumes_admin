import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { checkStaffPermission, logAudit } from "@/lib/server/permissions";
import {
  cancelShipprimeForOrder,
  checkShipprimeServiceability,
  computeParcelSpec,
  createShipprimeOrderForOrder,
  getShipprimeRuntimeConfig,
  mapShipprimeToOrderStatus,
  packShipprimeOrder,
  trackShipprimeShipment,
} from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canManageOrders");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const sb = getSupabaseAdmin();
  const { data: order, error } = await sb
    .from("Order")
    .select("*, items:OrderItem(*, variant:Variant(*))")
    .eq("id", id)
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ message: "Order not found" }, { status: 404 });
  }

  const addr = (order.shippingAddress ?? {}) as Record<string, unknown>;
  const deliveryPin = String(addr.pincode ?? "").replace(/\D/g, "").slice(0, 6);
  if (!/^\d{6}$/.test(deliveryPin)) {
    return NextResponse.json(
      { message: "Order has no valid 6-digit pincode" },
      { status: 400 }
    );
  }

  const cfg = await getShipprimeRuntimeConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      { message: "SHIPPRIME_API_TOKEN secret is not configured" },
      { status: 400 }
    );
  }

  const items = (order.items ?? []) as Array<
    Record<string, unknown> & { variant?: Record<string, unknown> }
  >;
  const computed = computeParcelSpec(
    items.map((it) => ({
      qty: Number(it.qty ?? 1),
      weightGrams:
        it.variant?.weightGrams != null ? Number(it.variant.weightGrams) : null,
      lengthCm:
        it.variant?.lengthCm != null ? Number(it.variant.lengthCm) : null,
      breadthCm:
        it.variant?.breadthCm != null ? Number(it.variant.breadthCm) : null,
      heightCm:
        it.variant?.heightCm != null ? Number(it.variant.heightCm) : null,
    })),
    cfg
  );

  const missingWeightItems = items
    .filter((it) => !(it.variant?.weightGrams != null && Number(it.variant.weightGrams) > 0))
    .map((it) => `${String(it.productName ?? "Item")} (${String(it.mlSize ?? "")})`);

  const overrideGrams = req.nextUrl.searchParams.get("weightGrams");
  const weightGrams =
    overrideGrams != null && Number(overrideGrams) >= 50
      ? Math.round(Number(overrideGrams))
      : order.awbCode && order.packageWeightKg != null
      ? Math.round(Number(order.packageWeightKg) * 1000)
      : computed.weightGrams;

  try {
    const svc = await checkShipprimeServiceability({
      pickupPincode: cfg.pickupAddress.pincode,
      deliveryPincode: deliveryPin,
      weightGrams,
    });

    return NextResponse.json(
      {
        pickupPincode: cfg.pickupAddress.pincode,
        deliveryPincode: deliveryPin,
        parcel: { ...computed, weightGrams, weightKg: Number((weightGrams / 1000).toFixed(3)) },
        usingDefaultWeight: missingWeightItems.length > 0,
        missingWeightItems,
        serviceable: svc.serviceable,
        zone: svc.zone,
        minDays: svc.minDays,
        maxDays: svc.maxDays,
        basedOn: svc.basedOn,
        selectedRate: svc.selectedRate,
        rates: svc.rates,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Could not check ShipPrime rates",
      },
      { status: 502 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { allowed } = await checkStaffPermission(auth.role, "canManageOrders");
  if (!allowed) {
    return NextResponse.json({ message: "Restricted" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    action?: "create" | "pack" | "track" | "cancel";
    weightGrams?: number;
    autoPack?: boolean;
  };

  if (!body.action) {
    return NextResponse.json({ message: "action is required" }, { status: 400 });
  }

  const sb = getSupabaseAdmin();

  try {
    if (body.action === "create") {
      const result = await createShipprimeOrderForOrder(id, {
        weightGrams: body.weightGrams,
        autoPack: body.autoPack,
      });
      await logAudit(auth.sub, "SHIPPRIME_CREATE", "Order", id, result);
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.action === "pack") {
      const result = await packShipprimeOrder(id, {
        weightGrams: body.weightGrams,
      });
      await logAudit(auth.sub, "SHIPPRIME_PACK", "Order", id, result);
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.action === "track") {
      const { data: order } = await sb
        .from("Order")
        .select("id, orderNo, awbCode, courierName, shipprimeStatus, estimatedDelivery, trackingUrl, trackingEvents, orderStatus")
        .eq("id", id)
        .maybeSingle();

      if (!order) {
        return NextResponse.json({ message: "Order not found" }, { status: 404 });
      }

      const live = await trackShipprimeShipment({
        awb: order.awbCode ? String(order.awbCode) : null,
        clientReferenceId: order.orderNo ? String(order.orderNo) : null,
      });
      const mappedStatus = mapShipprimeToOrderStatus(live.currentStatus);
      const updatePayload: Record<string, unknown> = {
        awbCode: live.awb || order.awbCode,
        shipprimeStatus: live.currentStatus || order.shipprimeStatus,
        courierName: live.courierName || order.courierName,
        estimatedDelivery: live.estimatedDelivery || order.estimatedDelivery,
        trackingUrl: live.trackingUrl || order.trackingUrl,
        trackingEvents:
          live.trackingEvents.length > 0
            ? live.trackingEvents
            : order.trackingEvents,
        shipprimeUpdatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (
        mappedStatus &&
        order.orderStatus !== "DELIVERED" &&
        order.orderStatus !== "CANCELLED"
      ) {
        updatePayload.orderStatus = mappedStatus;
      }

      await sb.from("Order").update(updatePayload).eq("id", id);
      await logAudit(auth.sub, "SHIPPRIME_TRACK", "Order", id, {
        status: live.currentStatus,
        awb: live.awb,
      });
      return NextResponse.json({ ok: true, ...live });
    }

    if (body.action === "cancel") {
      const result = await cancelShipprimeForOrder(id);
      await logAudit(auth.sub, "SHIPPRIME_CANCEL", "Order", id, result);
      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ message: "Unknown ShipPrime action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "ShipPrime action failed",
      },
      { status: 400 }
    );
  }
}
