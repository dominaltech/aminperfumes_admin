"use client";

import React from "react";
import { Lock } from "lucide-react";
import { DeliveryChargesCard } from "@/components/DeliveryChargesCard";
import { useAdminState } from "@/components/providers/AdminStateProvider";

export default function AdminDeliveryPage() {
  const { isAdmin } = useAdminState();

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Admin Access Only
        </h1>
        <p className="mt-1 text-neutral-500">
          Delivery charges can only be modified by an Admin account.
        </p>
      </div>
    );
  }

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

