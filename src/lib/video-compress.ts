"use client";

export interface VideoCompressionResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  wasCompressed: boolean;
}

/**
 * Encodes & crops a video file in-browser via HTML5 <video> + <canvas> +
 * Web Audio capture + MediaRecorder into WebM with original sound intact.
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
  const maxWidth = opts.maxWidth ?? 1920;
  const maxHeight = opts.maxHeight ?? 1920;
  const videoBitsPerSecond = opts.videoBitsPerSecond ?? 2_200_000;
  const maxDurationSec = opts.maxDurationSec ?? 60;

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
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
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
  video.muted = false;
  video.volume = 1;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;

  let audioCtx: AudioContext | null = null;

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
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const canvasStream = canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Preserve original video audio silently without playing out of Admin speakers
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
        if (audioCtx.state === "suspended") {
          await audioCtx.resume().catch(() => {});
        }
        const source = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        for (const aTrack of dest.stream.getAudioTracks()) {
          tracks.push(aTrack);
        }
      }
    } catch {
      // Fallback: also try native captureStream audio tracks if present
      try {
        const capVideo = video as HTMLVideoElement & {
          captureStream?: () => MediaStream;
        };
        const vidStream = capVideo.captureStream?.();
        if (vidStream) {
          for (const aTrack of vidStream.getAudioTracks()) {
            tracks.push(aTrack);
          }
        }
      } catch {
        // Proceed cleanly without audio if video has no audio channel
      }
    }

    const combinedStream = new MediaStream(tracks);
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: chosenMime,
      videoBitsPerSecond,
      ...(tracks.some((t) => t.kind === "audio")
        ? { audioBitsPerSecond: 128_000 }
        : {}),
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
        88,
        Math.max(
          5,
          Math.round((video.currentTime / Math.max(0.5, totalSec)) * 88)
        )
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
    opts.onProgress?.(92);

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
    if (audioCtx) {
      try {
        await audioCtx.close();
      } catch {
        // ignore
      }
    }
    URL.revokeObjectURL(objectUrl);
  }
}

