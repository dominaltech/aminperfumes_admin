"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Crop, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

type AspectPreset = {
  id: string;
  label: string;
  ratio: number | null; // width / height, null for Free
};

const PRESETS: AspectPreset[] = [
  { id: "1:1", label: "1:1 Square", ratio: 1 },
  { id: "4:5", label: "4:5 Portrait", ratio: 4 / 5 },
  { id: "16:9", label: "16:9 Banner", ratio: 16 / 9 },
  { id: "free", label: "Free", ratio: null },
];

interface CropBox {
  x: number; // 0..1 normalized
  y: number;
  w: number;
  h: number;
}

export interface ImageCropperModalProps {
  file: File | null;
  title?: string;
  defaultAspect?: "1:1" | "4:5" | "16:9" | "free";
  maxOutputDim?: number;
  onCancel: () => void;
  onConfirm: (croppedWebpFile: File) => void;
}

export function ImageCropperModal({
  file,
  title = "Crop & Optimize Image",
  defaultAspect = "1:1",
  maxOutputDim = 1200,
  onCancel,
  onConfirm,
}: ImageCropperModalProps) {
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [aspectId, setAspectId] = useState<string>(defaultAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [crop, setCrop] = useState<CropBox>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [processing, setProcessing] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    mode: "move" | "resize-br";
    startX: number;
    startY: number;
    initCrop: CropBox;
  } | null>(null);

  useEffect(() => {
    setAspectId(defaultAspect);
    setZoom(1);
  }, [defaultAspect, file]);

  useEffect(() => {
    if (!file) {
      setImgUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === aspectId) ?? PRESETS[0],
    [aspectId]
  );

  const applyAspectCenter = useCallback(
    (natW: number, natH: number, targetRatio: number | null) => {
      if (!natW || !natH) return;
      if (!targetRatio) {
        setCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
        return;
      }
      const imgAspect = natW / natH;
      let wNorm = 0.86;
      let hNorm = (wNorm * imgAspect) / targetRatio;
      if (hNorm > 0.86) {
        hNorm = 0.86;
        wNorm = (hNorm * targetRatio) / imgAspect;
      }
      wNorm = Math.min(0.96, Math.max(0.15, wNorm));
      hNorm = Math.min(0.96, Math.max(0.15, hNorm));
      setCrop({
        x: (1 - wNorm) / 2,
        y: (1 - hNorm) / 2,
        w: wNorm,
        h: hNorm,
      });
    },
    []
  );

  const handleImgLoad = () => {
    if (!imgRef.current) return;
    const natW = imgRef.current.naturalWidth || 800;
    const natH = imgRef.current.naturalHeight || 800;
    setNaturalSize({ w: natW, h: natH });
    applyAspectCenter(natW, natH, activePreset.ratio);
  };

  const handleSelectAspect = (preset: AspectPreset) => {
    setAspectId(preset.id);
    applyAspectCenter(naturalSize.w, naturalSize.h, preset.ratio);
  };

  const clampCrop = useCallback(
    (next: CropBox): CropBox => {
      let { x, y, w, h } = next;
      w = Math.max(0.12, Math.min(1, w));
      h = Math.max(0.12, Math.min(1, h));
      if (activePreset.ratio && naturalSize.w && naturalSize.h) {
        const imgAspect = naturalSize.w / naturalSize.h;
        h = (w * imgAspect) / activePreset.ratio;
        if (h > 1) {
          h = 1;
          w = (h * activePreset.ratio) / imgAspect;
        }
      }
      x = Math.max(0, Math.min(1 - w, x));
      y = Math.max(0, Math.min(1 - h, y));
      return { x, y, w, h };
    },
    [activePreset.ratio, naturalSize.h, naturalSize.w]
  );

  const startDrag = (mode: "move" | "resize-br", clientX: number, clientY: number) => {
    dragStateRef.current = {
      mode,
      startX: clientX,
      startY: clientY,
      initCrop: { ...crop },
    };
  };

  useEffect(() => {
    const onPointerMove = (ev: PointerEvent) => {
      const drag = dragStateRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = (ev.clientX - drag.startX) / rect.width;
      const dy = (ev.clientY - drag.startY) / rect.height;

      if (drag.mode === "move") {
        setCrop(
          clampCrop({
            x: drag.initCrop.x + dx,
            y: drag.initCrop.y + dy,
            w: drag.initCrop.w,
            h: drag.initCrop.h,
          })
        );
      } else {
        setCrop(
          clampCrop({
            x: drag.initCrop.x,
            y: drag.initCrop.y,
            w: drag.initCrop.w + dx,
            h: drag.initCrop.h + dy,
          })
        );
      }
    };
    const onPointerUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [clampCrop]);

  const handleConfirmCrop = async () => {
    if (!file || !imgRef.current || !naturalSize.w || !naturalSize.h) return;
    setProcessing(true);
    try {
      // Account for zoom centered in the preview stage
      const viewFraction = 1 / zoom;
      const viewOffsetX = (1 - viewFraction) / 2;
      const viewOffsetY = (1 - viewFraction) / 2;

      const srcX = Math.max(0, (viewOffsetX + crop.x * viewFraction) * naturalSize.w);
      const srcY = Math.max(0, (viewOffsetY + crop.y * viewFraction) * naturalSize.h);
      const srcW = Math.min(
        naturalSize.w - srcX,
        Math.max(16, crop.w * viewFraction * naturalSize.w)
      );
      const srcH = Math.min(
        naturalSize.h - srcY,
        Math.max(16, crop.h * viewFraction * naturalSize.h)
      );

      const scale = Math.min(1, maxOutputDim / Math.max(srcW, srcH));
      const outW = Math.max(16, Math.round(srcW * scale));
      const outH = Math.max(16, Math.round(srcH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        onConfirm(file);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(imgRef.current, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/webp", 0.84)
      );
      if (!blob) {
        onConfirm(file);
        return;
      }
      const baseName = file.name.replace(/\.[^.]+$/, "") || "cropped";
      const outFile = new File([blob], `${baseName}.webp`, {
        type: "image/webp",
        lastModified: Date.now(),
      });
      onConfirm(outFile);
    } finally {
      setProcessing(false);
    }
  };

  if (!file || !imgUrl) return null;

  return (
    <div
      data-testid="image-cropper-modal"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E2D7] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-[#B88933]" />
            <h3 className="font-serif text-lg font-semibold text-[#141414]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-neutral-500 hover:bg-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Aspect Ratio Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectAspect(p)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    aspectId === p.id
                      ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                      : "border-[#E8E2D7] bg-white text-neutral-700 hover:border-[#B88933]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setCrop({ x: 0, y: 0, w: 1, h: 1 });
                setAspectId("free");
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#E8E2D7] px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:border-[#B88933]"
            >
              <Maximize2 className="h-3 w-3" /> Full Image
            </button>
          </div>

          {/* Crop Stage */}
          <div className="flex justify-center rounded-lg border border-[#E8E2D7] bg-[#141414] p-2">
            <div
              ref={stageRef}
              className="relative inline-block max-h-[48vh] select-none overflow-hidden touch-none"
            >
              <img
                ref={imgRef}
                src={imgUrl}
                alt="Crop preview"
                onLoad={handleImgLoad}
                draggable={false}
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: "center center",
                }}
                className="block max-h-[46vh] max-w-full object-contain transition-transform duration-75"
              />

              {/* Interactive Crop Frame */}
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  startDrag("move", e.clientX, e.clientY);
                }}
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.52)",
                }}
                className="absolute cursor-move border-2 border-[#D4AF37]"
              >
                {/* Thirds Grid */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/20" />
                  ))}
                </div>

                {/* Bottom-Right Resize Handle */}
                <button
                  type="button"
                  aria-label="Resize crop box"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startDrag("resize-br", e.clientX, e.clientY);
                  }}
                  className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-[#D4AF37] shadow"
                />
              </div>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-3 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2 text-xs">
            <ZoomOut className="h-4 w-4 text-neutral-500" />
            <input
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-[#B88933]"
            />
            <ZoomIn className="h-4 w-4 text-neutral-500" />
            <span className="w-12 text-right font-mono text-[11px] font-semibold">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                applyAspectCenter(naturalSize.w, naturalSize.h, activePreset.ratio);
              }}
              className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] bg-white px-2 py-1 text-[10px] font-semibold"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8E2D7] px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#E8E2D7] px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => void handleConfirmCrop()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {processing ? "Optimizing..." : "Crop & Upload"}
          </button>
        </div>
      </div>
    </div>
  );
}

