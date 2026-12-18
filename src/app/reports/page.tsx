"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, Lock } from "lucide-react";
import { useAdminState } from "@/components/providers/AdminStateProvider";

const REPORT_TYPES = [
  {
    id: "orders",
    title: "Online Storefront Orders",
    desc: "Order numbers, fulfillment statuses, payment statuses, and totals.",
  },
  {
    id: "bills",
    title: "Offline Counter Bills (CRM)",
    desc: "POS bill numbers, staff names, payment modes, and totals.",
  },
  {
    id: "stock",
    title: "Products & ML Variant Stock",
    desc: "Every perfume, ML size, SKU, rate, current stock, and low-stock thresholds.",
  },
];

export default function AdminReportsPage() {
  const { isAdmin, permissions, fetchReportExport, showToast } = useAdminState();
  const [downloading, setDownloading] = useState<string | null>(null);

  if (!isAdmin && !permissions.canViewReports) {
    return (
      <div className="rounded-xl border border-[#E8E2D7] bg-white p-8 text-center text-xs">
        <Lock className="mx-auto h-8 w-8 text-[#B88933]" />
        <h1 className="mt-3 font-serif text-2xl font-semibold">
          Reports Restricted
        </h1>
        <p className="mt-1 text-neutral-500">
          Excel / CSV reports are hidden for Manager logins by Admin settings.
        </p>
      </div>
    );
  }

  const triggerDownload = async (type: string) => {
    setDownloading(type);
    try {
      const rows = await fetchReportExport(type);
      if (!rows.length) {
        showToast("No records to export.");
        return;
      }
      const headers = Object.keys(rows[0]);
      const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
          headers
            .map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`)
            .join(",")
        ),
      ];
      const blob = new Blob([csvLines.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `amin-perfumes-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${rows.length} rows (${type}.csv).`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold">
          Excel &amp; CSV Reports
        </h1>
        <p className="text-xs text-neutral-500">
          Live store &amp; counter records ready for instant spreadsheet export.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {REPORT_TYPES.map((rep) => (
          <div
            key={rep.id}
            className="flex flex-col justify-between rounded-xl border border-[#E8E2D7] bg-white p-5 text-xs"
          >
            <div>
              <FileSpreadsheet className="h-6 w-6 text-[#B88933]" />
              <h2 className="mt-3 font-serif text-xl font-semibold">
                {rep.title}
              </h2>
              <p className="mt-1 text-neutral-500">{rep.desc}</p>
            </div>
            <button
              type="button"
              disabled={downloading === rep.id}
              onClick={() => void triggerDownload(rep.id)}
              className="mt-4 inline-flex items-center justify-center gap-2 bg-[#0E0E10] px-4 py-2.5 font-semibold uppercase text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading === rep.id ? "Exporting..." : "Download CSV"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

