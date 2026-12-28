"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Crop,
  Film,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

type AspectPreset = {
  id: "original" | "16:9" | "4:5" | "1:1" | "9:16" | "free";
  label: string;
  ratio: number | null; // width / height
};

const ASPECT_PRESETS: AspectPreset[] = [
  { id: "original", label: "Original (Full)", ratio: null },
  { id: "16:9", label: "16:9 Widescreen", ratio: 16 / 9 },
  { id: "4:5", label: "4:5 Portrait", ratio: 4 / 5 },
  { id: "1:1", label: "1:1 Square", ratio: 1 },
  { id: "9:16", label: "9:16 Vertical", ratio: 9 / 16 },
  { id: "free", label: "Free Crop", ratio: null },
];

export interface VideoCropRegion {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VideoCropConfirmPayload {
  file: File;
  crop: VideoCropRegion;
  formatLabel: string;
  videoBitsPerSecond: number;
  maxWidth: number;
  maxHeight: number;
}

export function VideoCropperModal({
  file,
  onCancel,
  onConfirm,
}: {
  file: File | null;
  onCancel: () => void;
  onConfirm: (payload: VideoCropConfirmPayload) => void;
}) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [aspectId, setAspectId] = useState<AspectPreset["id"]>("original");
  const [qualityPreset, setQualityPreset] = useState<"compact" | "hd">("hd");
  const [isPlaying, setIsPlaying] = useState(true);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [crop, setCrop] = useState<VideoCropRegion>({
    x: 0,
    y: 0,
    w: 1,
    h: 1,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dragStateRef = useRef<{
    mode: "move" | "resize-br";
    startX: number;
    startY: number;
    initCrop: VideoCropRegion;
  } | null>(null);

  useEffect(() => {
    setAspectId("original");
    setCrop({ x: 0, y: 0, w: 1, h: 1 });
    setIsPlaying(true);
  }, [file]);

  useEffect(() => {
    if (!file) {
      setVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const activePreset = useMemo(
    () => ASPECT_PRESETS.find((p) => p.id === aspectId) ?? ASPECT_PRESETS[0],
    [aspectId]
  );

  const applyAspectCenter = useCallback(
    (natW: number, natH: number, preset: AspectPreset) => {
      if (preset.id === "original" || !natW || !natH) {
        setCrop({ x: 0, y: 0, w: 1, h: 1 });
        return;
      }
      if (!preset.ratio) {
        setCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
        return;
      }
      const vidAspect = natW / natH;
      let wNorm = 0.88;
      let hNorm = (wNorm * vidAspect) / preset.ratio;
      if (hNorm > 0.92) {
        hNorm = 0.92;
        wNorm = (hNorm * preset.ratio) / vidAspect;
      }
      wNorm = Math.min(1, Math.max(0.15, wNorm));
      hNorm = Math.min(1, Math.max(0.15, hNorm));
      setCrop({
        x: (1 - wNorm) / 2,
        y: (1 - hNorm) / 2,
        w: wNorm,
        h: hNorm,
      });
    },
    []
  );

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    const natW = v.videoWidth || 1280;
    const natH = v.videoHeight || 720;
    setNaturalSize({ w: natW, h: natH });
    applyAspectCenter(natW, natH, activePreset);
  };

  const clampCrop = useCallback(
    (next: VideoCropRegion): VideoCropRegion => {
      let { x, y, w, h } = next;
      w = Math.max(0.15, Math.min(1, w));
      h = Math.max(0.15, Math.min(1, h));
      if (activePreset.ratio && naturalSize.w && naturalSize.h) {
        const vidAspect = naturalSize.w / naturalSize.h;
        h = (w * vidAspect) / activePreset.ratio;
        if (h > 1) {
          h = 1;
          w = (h * activePreset.ratio) / vidAspect;
        }
      }
      x = Math.max(0, Math.min(1 - w, x));
      y = Math.max(0, Math.min(1 - h, y));
      return { x, y, w, h };
    },
    [activePreset.ratio, naturalSize.h, naturalSize.w]
  );

  const startDrag = (
    mode: "move" | "resize-br",
    clientX: number,
    clientY: number
  ) => {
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
        if (aspectId === "original") {
          setAspectId("free");
        }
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
  }, [aspectId, clampCrop]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().catch(() => {});
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleConfirm = () => {
    if (!file) return;
    onConfirm({
      file,
      crop,
      formatLabel: activePreset.label,
      videoBitsPerSecond: qualityPreset === "hd" ? 2_200_000 : 1_450_000,
      maxWidth: qualityPreset === "hd" ? 1920 : 1280,
      maxHeight: qualityPreset === "hd" ? 1920 : 1280,
    });
  };

  if (!file || !videoUrl) return null;

  return (
    <div
      data-testid="video-cropper-modal"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E8E2D7] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-[#B88933]" />
            <h3 className="font-serif text-lg font-semibold text-[#141414]">
              Crop &amp; Set Video Format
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

        <div className="space-y-4 overflow-y-auto p-4 sm:p-5 text-xs">
          {/* Aspect / Format Presets */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Select Video Format / Aspect Ratio
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAspectId(preset.id);
                    applyAspectCenter(naturalSize.w, naturalSize.h, preset);
                  }}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    aspectId === preset.id
                      ? "border-[#0E0E10] bg-[#0E0E10] text-[#D6B166]"
                      : "border-[#E8E2D7] bg-white text-neutral-700 hover:border-[#B88933]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Video Crop Stage */}
          <div className="flex justify-center rounded-lg border border-[#E8E2D7] bg-[#141414] p-2">
            <div
              ref={stageRef}
              className="relative inline-block max-h-[46vh] select-none overflow-hidden touch-none"
            >
              <video
                ref={videoRef}
                src={videoUrl}
                autoPlay
                muted={previewMuted}
                loop
                playsInline
                onLoadedMetadata={handleLoadedMetadata}
                className="block max-h-[44vh] max-w-full object-contain"
              />

              {/* Draggable & Resizable Video Crop Box */}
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
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.54)",
                }}
                className="absolute cursor-move border-2 border-[#D4AF37]"
              >
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/20" />
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="Resize video crop frame"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startDrag("resize-br", e.clientX, e.clientY);
                  }}
                  className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-[#D4AF37] shadow"
                />
              </div>
            </div>
          </div>

          {/* Playback & Quality Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] bg-white px-2.5 py-1 text-[11px] font-semibold"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3 w-3" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" /> Play
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPreviewMuted((m) => !m)}
                className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] bg-white px-2.5 py-1 text-[11px] font-semibold"
              >
                {previewMuted ? (
                  <>
                    <VolumeX className="h-3 w-3" /> Muted
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3 w-3" /> Sound On
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAspectId("original");
                  setCrop({ x: 0, y: 0, w: 1, h: 1 });
                }}
                className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] bg-white px-2.5 py-1 text-[11px] font-semibold"
              >
                <Maximize2 className="h-3 w-3" /> Full Uncropped
              </button>
              <button
                type="button"
                onClick={() =>
                  applyAspectCenter(naturalSize.w, naturalSize.h, activePreset)
                }
                className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] bg-white px-2.5 py-1 text-[11px] font-semibold"
              >
                <RotateCcw className="h-3 w-3" /> Center
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Film className="h-3.5 w-3.5 text-[#B88933]" />
              <select
                value={qualityPreset}
                onChange={(e) =>
                  setQualityPreset(e.target.value as "compact" | "hd")
                }
                className="rounded border border-[#E8E2D7] bg-white px-2 py-1 text-[11px] font-semibold"
              >
                <option value="hd">Full HD (1080p • Recommended)</option>
                <option value="compact">Balanced HD (720p/1080p)</option>
              </select>
            </div>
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
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E0E10] px-5 py-2 text-xs font-semibold uppercase tracking-wider text-[#D6B166]"
          >
            <Check className="h-4 w-4" />
            Crop &amp; Upload
          </button>
        </div>
      </div>
    </div>
  );
}

