"use client";

import React from "react";
import { ExternalLink, Printer, Truck, X } from "lucide-react";
import { OnlineOrder, ShopSettings } from "@/lib/types";
import { formatDateIST } from "@/lib/format";

export function ShippingLabelModal({
  order,
  settings,
  onClose,
  onOpenShipModal,
}: {
  order: OnlineOrder;
  settings: ShopSettings | null;
  onClose: () => void;
  onOpenShipModal: (ord: OnlineOrder) => void;
}) {
  const isCod =
    order.paymentMode === "COD" || order.paymentMode === "PARTIAL_COD";
  const codAmount = Math.max(
    0,
    Math.round(order.codBalance ?? order.total ?? 0)
  );
  const weightKg = ((order.packageWeightKg ?? 0.4) || 0.4).toFixed(2);
  const awb = (order.awbCode ?? "").trim();
  const barcodeUrl = awb
    ? `https://bwipjs-api.metafloor.com/?bcid=code128&text=${encodeURIComponent(
        awb
      )}&scale=2&height=14`
    : "";
  const qrUrl = awb
    ? `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
        awb
      )}`
    : "";

  const buildBrandedLabelHtml = () => {
    const addr = order.address ?? {};
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Label-${awb || order.orderNo}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; padding: 12px; }
  .label { width: 100%; max-width: 390px; margin: 0 auto; border: 2px solid #000; padding: 12px; font-size: 11px; line-height: 1.35; }
  .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
  .divider { border-top: 1.5px solid #000; margin: 10px 0; }
  .logo { max-width: 110px; max-height: 60px; height: auto; object-fit: contain; }
  .title { font-size: 13px; font-weight: 700; margin-bottom: 4px; }
  .bold { font-weight: 700; }
  .footer { text-align: center; font-size: 9.5px; line-height: 1.4; }
  .barcode { max-width: 210px; height: auto; display: block; margin-top: 6px; }
  .qr { width: 105px; height: 105px; display: block; margin-left: auto; }
  @media print { body { padding: 0; } .label { max-width: 100%; border: 2px solid #000; } }
</style>
</head>
<body>
  <div class="label">
    <div class="row">
      <div style="flex:1">
        <div class="bold" style="font-size:12px;margin-bottom:4px;">Shipped To</div>
        <div class="bold" style="font-size:12px;">${order.customerName || "Customer"}</div>
        <div>${addr.line1 || ""}${addr.line2 ? `, ${addr.line2}` : ""}</div>
        <div>${addr.city || ""}${addr.state ? `, ${addr.state}` : ""}</div>
        <div>${addr.pincode || ""}</div>
        <div class="bold" style="margin-top:4px;">Mobile: ${order.customerPhone || ""}</div>
      </div>
      <div>
        <img src="${window.location.origin}/Amin_Perfumes_logo.png" alt="AMiN PERFUMES" class="logo" />
      </div>
    </div>

    <div class="divider"></div>

    <div class="row">
      <div style="flex:1">
        <div class="title">${isCod ? "CASH ON DELIVERY" : "PREPAID"}</div>
        ${
          isCod
            ? `<div class="bold" style="font-size:11.5px;margin-bottom:2px;">Amount To Collect: INR ${codAmount.toFixed(
                2
              )}</div>`
            : ""
        }
        <div>Order Date: ${formatDateIST(order.createdAt)}</div>
        <div>Weight: ${weightKg} kg</div>
        ${barcodeUrl ? `<img src="${barcodeUrl}" alt="AWB Barcode" class="barcode" />` : ""}
        <div class="bold" style="margin-top:4px;">Order: ${order.orderNo}</div>
      </div>
      <div style="text-align:center">
        ${qrUrl ? `<img src="${qrUrl}" alt="AWB QR" class="qr" />` : ""}
        <div class="bold" style="font-size:11px;margin-top:4px;">${order.courierName || "COURIER"}</div>
        <div style="font-family:monospace;font-size:10px;font-weight:700;">${awb}</div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="row" style="align-items:center">
      <div style="flex:1">
        <div class="bold">Shipped By</div>
        <div style="font-style:italic;font-size:10px;">(If undelivered, return to)</div>
        <div class="bold" style="margin-top:2px;">${settings?.shopName || "AMiN PERFUMES"}</div>
        <div>${settings?.shipprimePickupAddress1 || settings?.address || ""}</div>
        <div>${settings?.shipprimePickupCity || "Solapur"}, ${settings?.shipprimePickupState || "Maharashtra"}</div>
        <div>${settings?.shipprimePickupPincode || "413001"}</div>
      </div>
      <div style="text-align:center">
        ${barcodeUrl ? `<img src="${barcodeUrl}" alt="AWB Barcode" style="max-width:140px;height:auto;display:block;" />` : ""}
        <div style="font-family:monospace;font-size:9.5px;font-weight:700;margin-top:2px;">${awb}</div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="footer">
      <div class="bold">For Support Contact:</div>
      <div>Phone: ${settings?.phone || "+917020754990"}</div>
      <div>Email: ${!settings?.email || ["concierge@aminperfumes.in", "aminperfumesin@gmail.com"].includes(settings.email.trim().toLowerCase()) ? "support@aminperfumes.in" : settings.email}</div>
    </div>
  </div>
  <script>
    (function() {
      var imgs = Array.prototype.slice.call(document.images);
      var loaded = 0;
      var done = function() { setTimeout(function() { window.print(); }, 250); };
      if (imgs.length === 0) return done();
      imgs.forEach(function(img) {
        if (img.complete) {
          loaded++;
          if (loaded === imgs.length) done();
        } else {
          img.onload = img.onerror = function() {
            loaded++;
            if (loaded === imgs.length) done();
          };
        }
      });
    })();
  </script>
</body>
</html>`;
  };

  const handlePrintBrandedLabel = () => {
    const win = window.open("", "_blank", "width=460,height=720");
    if (!win) return;
    win.document.open();
    win.document.write(buildBrandedLabelHtml());
    win.document.close();
  };

  const handleDownloadBrandedLabel = () => {
    const blob = new Blob([buildBrandedLabelHtml()], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `label-${awb || order.orderNo}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Shipping Label — {order.orderNo}
            </h2>
            <p className="text-[11px] text-neutral-500">
              {order.courierName || "Courier"} • AWB:{" "}
              <span className="font-mono font-semibold text-[#141414]">
                {order.awbCode || "—"}
              </span>
            </p>
          </div>
          <button type="button" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {order.awbCode ? (
          <div className="mt-5 space-y-3">
            <p className="text-neutral-600">
              Print the **AMiN-branded label** (matches your ShipPrime template
              with logo &amp; footer) or download ShipPrime&apos;s official PDF.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handlePrintBrandedLabel}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print Label
              </button>
              <button
                type="button"
                onClick={handleDownloadBrandedLabel}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C5A059] bg-[#FAF8F4] px-3 py-2.5 font-semibold text-[#8A6421] hover:bg-[#F4EFE6]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Download Label
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <p className="text-neutral-600">
              Shipping label is not ready yet for this order. Open ShipPrime
              fulfillment to generate the AWB &amp; label.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShipModal(order);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166]"
            >
              <Truck className="h-3.5 w-3.5" /> Open Track / Label
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
