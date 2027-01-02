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
import {
  cleanupUnusedAminMedia,
  isMissingColumnError,
  normalizeCategoryConfig,
  normalizeCdnUrl,
} from "@/lib/server/cdn";
import { DEFAULT_TOP_NOTE_OPTIONS } from "@/lib/fragrance-options";

export const dynamic = "force-dynamic";

function serializeSettings(
  row: Record<string, unknown>,
  effectivePermissions?: unknown
) {
  return {
    shopName: row.shopName,
    tagline: row.tagline,
    address: row.address,
    phone: row.phone,
    email:
      !row.email ||
      ["concierge@aminperfumes.in", "aminperfumesin@gmail.com"].includes(
        String(row.email).trim().toLowerCase()
      )
        ? "support@aminperfumes.in"
        : row.email,
    gstin: row.gstin,
    invoiceFooter: row.invoiceFooter,
    deliveryCharge: paiseToRupees(Number(row.deliveryChargePaise ?? 0)),
    freeDeliveryAbove: paiseToRupees(Number(row.freeDeliveryPaise ?? 0)),
    lowStockDefault: Number(row.lowStockDefault ?? 8),
    helperCanDiscount: Boolean(row.helperCanDiscount),
    managerPermissions: mergeManagerPermissions(row.managerPermissions),
    shipprimeLiveRatesEnabled:
      typeof row.shipprimeLiveRatesEnabled === "boolean"
        ? row.shipprimeLiveRatesEnabled
        : true,
    shipprimeAutoCreateOrder:
      typeof row.shipprimeAutoCreateOrder === "boolean"
        ? row.shipprimeAutoCreateOrder
        : true,
    shipprimeAutoPack:
      typeof row.shipprimeAutoPack === "boolean"
        ? row.shipprimeAutoPack
        : false,
    shipprimePreferredTpls: Array.isArray(row.shipprimePreferredTpls)
      ? (row.shipprimePreferredTpls as string[])
      : ["XPRESSBEES", "DTDC", "SHADOWFAX", "DELHIVERY"],
    shipprimePickupName: String(row.shipprimePickupName ?? "AMiN PERFUMES"),
    shipprimePickupPhone: String(row.shipprimePickupPhone ?? "7020754990"),
    shipprimePickupAddress1: String(
      row.shipprimePickupAddress1 ??
        "shop no. 5, Rahat Central Park, Kidwai chawk"
    ),
    shipprimePickupAddress2: String(
      row.shipprimePickupAddress2 ?? "Siddeshwar Peth"
    ),
    shipprimePickupCity: String(row.shipprimePickupCity ?? "Solapur"),
    shipprimePickupState: String(row.shipprimePickupState ?? "Maharashtra"),
    shipprimePickupPincode: String(row.shipprimePickupPincode ?? "413001"),
    shipprimeDefaultWeightGrams: Number(
      row.shipprimeDefaultWeightGrams ??
        (row.shiprocketDefaultWeightKg != null
          ? Number(row.shiprocketDefaultWeightKg) * 1000
          : 500)
    ),
    shipprimeDefaultLengthCm: Number(
      row.shipprimeDefaultLengthCm ?? row.shiprocketDefaultLengthCm ?? 15
    ),
    shipprimeDefaultBreadthCm: Number(
      row.shipprimeDefaultBreadthCm ?? row.shiprocketDefaultBreadthCm ?? 10
    ),
    shipprimeDefaultHeightCm: Number(
      row.shipprimeDefaultHeightCm ?? row.shiprocketDefaultHeightCm ?? 8
    ),
    shipprimeHsnCode: String(
      row.shipprimeHsnCode ?? row.shiprocketHsnCode ?? "330300"
    ),
    codEnabled: typeof row.codEnabled === "boolean" ? row.codEnabled : true,
    prepaidDiscountType:
      String(row.prepaidDiscountType ?? "PERCENT").toUpperCase() === "FLAT"
        ? ("FLAT" as const)
        : ("PERCENT" as const),
    prepaidDiscountPercent: Number(row.prepaidDiscountPercent ?? 0),
    prepaidDiscountFlat: paiseToRupees(
      Number(row.prepaidDiscountFlatPaise ?? 0)
    ),
    codExtraCharge: paiseToRupees(Number(row.codExtraChargePaise ?? 0)),
    codAdvanceAmount: paiseToRupees(Number(row.codAdvanceAmountPaise ?? 0)),
    locationApiKeys: Array.isArray(row.locationApiKeys)
      ? (row.locationApiKeys as string[])
      : [],
    categoryConfig: normalizeCategoryConfig(row.categoryConfig),
    promoVideoUrl: normalizeCdnUrl(
      typeof row.promoVideoUrl === "string" ? row.promoVideoUrl : ""
    ),
    promoVideoTitle: String(row.promoVideoTitle ?? ""),
    promoVideoSubtitle: String(row.promoVideoSubtitle ?? ""),
    promoVideoLink: String(row.promoVideoLink ?? "/products"),
    discoveryRewardEnabled:
      typeof row.discoveryRewardEnabled === "boolean"
        ? row.discoveryRewardEnabled
        : true,
    discoveryRewardType:
      String(row.discoveryRewardType ?? "FLAT").toUpperCase() === "PERCENT"
        ? ("PERCENT" as const)
        : ("FLAT" as const),
    discoveryRewardValue: Math.max(0, Number(row.discoveryRewardValue ?? 499)),
    topNoteOptions:
      Array.isArray(row.topNoteOptions) && row.topNoteOptions.length > 0
        ? Array.from(
            new Set(
              (row.topNoteOptions as unknown[])
                .map((n) => String(n ?? "").trim())
                .filter(Boolean)
            )
          )
        : DEFAULT_TOP_NOTE_OPTIONS,
    ...(effectivePermissions !== undefined ? { effectivePermissions } : {}),
  };
}

function buildShipprimeSettingsPatch(
  body: Record<string, unknown>,
  current: Record<string, unknown>
) {
  const patch: Record<string, unknown> = {};
  if (body.deliveryCharge !== undefined) {
    patch.deliveryChargePaise = rupeesToPaise(
      Math.max(0, Number(body.deliveryCharge) || 0)
    );
  }
  if (body.freeDeliveryAbove !== undefined) {
    patch.freeDeliveryPaise = rupeesToPaise(
      Math.max(0, Number(body.freeDeliveryAbove) || 0)
    );
  }
  if (body.codEnabled !== undefined) {
    patch.codEnabled = Boolean(body.codEnabled);
  }
  if (body.prepaidDiscountPercent !== undefined) {
    const pct = Number(body.prepaidDiscountPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
      throw new Error("Prepaid discount must be between 0% and 50%");
    }
    patch.prepaidDiscountPercent = pct;
  }
  if (body.codExtraCharge !== undefined) {
    patch.codExtraChargePaise = rupeesToPaise(
      Math.max(0, Number(body.codExtraCharge) || 0)
    );
  }
  if (body.codAdvanceAmount !== undefined) {
    patch.codAdvanceAmountPaise = rupeesToPaise(
      Math.max(0, Number(body.codAdvanceAmount) || 0)
    );
  }
  if (body.locationApiKeys !== undefined) {
    patch.locationApiKeys = Array.isArray(body.locationApiKeys)
      ? body.locationApiKeys.map((k) => String(k).trim()).filter(Boolean)
      : [];
  }
  if (body.shipprimeLiveRatesEnabled !== undefined) {
    patch.shipprimeLiveRatesEnabled = Boolean(body.shipprimeLiveRatesEnabled);
  }
  if (body.shipprimeAutoCreateOrder !== undefined) {
    patch.shipprimeAutoCreateOrder = Boolean(body.shipprimeAutoCreateOrder);
  }
  if (body.shipprimeAutoPack !== undefined) {
    patch.shipprimeAutoPack = Boolean(body.shipprimeAutoPack);
  }
  if (body.shipprimePreferredTpls !== undefined) {
    const arr = Array.isArray(body.shipprimePreferredTpls)
      ? body.shipprimePreferredTpls
          .map((t) => String(t).trim().toUpperCase())
          .filter(Boolean)
      : [];
    patch.shipprimePreferredTpls = arr;
  }
  if (body.shipprimePickupName !== undefined) {
    patch.shipprimePickupName =
      String(body.shipprimePickupName).trim() ||
      String(current.shipprimePickupName ?? "AMiN PERFUMES");
  }
  if (body.shipprimePickupPhone !== undefined) {
    const cleanPhone = String(body.shipprimePickupPhone)
      .replace(/\D/g, "")
      .slice(-10);
    if (!/^\d{10}$/.test(cleanPhone)) {
      throw new Error("Pickup phone must be a valid 10-digit mobile number");
    }
    patch.shipprimePickupPhone = cleanPhone;
  }
  if (body.shipprimePickupAddress1 !== undefined) {
    patch.shipprimePickupAddress1 =
      String(body.shipprimePickupAddress1).trim() ||
      String(current.shipprimePickupAddress1 ?? "");
  }
  if (body.shipprimePickupAddress2 !== undefined) {
    patch.shipprimePickupAddress2 = String(body.shipprimePickupAddress2).trim();
  }
  if (body.shipprimePickupCity !== undefined) {
    patch.shipprimePickupCity =
      String(body.shipprimePickupCity).trim() ||
      String(current.shipprimePickupCity ?? "Solapur");
  }
  if (body.shipprimePickupState !== undefined) {
    patch.shipprimePickupState =
      String(body.shipprimePickupState).trim() ||
      String(current.shipprimePickupState ?? "Maharashtra");
  }
  if (body.shipprimePickupPincode !== undefined) {
    const cleanPin = String(body.shipprimePickupPincode)
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!/^\d{6}$/.test(cleanPin)) {
      throw new Error("Pickup pincode must be a valid 6-digit pincode");
    }
    patch.shipprimePickupPincode = cleanPin;
  }
  if (body.shipprimeDefaultWeightGrams !== undefined) {
    patch.shipprimeDefaultWeightGrams = Math.max(
      50,
      Math.round(Number(body.shipprimeDefaultWeightGrams) || 500)
    );
  }
  if (body.shipprimeDefaultLengthCm !== undefined) {
    patch.shipprimeDefaultLengthCm = Math.max(
      1,
      Number(body.shipprimeDefaultLengthCm) || 15
    );
  }
  if (body.shipprimeDefaultBreadthCm !== undefined) {
    patch.shipprimeDefaultBreadthCm = Math.max(
      1,
      Number(body.shipprimeDefaultBreadthCm) || 10
    );
  }
  if (body.shipprimeDefaultHeightCm !== undefined) {
    patch.shipprimeDefaultHeightCm = Math.max(
      1,
      Number(body.shipprimeDefaultHeightCm) || 8
    );
  }
  if (body.shipprimeHsnCode !== undefined) {
    patch.shipprimeHsnCode = String(body.shipprimeHsnCode).trim() || "330300";
  }
  return patch;
}

export async function GET(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const s = await getShopSettingsServer();
  const effectivePermissions = await getPermissionsForStaffRole(auth.role);
  return NextResponse.json(
    serializeSettings(s as Record<string, unknown>, effectivePermissions),
    { headers: { "Cache-Control": "no-store" } }
  );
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
  const current = (await getShopSettingsServer()) as Record<string, unknown>;
  const sb = getSupabaseAdmin();

  let spPatch: Record<string, unknown>;
  try {
    spPatch = buildShipprimeSettingsPatch(body, current);
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Invalid settings" },
      { status: 400 }
    );
  }

  const extraPrepaidPatch: Record<string, unknown> = {};
  if (body.prepaidDiscountType !== undefined) {
    extraPrepaidPatch.prepaidDiscountType =
      String(body.prepaidDiscountType).toUpperCase() === "FLAT"
        ? "FLAT"
        : "PERCENT";
  }
  if (body.prepaidDiscountFlat !== undefined) {
    extraPrepaidPatch.prepaidDiscountFlatPaise = rupeesToPaise(
      Math.max(0, Number(body.prepaidDiscountFlat) || 0)
    );
  }

  if (auth.role === "MANAGER") {
    let { data: updated, error } = await sb
      .from("ShopSettings")
      .update({
        ...spPatch,
        ...extraPrepaidPatch,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", "default")
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await sb
        .from("ShopSettings")
        .update({
          ...spPatch,
          updatedAt: new Date().toISOString(),
        })
        .eq("id", "default")
        .select("*")
        .single();
      updated = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    await logAudit(auth.sub, "UPDATE_DELIVERY_SETTINGS", "ShopSettings", "default", {
      ...spPatch,
      ...extraPrepaidPatch,
    });

    return NextResponse.json(serializeSettings(updated as Record<string, unknown>));
  }

  const nextPerms = body.managerPermissions
    ? mergeManagerPermissions({
        ...(current.managerPermissions as Record<string, unknown>),
        ...(body.managerPermissions as Record<string, unknown>),
      })
    : current.managerPermissions;

  const storefrontMediaPatch: Record<string, unknown> = {};
  if (body.categoryConfig !== undefined) {
    storefrontMediaPatch.categoryConfig = normalizeCategoryConfig(
      body.categoryConfig
    );
  }
  if (body.promoVideoUrl !== undefined) {
    storefrontMediaPatch.promoVideoUrl = normalizeCdnUrl(
      String(body.promoVideoUrl ?? "")
    );
  }
  if (body.promoVideoTitle !== undefined) {
    storefrontMediaPatch.promoVideoTitle = String(
      body.promoVideoTitle ?? ""
    ).trim();
  }
  if (body.promoVideoSubtitle !== undefined) {
    storefrontMediaPatch.promoVideoSubtitle = String(
      body.promoVideoSubtitle ?? ""
    ).trim();
  }
  if (body.promoVideoLink !== undefined) {
    storefrontMediaPatch.promoVideoLink =
      String(body.promoVideoLink ?? "/products").trim() || "/products";
  }
  if (body.discoveryRewardEnabled !== undefined) {
    storefrontMediaPatch.discoveryRewardEnabled = Boolean(
      body.discoveryRewardEnabled
    );
  }
  if (body.discoveryRewardType !== undefined) {
    storefrontMediaPatch.discoveryRewardType =
      String(body.discoveryRewardType).toUpperCase() === "PERCENT"
        ? "PERCENT"
        : "FLAT";
  }
  if (body.discoveryRewardValue !== undefined) {
    storefrontMediaPatch.discoveryRewardValue = Math.max(
      0,
      Math.round(Number(body.discoveryRewardValue) || 0)
    );
  }
  if (body.topNoteOptions !== undefined && Array.isArray(body.topNoteOptions)) {
    const cleanedNotes = Array.from(
      new Set(
        body.topNoteOptions
          .map((n) => String(n ?? "").trim())
          .filter(Boolean)
      )
    );
    if (cleanedNotes.length > 0) {
      storefrontMediaPatch.topNoteOptions = cleanedNotes;
    }
  }

  const baseUpdate = {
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
    ...spPatch,
    updatedAt: new Date().toISOString(),
  };

  let { data: updated, error } = await sb
    .from("ShopSettings")
    .update({
      ...baseUpdate,
      ...extraPrepaidPatch,
      ...storefrontMediaPatch,
    })
    .eq("id", "default")
    .select("*")
    .single();

  if (error && isMissingColumnError(error)) {
    const retry = await sb
      .from("ShopSettings")
      .update(baseUpdate)
      .eq("id", "default")
      .select("*")
      .single();
    updated = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }

  // Automatically remove replaced promo videos & category images from Supabase Storage
  const prevCats = Array.isArray(current.categoryConfig)
    ? (current.categoryConfig as Array<{ imageUrl?: string }>)
    : [];
  const nextCats = Array.isArray(updated.categoryConfig)
    ? (updated.categoryConfig as Array<{ imageUrl?: string }>)
    : prevCats;

  await cleanupUnusedAminMedia(
    sb,
    [
      typeof current.promoVideoUrl === "string" ? current.promoVideoUrl : "",
      ...prevCats.map((c) => c?.imageUrl ?? ""),
    ],
    [
      typeof updated.promoVideoUrl === "string" ? updated.promoVideoUrl : "",
      ...nextCats.map((c) => c?.imageUrl ?? ""),
    ]
  );

  await logAudit(auth.sub, "UPDATE_SETTINGS", "ShopSettings", "default", {
    managerPermissionsUpdated: Boolean(body.managerPermissions),
    shipprimeUpdated: Object.keys(spPatch).length > 0,
  });

  return NextResponse.json(serializeSettings(updated as Record<string, unknown>));
}
