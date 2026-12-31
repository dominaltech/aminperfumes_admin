"use client";

import React, { useState } from "react";
import { KeyRound, Lock, Plus, ShieldCheck, UserCheck, X } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { StaffRole } from "@/lib/types";

export default function AdminStaffPage() {
  const {
    isAdmin,
    staff,
    toggleStaffActive,
    addStaffMember,
    resetStaffPassword,
  } = useAdminState();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("MANAGER");

  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState("");

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Admin Access Only
        </h1>
        <p className="mt-1 text-neutral-500">
          Only Admin accounts can create or manage Manager and Staff logins.
        </p>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (!name.trim() || !cleanPhone || !password) return;
    const derivedUsername =
      username.trim().toLowerCase() || `mgr.${cleanPhone}`;
    await addStaffMember({
      name: name.trim(),
      username: derivedUsername,
      phone: cleanPhone,
      password,
      role,
    });
    setModalOpen(false);
    setName("");
    setUsername("");
    setPhone("");
    setPassword("");
    setRole("MANAGER");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold">
            Admin &amp; Manager Accounts
          </h1>
          <p className="text-xs text-neutral-500">
            Create Manager or Admin accounts with mobile number and password
            for both the Admin Portal and CRM PWA. Manager visibility follows
            Settings toggles.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase text-[#D6B166]"
        >
          <Plus className="h-4 w-4" /> Create Staff / Manager
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {staff.map((s) => (
          <div
            key={s.id}
            className="space-y-4 rounded-xl border border-[#E8E2D7] bg-white p-5 text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <span
                  className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                    s.role === "ADMIN"
                      ? "bg-[#0E0E10] text-[#D6B166]"
                      : "border border-[#E8E2D7] bg-[#FAF8F4] text-[#141414]"
                  }`}
                >
                  {s.role}
                </span>
                <h2 className="mt-2 font-serif text-2xl font-semibold">
                  {s.name}
                </h2>
                <p className="font-mono text-neutral-500">
                  @{s.username} • {s.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleStaffActive(s.id)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                  s.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {s.isActive ? "Active" : "Disabled"}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 border-y border-[#F4EFE6] py-3">
              <div>
                <p className="text-neutral-500">Bills Created</p>
                <p className="text-base font-bold">{s.billsCount}</p>
              </div>
              <div>
                <p className="text-neutral-500">Revenue Billed</p>
                <p className="text-base font-bold text-[#B88933]">
                  {formatINR(s.revenueHandled)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-neutral-500">
                Active: {formatShortDate(s.lastActive)}
              </span>
              <button
                type="button"
                onClick={() => setResetTarget({ id: s.id, name: s.name })}
                className="inline-flex items-center gap-1 font-semibold text-[#B88933] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" /> Reset Password
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#E8E2D7] bg-white p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B88933]">
          <ShieldCheck className="h-4 w-4" /> Role Permission Boundaries
        </div>
        <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-4">
            <p className="flex items-center gap-1.5 font-bold">
              <UserCheck className="h-4 w-4 text-[#B88933]" /> ADMIN Role
            </p>
            <p className="mt-1 text-neutral-600">
              Full Admin Portal + full CRM access: analytics, prices, total
              sales, refunds, Excel reports, staff accounts, and Manager
              visibility toggles.
            </p>
          </div>
          <div className="rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] p-4">
            <p className="font-bold">MANAGER Role</p>
            <p className="mt-1 text-neutral-600">
              Can log in to both Admin Portal and CRM via Manager Login.
              Analytics, prices, and total sales are hidden by default and
              controlled dynamically via Settings &amp; Toggles.
            </p>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                Create Staff / Manager Account
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Staff / Manager Full Name"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <input
              required
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => {
                const raw = e.target.value;
                const d = raw.replace(/\D/g, "");
                if (raw.includes("+91") || raw.trim().startsWith("0") || (d.length >= 12 && d.startsWith("91"))) {
                  setPhone(d.slice(-10));
                } else {
                  setPhone(d.length > 10 && phone.length === 10 ? phone : d.slice(0, 10));
                }
              }}
              placeholder="10-digit Mobile Number (for login, e.g. 9820123456)"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Login Username (optional, auto-created from mobile)"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full border border-[#E8E2D7] px-3 py-2"
            >
              <option value="MANAGER">MANAGER</option>
              <option value="ADMIN">ADMIN</option>
              <option value="HELPER">HELPER</option>
            </select>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Initial Password (min 6 chars)"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <button
              type="submit"
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase text-[#D6B166]"
            >
              Create Account
            </button>
          </form>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await resetStaffPassword(resetTarget.id, newPassword);
              setResetTarget(null);
              setNewPassword("");
            }}
            className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-xs"
          >
            <h2 className="font-serif text-xl font-semibold">
              Reset Password — {resetTarget.name}
            </h2>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new strong password"
              className="w-full border border-[#E8E2D7] px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="border border-[#E8E2D7] px-4 py-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-[#0E0E10] px-4 py-2 font-semibold text-[#D6B166]"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

