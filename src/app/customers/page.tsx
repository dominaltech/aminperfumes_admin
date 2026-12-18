"use client";

import React, { useState } from "react";
import {
  Edit3,
  Lock,
  MapPin,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";
import { formatINR, formatShortDate } from "@/lib/format";
import { Customer } from "@/lib/types";

export default function AdminCustomersPage() {
  const {
    isAdmin,
    permissions,
    customers,
    orders,
    bills,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    showToast,
  } = useAdminState();

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cLine1, setCLine1] = useState("");
  const [cCity, setCCity] = useState("");
  const [cState, setCState] = useState("Maharashtra");
  const [cPin, setCPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Customer | null>(null);

  if (!isAdmin && !permissions.canViewCustomers) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Customers Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Customers directory is hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const showSpend =
    isAdmin || (permissions.canViewTotalSales && permissions.canViewPrices);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.phone.includes(query)
  );

  const customerOrders = selected
    ? orders.filter((o) => o.customerPhone === selected.phone)
    : [];
  const customerBills = selected
    ? bills.filter((b) => b.customerPhone === selected.phone)
    : [];

  const openAdd = () => {
    setEditingCustomer(null);
    setCName("");
    setCPhone("");
    setCLine1("");
    setCCity("");
    setCState("Maharashtra");
    setCPin("");
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditingCustomer(c);
    setCName(c.name);
    setCPhone(c.phone);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCustomer) {
        await updateCustomer(editingCustomer.id, {
          name: cName.trim(),
          phone: cPhone.trim(),
        });
      } else {
        await createCustomer({
          name: cName.trim(),
          phone: cPhone.trim(),
          addressLine1: cLine1.trim() || undefined,
          city: cCity.trim() || undefined,
          state: cState.trim() || undefined,
          pincode: cPin.trim() || undefined,
        });
      }
      setFormOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save customer");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteCustomer(confirmDelete.id);
      setConfirmDelete(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete customer");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
            Unified Customers
          </h1>
          <p className="text-xs text-neutral-500">
            Unified directory across Online Storefront &amp; Boutique Counter.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0E0E10] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
        >
          <Plus className="h-4 w-4" /> Add Customer
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-[#E8E2D7] bg-white px-4 py-3">
        <Search className="h-4 w-4 shrink-0 text-neutral-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer name or 10-digit mobile..."
          className="w-full text-sm outline-none"
        />
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((c) => {
          const primaryAddr = c.addresses?.[0];
          return (
            <div
              key={c.id}
              className="rounded-xl border border-[#E8E2D7] bg-white p-4 text-xs shadow-sm space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#141414]">{c.name}</p>
                  <p className="font-mono text-neutral-600">+91 {c.phone}</p>
                </div>
                {showSpend && (
                  <p className="font-bold text-[#B88933]">
                    {formatINR(c.totalSpend)}
                  </p>
                )}
              </div>

              {primaryAddr && (
                <p className="flex items-start gap-1 text-[11px] text-neutral-500">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B88933]" />
                  <span>
                    {primaryAddr.line1}, {primaryAddr.city}, {primaryAddr.state} -{" "}
                    {primaryAddr.pincode}
                  </span>
                </p>
              )}

              <div className="flex items-center justify-between text-[11px] text-neutral-500">
                <span>
                  {c.onlineOrdersCount} Online • {c.offlineBillsCount} Counter
                </span>
                <span
                  className={
                    c.dobSet
                      ? "font-medium text-emerald-700"
                      : "text-neutral-400"
                  }
                >
                  {c.dobSet ? "Website Account" : "Walk-in / POS"}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#F4EFE6] pt-2.5">
                <button
                  type="button"
                  onClick={() => setSelected(c)}
                  className="flex-1 rounded border border-[#E8E2D7] py-1.5 font-semibold"
                >
                  View Ledger
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-3 py-1.5 font-semibold"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(c)}
                    className="inline-flex items-center gap-1 rounded border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#E8E2D7] bg-white md:block">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E8E2D7] bg-[#FAF8F4] text-[11px] uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Primary Address</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Orders &amp; Bills</th>
              {showSpend && <th className="px-4 py-3">Lifetime Spend</th>}
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4EFE6]">
            {filtered.map((c) => {
              const primaryAddr = c.addresses?.[0];
              return (
                <tr key={c.id} className="hover:bg-[#FAF8F4]/60">
                  <td className="px-4 py-3.5 font-semibold">{c.name}</td>
                  <td className="px-4 py-3.5 font-mono">+91 {c.phone}</td>
                  <td className="px-4 py-3.5 text-[11px] text-neutral-600">
                    {primaryAddr
                      ? `${primaryAddr.line1}, ${primaryAddr.city} - ${primaryAddr.pincode}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    {c.dobSet ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <UserCheck className="h-3.5 w-3.5" /> Website Account
                      </span>
                    ) : (
                      <span className="text-neutral-400">Walk-in POS</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {c.onlineOrdersCount} Online • {c.offlineBillsCount} Counter
                  </td>
                  {showSpend && (
                    <td className="px-4 py-3.5 font-bold text-[#B88933]">
                      {formatINR(c.totalSpend)}
                    </td>
                  )}
                  <td className="space-x-1.5 px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      Ledger
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1.5 font-semibold hover:border-[#B88933]"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(c)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Customer Ledger Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-xl bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold">
                  {selected.name}
                </h2>
                <p className="font-mono text-neutral-500">
                  +91 {selected.phone} • Joined{" "}
                  {formatShortDate(selected.joinedAt)}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.addresses?.length > 0 && (
              <div>
                <h3 className="font-semibold uppercase tracking-wider text-neutral-500">
                  Saved Addresses ({selected.addresses.length})
                </h3>
                <div className="mt-2 space-y-1.5">
                  {selected.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded border border-[#E8E2D7] bg-[#FAF8F4] p-2.5"
                    >
                      <p className="font-semibold">
                        {addr.label} • {addr.recipientName} (+91 {addr.phone})
                      </p>
                      <p className="text-neutral-600">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ""}, {addr.city},{" "}
                        {addr.state} - {addr.pincode}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="font-semibold uppercase tracking-wider text-neutral-500">
                Online Orders ({customerOrders.length})
              </h3>
              <div className="mt-2 space-y-2">
                {customerOrders.length === 0 ? (
                  <p className="text-neutral-400">No online orders yet.</p>
                ) : (
                  customerOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex justify-between rounded border border-[#E8E2D7] p-2.5"
                    >
                      <span>
                        {o.orderNo} • {o.orderStatus}
                      </span>
                      <span className="font-bold">
                        {showSpend ? formatINR(o.total) : "Restricted"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="font-semibold uppercase tracking-wider text-neutral-500">
                Counter POS Bills ({customerBills.length})
              </h3>
              <div className="mt-2 space-y-2">
                {customerBills.length === 0 ? (
                  <p className="text-neutral-400">No counter bills yet.</p>
                ) : (
                  customerBills.map((b) => (
                    <div
                      key={b.id}
                      className="flex justify-between rounded border border-[#E8E2D7] p-2.5"
                    >
                      <span>
                        {b.billNo} • {b.paymentMode}
                      </span>
                      <span className="font-bold">
                        {showSpend ? formatINR(b.total) : "Restricted"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
              <h2 className="font-serif text-xl font-semibold">
                {editingCustomer ? "Edit Customer" : "Add New Customer"}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                Full Name *
              </label>
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Customer Full Name"
                className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="font-semibold uppercase tracking-wider text-neutral-600">
                10-Digit Mobile *
              </label>
              <input
                required
                type="tel"
                maxLength={10}
                value={cPhone}
                onChange={(e) =>
                  setCPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="10-digit mobile"
                className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm font-mono"
              />
            </div>

            {!editingCustomer && (
              <>
                <div>
                  <label className="font-semibold uppercase tracking-wider text-neutral-600">
                    Address Line (Optional)
                  </label>
                  <input
                    value={cLine1}
                    onChange={(e) => setCLine1(e.target.value)}
                    placeholder="House / Street / Area"
                    className="mt-1 w-full border border-[#E8E2D7] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={cCity}
                    onChange={(e) => setCCity(e.target.value)}
                    placeholder="City"
                    className="border border-[#E8E2D7] px-2.5 py-2 text-xs"
                  />
                  <input
                    value={cState}
                    onChange={(e) => setCState(e.target.value)}
                    placeholder="State"
                    className="border border-[#E8E2D7] px-2.5 py-2 text-xs"
                  />
                  <input
                    value={cPin}
                    maxLength={6}
                    onChange={(e) =>
                      setCPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Pincode"
                    className="border border-[#E8E2D7] px-2.5 py-2 text-xs"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-[#0E0E10] py-2.5 font-semibold uppercase tracking-wider text-[#D6B166] disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingCustomer
                ? "Update Customer"
                : "Create Customer"}
            </button>
          </form>
        </div>
      )}

      {/* Delete Customer Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 text-xs shadow-2xl">
            <h2 className="font-serif text-xl font-semibold">
              Delete Customer?
            </h2>
            <p className="text-neutral-600">
              Remove <strong>{confirmDelete.name}</strong> (+91{" "}
              {confirmDelete.phone})? Customers with existing order/bill history
              cannot be deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="border border-[#E8E2D7] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                className="bg-red-600 px-4 py-2 font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
