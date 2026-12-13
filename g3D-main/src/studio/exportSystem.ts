import { RakanAudioEngine } from "./audioSystem";
import { RakanSceneEngine } from "./renderingEngine";
import { AspectRatioPreset, ResolutionPreset, StudioProject } from "./types";

export interface BrowserCodecOption {
  id: string;
  mimeType: string;
  extension: "webm" | "mp4";
  labelAr: string;
  supported: boolean;
}

export function detectSupportedVideoFormats(): BrowserCodecOption[] {
  const candidates: Omit<BrowserCodecOption, "supported">[] = [
    {
      id: "webm_vp9",
      mimeType: "video/webm;codecs=vp9,opus",
      extension: "webm",
      labelAr: "WebM (VP9 + Opus) — جودة عالية موصى بها",
    },
    {
      id: "webm_vp8",
      mimeType: "video/webm;codecs=vp8,opus",
      extension: "webm",
      labelAr: "WebM (VP8) — توافق واسع للمتصفحات",
    },
    {
      id: "webm_default",
      mimeType: "video/webm",
      extension: "webm",
      labelAr: "WebM قياسي",
    },
    {
      id: "mp4_avc1",
      mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
      extension: "mp4",
      labelAr: "MP4 (H.264 / AAC)",
    },
    {
      id: "mp4_plain",
      mimeType: "video/mp4",
      extension: "mp4",
      labelAr: "MP4 مباشر",
    },
  ];

  const hasRecorder =
    typeof window !== "undefined" && typeof MediaRecorder !== "undefined";

  return candidates.map((c) => ({
    ...c,
    supported: hasRecorder ? MediaRecorder.isTypeSupported(c.mimeType) : false,
  }));
}

export function is4KSupportedByDevice(): boolean {
  if (typeof window === "undefined") return false;
  const cores = navigator.hardwareConcurrency || 2;
  return cores >= 4;
}

export function computeExportDimensions(
  resolution: ResolutionPreset,
  aspectRatio: AspectRatioPreset
): { width: number; height: number } {
  const shortSideMap: Record<ResolutionPreset, number> = {
    "720p": 720,
    "1080p": 1080,
    "1440p": 1440,
    "4k": 2160,
  };
  const short = shortSideMap[resolution] || 1080;

  if (aspectRatio === "16:9") {
    return { width: Math.round((short * 16) / 9), height: short };
  }
  if (aspectRatio === "9:16") {
    return { width: short, height: Math.round((short * 16) / 9) };
  }
  return { width: short, height: short };
}

export interface VideoExportOptions {
  project: StudioProject;
  resolution: ResolutionPreset;
  aspectRatio: AspectRatioPreset;
  fps: 24 | 30 | 60;
  mimeType: string;
  extension: "webm" | "mp4";
  startTime: number;
  endTime: number;
  includeAudio: boolean;
  audioEngine: RakanAudioEngine;
  onProgress: (info: {
    percent: number;
    elapsedSec: number;
    remainingSec: number;
  }) => void;
  abortSignal?: { aborted: boolean };
}

export async function renderProjectToVideoBlob(
  opts: VideoExportOptions
): Promise<{ blob: Blob; url: string; filename: string; durationSec: number }> {
  const { width, height } = computeExportDimensions(
    opts.resolution,
    opts.aspectRatio
  );
  const totalDuration = Math.max(0.5, opts.endTime - opts.startTime);

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = width;
  exportCanvas.height = height;

  const offscreenEngine = new RakanSceneEngine(exportCanvas);
  offscreenEngine.setViewportConfig({
    quality: opts.resolution === "720p" ? "balanced" : "final",
    viewMode: "shot",
    showAxesAndGrid: false,
    showHudGuides: false,
  });
  offscreenEngine.resize(width, height);

  const canvasStream = exportCanvas.captureStream(opts.fps);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (opts.includeAudio) {
    const audioStream = opts.audioEngine.getExportAudioStream();
    if (audioStream) {
      audioStream.getAudioTracks().forEach((t) => combinedTracks.push(t));
    }
  }

  const combinedStream = new MediaStream(combinedTracks);
  const bitrateMap: Record<ResolutionPreset, number> = {
    "720p": 4_500_000,
    "1080p": 8_000_000,
    "1440p": 14_000_000,
    "4k": 24_000_000,
  };

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: opts.mimeType,
    videoBitsPerSecond: bitrateMap[opts.resolution] || 8_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  return new Promise((resolve, reject) => {
    recorder.onerror = () => {
      opts.audioEngine.stopAll();
      offscreenEngine.dispose();
      reject(new Error("حدث خطأ أثناء ترميز الفيديو في المتصفح."));
    };

    recorder.onstop = () => {
      opts.audioEngine.stopAll();
      offscreenEngine.dispose();
      canvasStream.getTracks().forEach((t) => t.stop());

      if (opts.abortSignal?.aborted) {
        reject(new Error("تم إلغاء التصدير من قبل المستخدم."));
        return;
      }

      const blob = new Blob(chunks, { type: opts.mimeType });
      const url = URL.createObjectURL(blob);
      const safeName = opts.project.name
        .replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, "_")
        .slice(0, 40);
      resolve({
        blob,
        url,
        filename: `${safeName || "rakan_render"}_${opts.resolution}.${opts.extension}`,
        durationSec: totalDuration,
      });
    };

    recorder.start(200);
    const wallStart = performance.now();

    const step = () => {
      if (opts.abortSignal?.aborted) {
        recorder.stop();
        return;
      }

      const elapsedSec = (performance.now() - wallStart) / 1000;
      const simTime = Math.min(opts.endTime, opts.startTime + elapsedSec);

      offscreenEngine.renderFrame(opts.project, simTime, null, true);
      if (opts.includeAudio) {
        opts.audioEngine.syncPlayback(opts.project, simTime, true);
      }

      const pct = Math.min(100, Math.round((elapsedSec / totalDuration) * 100));
      const rem = Math.max(0, totalDuration - elapsedSec);
      opts.onProgress({
        percent: pct,
        elapsedSec: Math.round(elapsedSec * 10) / 10,
        remainingSec: Math.round(rem * 10) / 10,
      });

      if (elapsedSec >= totalDuration) {
        recorder.stop();
      } else {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  });
}
