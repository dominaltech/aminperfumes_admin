"use client";

import React from "react";
import { DeliveryChargesCard } from "@/components/DeliveryChargesCard";

export default function AdminDeliveryPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
          Delivery Charges
        </h1>
        <p className="text-xs text-neutral-500">
          Manage storefront shipping charges applicable to all online orders.
        </p>
      </div>
      <DeliveryChargesCard />
    </div>
  );
}
