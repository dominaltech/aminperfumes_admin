"use client";

import React, { useState } from "react";
import { Download, ExternalLink, Loader2, Printer, Truck, X } from "lucide-react";
import JsBarcode from "jsbarcode";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { OnlineOrder, ShopSettings } from "@/lib/types";
import { formatDateIST } from "@/lib/format";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function generateBarcodeDataUrl(text: string): {
  dataUrl: string;
  width: number;
  height: number;
} | null {
  if (!text.trim()) return null;
  try {
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, text.trim(), {
      format: "CODE128",
      width: 2.2,
      height: 54,
      displayValue: false,
      margin: 4,
      background: "#ffffff",
      lineColor: "#000000",
    });
    return {
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

async function loadLogoDataUrl(): Promise<{
  dataUrl: string;
  aspect: number;
} | null> {
  try {
    const res = await fetch(`${window.location.origin}/Amin_Perfumes_logo.png`);
    if (!res.ok) return null;
    const blob = await res.blob();
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("read failed"));
      reader.readAsDataURL(blob);
    });
    return await new Promise<{ dataUrl: string; aspect: number }>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 400;
        const h = img.naturalHeight || 200;
        const aspect = h > 0 ? w / h : 2;
        try {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve({ dataUrl: rawDataUrl, aspect });
            return;
          }
          // Solid white base so transparent pixels never turn dark gray
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          // Slight multi-pass draw thickens hairlines so thermal prints stay bold & dark
          ctx.drawImage(img, 0, 0, w, h);
          ctx.globalAlpha = 0.45;
          ctx.drawImage(img, 0.7, 0, w, h);
          ctx.drawImage(img, -0.7, 0, w, h);
          ctx.drawImage(img, 0, 0.7, w, h);
          ctx.drawImage(img, 0, -0.7, w, h);
          ctx.globalAlpha = 1;

          const imageData = ctx.getImageData(0, 0, w, h);
          const d = imageData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum < 210) {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
              d[i + 3] = 255;
            } else if (lum < 238) {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
              d[i + 3] = Math.round(((238 - lum) / 28) * 255);
            } else {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
              d[i + 3] = 0;
            }
          }
          ctx.putImageData(imageData, 0, 0);
          resolve({ dataUrl: canvas.toDataURL("image/png"), aspect });
        } catch {
          resolve({ dataUrl: rawDataUrl, aspect });
        }
      };
      img.onerror = () => resolve({ dataUrl: rawDataUrl, aspect: 2 });
      img.src = rawDataUrl;
    });
  } catch {
    return null;
  }
}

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
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [printing, setPrinting] = useState(false);

  const isCod =
    order.paymentMode === "COD" || order.paymentMode === "PARTIAL_COD";
  const codAmount = Math.max(
    0,
    Math.round(order.codBalance ?? order.total ?? 0)
  );
  const weightKg = ((order.packageWeightKg ?? 0.4) || 0.4).toFixed(2);
  const awb = (order.awbCode ?? "").trim();
  const courierName = (order.courierName || "COURIER").trim().toUpperCase();
  const supportPhone = settings?.phone || "+91 7020754990";
  const supportEmail =
    !settings?.email ||
    ["concierge@aminperfumes.in", "aminperfumesin@gmail.com"].includes(
      settings.email.trim().toLowerCase()
    )
      ? "support@aminperfumes.in"
      : settings.email;
  const senderName = settings?.shopName || "AMiN PERFUMES";
  const senderAddr1 =
    settings?.shipprimePickupAddress1 ||
    settings?.address ||
    "Shop No.5, Rahat Central Park, Kidwai Chowk";
  const senderCityState = `${settings?.shipprimePickupCity || "Solapur"}, ${
    settings?.shipprimePickupState || "Maharashtra"
  }`;
  const senderPin = settings?.shipprimePickupPincode || "413001";
  const addr = order.address ?? {};

  const buildLabelAssets = async () => {
    const [logo, qrDataUrl] = await Promise.all([
      loadLogoDataUrl(),
      awb
        ? QRCode.toDataURL(awb, {
            margin: 1,
            width: 180,
            color: { dark: "#000000", light: "#ffffff" },
          }).catch(() => "")
        : Promise.resolve(""),
    ]);
    const barcode = generateBarcodeDataUrl(awb);
    return { logo, barcode, qrDataUrl };
  };

  const build80mmLabelHtml = (assets: {
    logo: { dataUrl: string; aspect: number } | null;
    barcode: { dataUrl: string; width: number; height: number } | null;
    qrDataUrl: string;
  }) => {
    const line1 = [addr.line1, addr.line2].filter(Boolean).join(", ");
    const cityStatePin = [addr.city, addr.state]
      .filter(Boolean)
      .join(", ")
      .concat(addr.pincode ? ` - ${addr.pincode}` : "");

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Label-${escapeHtml(awb || order.orderNo)}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    max-width: 80mm;
    background: #fff;
    color: #000;
    font-family: Arial, Helvetica, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body { padding: 1mm; }
  .label {
    width: 100%;
    margin: 0 auto;
    border: 2px solid #000;
    padding: 3mm 2.8mm;
    font-size: 11.5px;
    line-height: 1.38;
  }
  .center { text-align: center; }
  .logo {
    display: block;
    max-width: 56mm;
    max-height: 22mm;
    width: auto;
    height: auto;
    margin: 0 auto 2mm auto;
    object-fit: contain;
    background: transparent;
  }
  .divider { border-top: 1.5px solid #000; margin: 2.5mm 0; }
  .section-title {
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 1mm;
  }
  .recipient-name { font-size: 15px; font-weight: 700; margin-bottom: 0.8mm; }
  .bold { font-weight: 700; }
  .mode-bar {
    background: #000;
    color: #fff;
    text-align: center;
    padding: 2mm 2.5mm;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.05em;
    margin: 2mm 0;
    border-radius: 1.6mm;
  }
  .cod-collect {
    font-size: 12.5px;
    font-weight: 700;
    text-align: center;
    border: 1.5px solid #000;
    padding: 1.5mm;
    margin-bottom: 2mm;
    border-radius: 1.2mm;
  }
  .meta-row {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    gap: 2mm;
    margin: 0.7mm 0;
  }
  .barcode-img {
    display: block;
    width: 100%;
    max-width: 100%;
    height: auto;
    margin: 2mm auto 0.8mm auto;
  }
  .awb-text {
    font-family: "Courier New", Courier, monospace;
    font-size: 13px;
    font-weight: 700;
    text-align: center;
    letter-spacing: 0.06em;
  }
  .qr-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4mm;
    margin-top: 1.8mm;
  }
  .qr-img { width: 24mm; height: 24mm; display: block; }
  .courier-box { text-align: left; font-size: 11px; line-height: 1.4; }
  .footer { text-align: center; font-size: 10px; line-height: 1.4; }
  @media print {
    html, body { width: 100%; max-width: 80mm; margin: 0; padding: 1mm; }
    .label { width: 100%; }
  }
</style>
</head>
<body>
  <div class="label">
    ${
      assets.logo
        ? `<img src="${assets.logo.dataUrl}" alt="${escapeHtml(senderName)}" class="logo" />`
        : `<div class="center bold" style="font-size:13px;letter-spacing:0.12em;">${escapeHtml(senderName)}</div>`
    }

    <div class="divider"></div>

    <div>
      <div class="section-title">Ship To</div>
      <div class="recipient-name">${escapeHtml(order.customerName || "Customer")}</div>
      <div>${escapeHtml(line1)}</div>
      <div class="bold">${escapeHtml(cityStatePin)}</div>
      <div class="bold" style="margin-top:1mm;font-size:12px;">Mobile: ${escapeHtml(order.customerPhone || "")}</div>
    </div>

    <div class="divider"></div>

    <div class="mode-bar">${isCod ? "CASH ON DELIVERY" : "PREPAID"}</div>
    ${
      isCod
        ? `<div class="cod-collect">Collect: INR ${codAmount.toFixed(2)}</div>`
        : ""
    }

    <div class="meta-row"><span><strong>Order:</strong> ${escapeHtml(order.orderNo)}</span><span><strong>Wt:</strong> ${weightKg} kg</span></div>
    <div class="meta-row"><span><strong>Date:</strong> ${escapeHtml(formatDateIST(order.createdAt))}</span></div>

    ${
      assets.barcode
        ? `<img src="${assets.barcode.dataUrl}" alt="AWB Barcode" class="barcode-img" />`
        : ""
    }
    ${awb ? `<div class="awb-text">${escapeHtml(awb)}</div>` : ""}

    ${
      assets.qrDataUrl
        ? `<div class="qr-row">
            <img src="${assets.qrDataUrl}" alt="AWB QR" class="qr-img" />
            <div class="courier-box">
              <div class="section-title" style="margin-bottom:0.3mm;">Courier</div>
              <div class="bold" style="font-size:13px;">${escapeHtml(courierName)}</div>
              <div style="font-family:'Courier New',monospace;font-size:10px;font-weight:700;">${escapeHtml(awb)}</div>
            </div>
          </div>`
        : ""
    }

    <div class="divider"></div>

    <div style="font-size:10.5px;">
      <div class="section-title">Shipped By <span style="font-weight:400;font-style:italic;text-transform:none;">(If undelivered, return to)</span></div>
      <div class="bold">${escapeHtml(senderName)}</div>
      <div>${escapeHtml(senderAddr1)}</div>
      <div>${escapeHtml(senderCityState)} - ${escapeHtml(senderPin)}</div>
    </div>

    <div class="divider"></div>

    <div class="footer">
      <div class="bold">For Support Contact</div>
      <div>${escapeHtml(supportPhone)} | ${escapeHtml(supportEmail)}</div>
    </div>
  </div>
  <script>
    (function() {
      var done = function() { setTimeout(function() { window.print(); }, 180); };
      if (document.readyState === "complete") done();
      else window.onload = done;
    })();
  </script>
</body>
</html>`;
  };

  const render80mmPdf = async () => {
    const assets = await buildLabelAssets();
    const pageW = 80;
    const marginX = 1.2;
    const boxPad = 2.6;
    const innerW = pageW - marginX * 2 - boxPad * 2; // 72.4mm inside border (fills 80mm roll)
    const leftX = marginX + boxPad;

    const drawDocument = (doc: jsPDF, pageH: number): number => {
      let y = 2.5;

      // Logo header
      y += 2;
      if (assets.logo) {
        const logoH = 19;
        const logoW = Math.min(54, logoH * assets.logo.aspect);
        const drawH = logoW / Math.max(0.2, assets.logo.aspect);
        doc.addImage(
          assets.logo.dataUrl,
          "PNG",
          (pageW - logoW) / 2,
          y,
          logoW,
          drawH
        );
        y += drawH + 2.8;
      } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(15);
        doc.text(senderName, pageW / 2, y + 5, { align: "center" });
        y += 8;
      }

      const drawDivider = () => {
        doc.setDrawColor(0);
        doc.setLineWidth(0.45);
        doc.line(marginX, y, pageW - marginX, y);
        y += 3.4;
      };

      drawDivider();

      // Ship To
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.4);
      doc.text("SHIP TO", leftX, y);
      y += 4.4;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12.5);
      const nameLines = doc.splitTextToSize(
        String(order.customerName || "Customer"),
        innerW
      ) as string[];
      doc.text(nameLines, leftX, y);
      y += nameLines.length * 5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.2);
      const fullAddr = [addr.line1, addr.line2].filter(Boolean).join(", ");
      if (fullAddr) {
        const addrLines = doc.splitTextToSize(fullAddr, innerW) as string[];
        doc.text(addrLines, leftX, y);
        y += addrLines.length * 4.3;
      }

      const cityStatePin = [addr.city, addr.state]
        .filter(Boolean)
        .join(", ")
        .concat(addr.pincode ? ` - ${addr.pincode}` : "");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      const cityLines = doc.splitTextToSize(cityStatePin, innerW) as string[];
      doc.text(cityLines, leftX, y);
      y += cityLines.length * 4.4;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(`Mobile: ${order.customerPhone || ""}`, leftX, y + 0.6);
      y += 5.2;

      drawDivider();

      // COD / PREPAID banner
      doc.setFillColor(0, 0, 0);
      doc.roundedRect(leftX, y - 0.5, innerW, 8.2, 1.5, 1.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12.5);
      doc.text(isCod ? "CASH ON DELIVERY" : "PREPAID", pageW / 2, y + 5.1, {
        align: "center",
      });
      doc.setTextColor(0, 0, 0);
      y += 10.4;

      if (isCod) {
        doc.setDrawColor(0);
        doc.setLineWidth(0.4);
        doc.roundedRect(leftX, y - 0.5, innerW, 6.8, 1.2, 1.2, "S");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.8);
        doc.text(
          `Amount To Collect: INR ${codAmount.toFixed(2)}`,
          pageW / 2,
          y + 4.1,
          { align: "center" }
        );
        y += 9;
      }

      // Order Meta
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.2);
      doc.text(`Order: ${order.orderNo}`, leftX, y + 0.6);
      doc.text(`Wt: ${weightKg} kg`, pageW - marginX - boxPad, y + 0.6, {
        align: "right",
      });
      y += 4.5;
      doc.setFont("helvetica", "normal");
      doc.text(`Date: ${formatDateIST(order.createdAt)}`, leftX, y + 0.6);
      y += 4.4;

      // Full-width Barcode
      if (assets.barcode) {
        const bcW = innerW;
        const bcH = Math.min(
          18,
          bcW * (assets.barcode.height / Math.max(1, assets.barcode.width))
        );
        doc.addImage(assets.barcode.dataUrl, "PNG", leftX, y, bcW, bcH);
        y += bcH + 3.6;
      }

      if (awb) {
        doc.setFont("courier", "bold");
        doc.setFontSize(11.5);
        doc.text(awb, pageW / 2, y, { align: "center" });
        y += 4.5;
      }

      // QR + Courier row
      if (assets.qrDataUrl) {
        const qrSize = 24;
        const qrX = leftX + 3;
        doc.addImage(assets.qrDataUrl, "PNG", qrX, y, qrSize, qrSize);

        const infoX = qrX + qrSize + 4.5;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.text("COURIER PARTNER", infoX, y + 7.5);
        doc.setFontSize(12.5);
        doc.text(courierName, infoX, y + 12.8);
        doc.setFont("courier", "bold");
        doc.setFontSize(9.5);
        doc.text(awb, infoX, y + 17.2);
        y += qrSize + 3.6;
      }

      drawDivider();

      // Return Address
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.4);
      doc.text("SHIPPED BY (If undelivered, return to)", leftX, y);
      y += 4.2;
      doc.setFontSize(10.2);
      doc.text(senderName, leftX, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.4);
      const sAddrLines = doc.splitTextToSize(senderAddr1, innerW) as string[];
      doc.text(sAddrLines, leftX, y);
      y += sAddrLines.length * 4;
      doc.text(`${senderCityState} - ${senderPin}`, leftX, y);
      y += 4.6;

      drawDivider();

      // Footer
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("For Support Contact", pageW / 2, y, { align: "center" });
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.6);
      doc.text(`${supportPhone}  |  ${supportEmail}`, pageW / 2, y, {
        align: "center",
      });
      y += 4;

      // Outer border drawn cleanly on exact content height
      const boxBottom = pageH > 0 ? pageH - 1.2 : y;
      doc.setDrawColor(0);
      doc.setLineWidth(0.6);
      doc.rect(marginX, 1.2, pageW - marginX * 2, Math.max(20, boxBottom - 1.2));

      return y + 1.5;
    };

    // Pass 1: measure exact required height for tight 80mm thermal roll output
    const probe = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [pageW, 300],
    });
    const exactHeight = Math.max(105, Math.ceil(drawDocument(probe, 0)));

    // Pass 2: render final crisp exact-size 80mm PDF
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [pageW, exactHeight],
    });
    drawDocument(pdf, exactHeight);
    pdf.save(`label-${awb || order.orderNo}.pdf`);
  };

  const handlePrintBrandedLabel = async () => {
    setPrinting(true);
    try {
      const assets = await buildLabelAssets();
      const win = window.open("", "_blank", "width=380,height=680");
      if (!win) return;
      win.document.open();
      win.document.write(build80mmLabelHtml(assets));
      win.document.close();
    } finally {
      setPrinting(false);
    }
  };

  const handleDownloadPdfLabel = async () => {
    setGeneratingPdf(true);
    try {
      await render80mmPdf();
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E2D7] pb-3">
          <div>
            <h2 className="font-serif text-xl font-semibold">
              Shipping Label — {order.orderNo}
            </h2>
            <p className="text-[11px] text-neutral-500">
              {courierName} • AWB:{" "}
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
              Formatted specifically for <strong>80mm thermal printers</strong>{" "}
              with scannable Code128 barcode, QR code, and AMiN branding.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={printing}
                onClick={() => void handlePrintBrandedLabel()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166] hover:bg-[#B88933] hover:text-white disabled:opacity-60"
              >
                {printing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Printer className="h-3.5 w-3.5" />
                )}
                Print 80mm Label
              </button>
              <button
                type="button"
                disabled={generatingPdf}
                onClick={() => void handleDownloadPdfLabel()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C5A059] bg-[#FAF8F4] px-3 py-2.5 font-semibold text-[#8A6421] hover:bg-[#F4EFE6] disabled:opacity-60"
              >
                {generatingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download PDF
              </button>
            </div>
            {order.labelUrl && (
              <a
                href={order.labelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E8E2D7] bg-white px-3 py-2 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open Official Courier
                PDF
              </a>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <p className="text-neutral-600">
              Shipping label is not ready yet for this order. Open order
              dispatch to generate the AWB &amp; label.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShipModal(order);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0E0E10] px-3 py-2.5 font-semibold text-[#D6B166]"
            >
              <Truck className="h-3.5 w-3.5" /> Open Dispatch / Label
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
