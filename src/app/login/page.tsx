"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { useAdminState } from "@/components/providers/AdminStateProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const { ready, staffUser } = useAdminState();

  useEffect(() => {
    if (ready && staffUser) {
      router.replace("/");
    }
  }, [ready, staffUser, router]);

  return <AdminLoginForm redirectTo="/" />;
}
