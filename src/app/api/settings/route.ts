import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import {
  getPermissionsForStaffRole,
  getShopSettingsServer,
  logAudit,
  mergeManagerPermissions,
  paiseToRupees,
  rupeesToPaise,
} from "@/lib/server/permissions";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const s = await getShopSettingsServer();
  const effectivePermissions = await getPermissionsForStaffRole(auth.role);
  return NextResponse.json({
    shopName: s.shopName,
    tagline: s.tagline,
    address: s.address,
    phone: s.phone,
    email: s.email,
    gstin: s.gstin,
    invoiceFooter: s.invoiceFooter,
    deliveryCharge: paiseToRupees(s.deliveryChargePaise),
    freeDeliveryAbove: paiseToRupees(s.freeDeliveryPaise),
    lowStockDefault: s.lowStockDefault,
    helperCanDiscount: s.helperCanDiscount,
    managerPermissions: s.managerPermissions,
    effectivePermissions,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth || (auth.role !== "ADMIN" && auth.role !== "MANAGER")) {
    return NextResponse.json(
      { message: "Staff authorization required" },
      { status: 403 }
    );
  }

  const body = (await req.json()) as Record<string, unknown>;
  const current = await getShopSettingsServer();
  const sb = getSupabaseAdmin();

  if (auth.role === "MANAGER") {
    const { data: updated, error } = await sb
      .from("ShopSettings")
      .update({
        deliveryChargePaise:
          body.deliveryCharge !== undefined
            ? rupeesToPaise(Math.max(0, Number(body.deliveryCharge)))
            : current.deliveryChargePaise,
        freeDeliveryPaise:
          body.freeDeliveryAbove !== undefined
            ? rupeesToPaise(Math.max(0, Number(body.freeDeliveryAbove)))
            : current.freeDeliveryPaise,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", "default")
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    await logAudit(auth.sub, "UPDATE_DELIVERY_SETTINGS", "ShopSettings", "default", {
      deliveryChargePaise: updated.deliveryChargePaise,
      freeDeliveryPaise: updated.freeDeliveryPaise,
    });

    return NextResponse.json({
      shopName: updated.shopName,
      tagline: updated.tagline,
      address: updated.address,
      phone: updated.phone,
      email: updated.email,
      gstin: updated.gstin,
      invoiceFooter: updated.invoiceFooter,
      deliveryCharge: paiseToRupees(updated.deliveryChargePaise),
      freeDeliveryAbove: paiseToRupees(updated.freeDeliveryPaise),
      lowStockDefault: updated.lowStockDefault,
      helperCanDiscount: updated.helperCanDiscount,
      managerPermissions: mergeManagerPermissions(updated.managerPermissions),
    });
  }

  const nextPerms = body.managerPermissions
    ? mergeManagerPermissions({
        ...current.managerPermissions,
        ...(body.managerPermissions as Record<string, unknown>),
      })
    : current.managerPermissions;

  const { data: updated, error } = await sb
    .from("ShopSettings")
    .update({
      shopName: (body.shopName as string) ?? current.shopName,
      tagline: (body.tagline as string) ?? current.tagline,
      address: (body.address as string) ?? current.address,
      phone: (body.phone as string) ?? current.phone,
      email: (body.email as string) ?? current.email,
      gstin: (body.gstin as string) ?? current.gstin,
      invoiceFooter: (body.invoiceFooter as string) ?? current.invoiceFooter,
      deliveryChargePaise:
        body.deliveryCharge !== undefined
          ? rupeesToPaise(Number(body.deliveryCharge))
          : current.deliveryChargePaise,
      freeDeliveryPaise:
        body.freeDeliveryAbove !== undefined
          ? rupeesToPaise(Number(body.freeDeliveryAbove))
          : current.freeDeliveryPaise,
      lowStockDefault:
        body.lowStockDefault !== undefined
          ? Number(body.lowStockDefault)
          : current.lowStockDefault,
      helperCanDiscount:
        body.helperCanDiscount !== undefined
          ? Boolean(body.helperCanDiscount)
          : current.helperCanDiscount,
      managerPermissions: nextPerms,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", "default")
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  await logAudit(auth.sub, "UPDATE_SETTINGS", "ShopSettings", "default", {
    managerPermissionsUpdated: Boolean(body.managerPermissions),
  });

  return NextResponse.json({
    shopName: updated.shopName,
    tagline: updated.tagline,
    address: updated.address,
    phone: updated.phone,
    email: updated.email,
    gstin: updated.gstin,
    invoiceFooter: updated.invoiceFooter,
    deliveryCharge: paiseToRupees(updated.deliveryChargePaise),
    freeDeliveryAbove: paiseToRupees(updated.freeDeliveryPaise),
    lowStockDefault: updated.lowStockDefault,
    helperCanDiscount: updated.helperCanDiscount,
    managerPermissions: mergeManagerPermissions(updated.managerPermissions),
  });
}

