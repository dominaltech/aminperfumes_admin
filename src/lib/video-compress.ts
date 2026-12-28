"use client";

export interface VideoCompressionResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  wasCompressed: boolean;
}

/**
 * Compresses an arbitrary video file in-browser via HTML5 <video> + <canvas> +
 * MediaRecorder down ~90-99% (muted 720p max WebM at ~450 kbps) before upload.
 * Falls back cleanly if browser MediaRecorder / canvas captureStream is unavailable.
 */
export async function compressVideoInBrowser(
  inputFile: File,
  opts: {
    maxWidth?: number;
    maxHeight?: number;
    videoBitsPerSecond?: number;
    maxDurationSec?: number;
    crop?: { x: number; y: number; w: number; h: number };
    onProgress?: (pct: number) => void;
  } = {}
): Promise<VideoCompressionResult> {
  const originalBytes = inputFile.size;
  const maxWidth = opts.maxWidth ?? 720;
  const maxHeight = opts.maxHeight ?? 720;
  const videoBitsPerSecond = opts.videoBitsPerSecond ?? 420_000;
  const maxDurationSec = opts.maxDurationSec ?? 25;

  if (
    typeof window === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined"
  ) {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      wasCompressed: false,
    };
  }

  const mimeCandidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  if (!chosenMime) {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      wasCompressed: false,
    };
  }

  const objectUrl = URL.createObjectURL(inputFile);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onErr = () => reject(new Error("Could not decode video file"));
      video.addEventListener("loadeddata", onLoaded, { once: true });
      video.addEventListener("error", onErr, { once: true });
    });

    const natW = video.videoWidth || maxWidth;
    const natH = video.videoHeight || maxHeight;
    const hasCustomCrop = Boolean(
      opts.crop &&
        (opts.crop.x > 0.005 ||
          opts.crop.y > 0.005 ||
          opts.crop.w < 0.995 ||
          opts.crop.h < 0.995)
    );
    const srcX = Math.max(0, (opts.crop?.x ?? 0) * natW);
    const srcY = Math.max(0, (opts.crop?.y ?? 0) * natH);
    const srcW = Math.min(
      natW - srcX,
      Math.max(16, (opts.crop?.w ?? 1) * natW)
    );
    const srcH = Math.min(
      natH - srcY,
      Math.max(16, (opts.crop?.h ?? 1) * natH)
    );
    const scale = Math.min(1, maxWidth / srcW, maxHeight / srcH);
    const targetW = Math.max(2, Math.round((srcW * scale) / 2) * 2);
    const targetH = Math.max(2, Math.round((srcH * scale) / 2) * 2);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function") {
      return {
        file: inputFile,
        originalBytes,
        compressedBytes: originalBytes,
        savedPercent: 0,
        wasCompressed: false,
      };
    }

    const stream = canvas.captureStream(24);
    const recorder = new MediaRecorder(stream, {
      mimeType: chosenMime,
      videoBitsPerSecond,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const totalSec = Math.min(
      Math.max(1, Number.isFinite(video.duration) ? video.duration : 10),
      maxDurationSec
    );

    const stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: "video/webm" }));
      };
    });

    video.currentTime = 0;
    recorder.start(250);
    await video.play();

    let rafId = 0;
    let finished = false;
    const stopAll = () => {
      if (finished) return;
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      try {
        video.pause();
      } catch {
        // ignore
      }
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    };

    const drawLoop = () => {
      if (finished) return;
      ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);
      const pct = Math.min(
        99,
        Math.round((video.currentTime / Math.max(0.5, totalSec)) * 100)
      );
      opts.onProgress?.(pct);
      if (video.ended || video.currentTime >= totalSec) {
        stopAll();
        return;
      }
      rafId = requestAnimationFrame(drawLoop);
    };
    video.addEventListener("ended", stopAll, { once: true });
    rafId = requestAnimationFrame(drawLoop);

    const safetyTimeout = window.setTimeout(
      stopAll,
      (totalSec + 3) * 1000
    );
    const compressedBlob = await stopped;
    window.clearTimeout(safetyTimeout);
    opts.onProgress?.(100);

    if (
      compressedBlob.size === 0 ||
      (!hasCustomCrop &&
        inputFile.type === "video/webm" &&
        compressedBlob.size >= originalBytes)
    ) {
      return {
        file: inputFile,
        originalBytes,
        compressedBytes: originalBytes,
        savedPercent: 0,
        wasCompressed: false,
      };
    }

    const baseName = inputFile.name.replace(/\.[^.]+$/, "") || "promo-video";
    const compressedFile = new File([compressedBlob], `${baseName}.webm`, {
      type: "video/webm",
      lastModified: Date.now(),
    });
    const savedPercent = Math.max(
      0,
      Math.round(((originalBytes - compressedFile.size) / originalBytes) * 100)
    );
    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
      savedPercent,
      wasCompressed: true,
    };
  } catch {
    return {
      file: inputFile,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      wasCompressed: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

