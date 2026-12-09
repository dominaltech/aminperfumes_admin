"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, ShieldCheck, User, UserCog } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const { loginStaff } = useAdminState();
  const [loginMode, setLoginMode] = useState<"ADMIN" | "MANAGER">("ADMIN");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await loginStaff(identifier.trim(), password, loginMode);
    setSubmitting(false);
    if (res.ok) {
      router.push("/");
    } else {
      setError(res.error || "Invalid credentials");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0E0E10] px-4 py-12">
      <div className="w-full max-w-md border border-white/15 bg-[#151518] p-8 text-white shadow-2xl">
        <div className="text-center">
          <span className="font-serif text-3xl font-semibold tracking-[0.28em]">
            AMIN
          </span>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#D6B166]">
            {loginMode === "ADMIN"
              ? "Admin Executive Portal"
              : "Manager Operations Portal"}
          </p>
          <p className="mt-3 text-xs text-neutral-400">
            {loginMode === "ADMIN"
              ? "Full access to analytics, pricing, total sales, staff, and manager permission toggles."
              : "Role-scoped portal. Analytics, prices, and total sales follow Admin Settings toggles."}
          </p>
        </div>

        {/* Dual Role Selector Tabs */}
        <div className="mt-6 grid grid-cols-2 border border-white/15 bg-[#0E0E10] p-1 text-xs font-semibold uppercase tracking-wider">
          <button
            type="button"
            onClick={() => {
              setLoginMode("ADMIN");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 transition-colors ${
              loginMode === "ADMIN"
                ? "bg-[#C69749] text-[#0E0E10]"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Admin Login
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode("MANAGER");
              setError(null);
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 transition-colors ${
              loginMode === "MANAGER"
                ? "bg-[#C69749] text-[#0E0E10]"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <UserCog className="h-3.5 w-3.5" /> Manager Login
          </button>
        </div>

        {error && (
          <div className="mt-4 border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
              {loginMode === "ADMIN"
                ? "Admin Username or Phone"
                : "Manager Username or Phone"}
            </label>
            <div className="relative mt-1.5">
              <User className="absolute left-3.5 top-3 h-4 w-4 text-[#D6B166]" />
              <input
                type="text"
                required
                placeholder={
                  loginMode === "ADMIN" ? "admin.amin" : "manager.amin"
                }
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full border border-white/15 bg-[#0E0E10] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-[#D6B166]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
              Password
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-[#D6B166]" />
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-white/15 bg-[#0E0E10] py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-[#D6B166]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 bg-[#C69749] py-3.5 text-xs font-bold uppercase tracking-[0.2em] text-[#0E0E10] hover:bg-[#D6B166] disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" />
            {submitting
              ? "Signing In..."
              : loginMode === "ADMIN"
              ? "Sign In as Admin"
              : "Sign In as Manager"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-neutral-400">
          <span className="inline-flex items-center gap-1.5 text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Supabase PostgreSQL Auth
          </span>
          <a
            href={
              process.env.NEXT_PUBLIC_STOREFRONT_URL || "http://localhost:3000"
            }
            className="underline hover:text-white"
          >
            Open Storefront
          </a>
        </div>
      </div>
    </div>
  );
}

