"use client";

import React from "react";
import { DeliveryChargesCard } from "@/components/DeliveryChargesCard";
import { ShipprimeSettingsCard } from "@/components/ShipprimeSettingsCard";
import { CodSettingsCard } from "@/components/CodSettingsCard";
import { LocationApiKeysCard } from "@/components/LocationApiKeysCard";

export default function AdminDeliveryPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
          Delivery &amp; ShipPrime
        </h1>
        <p className="text-xs text-neutral-500">
          Manage storefront shipping rules, live ShipPrime courier rates, pickup warehouse, and default box weight &amp; dimensions.
        </p>
      </div>
      <DeliveryChargesCard />
      <CodSettingsCard />
      <LocationApiKeysCard />
      <ShipprimeSettingsCard />
    </div>
  );
}
