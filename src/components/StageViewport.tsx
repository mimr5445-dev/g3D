"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Axis3d,
  Camera,
  Eye,
  Hand,
  Layers,
  Move,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Square,
  Video,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  RakanSceneEngine,
  ShadingMode,
  ViewportViewMode,
} from "@/studio/renderingEngine";
import { resolveActiveShotAtTime } from "@/studio/timelineEngine";
import {
  PreviewQuality,
  SceneEntity,
  StudioProject,
  Vec3,
} from "@/studio/types";

interface StageViewportProps {
  project: StudioProject;
  currentTime: number;
  isPlaying: boolean;
  selectedEntityId: string | null;
  previewQuality: PreviewQuality;
  showAxesAndGrid: boolean;
  showHudGuides: boolean;
  onChangePreviewQuality: (q: PreviewQuality) => void;
  onToggleAxesAndGrid: () => void;
  onToggleHudGuides: () => void;
  onSelectEntity: (id: string | null) => void;
  onMoveSelectedEntity: (id: string, newPos: Vec3) => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onSeek: (time: number) => void;
  onSelectShot: (shotId: string, shotStartTime: number) => void;
  onAddShot: () => void;
  onToggleLoop: () => void;
  onOpenCompositingStudio: () => void;
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;
}

export function StageViewport({
  project,
  currentTime,
  isPlaying,
  selectedEntityId,
  previewQuality,
  showAxesAndGrid,
  showHudGuides,
  onChangePreviewQuality,
  onToggleAxesAndGrid,
  onToggleHudGuides,
  onSelectEntity,
  onMoveSelectedEntity,
  onTogglePlay,
  onStop,
  onSeek,
  onSelectShot,
  onAddShot,
  onToggleLoop,
  onOpenCompositingStudio,
}: StageViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RakanSceneEngine | null>(null);

  const [viewMode, setViewMode] = useState<ViewportViewMode>("shot");
  const [shadingMode, setShadingMode] = useState<ShadingMode>("lit");
  const [toolMode, setToolMode] = useState<"camera" | "translate">("camera");
  const [webglMessage, setWebglMessage] = useState<string | null>(null);

  // Pointer interaction state
  const pointerState = useRef<{
    active: boolean;
    button: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    draggingEntity: boolean;
  }>({
    active: false,
    button: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    draggingEntity: false,
  });

  const activeShotInfo = resolveActiveShotAtTime(project, currentTime);
  const selectedEntity: SceneEntity | undefined = project.entities.find(
    (e) => e.id === selectedEntityId
  );

  // Initialize Three.js Scene Engine once
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new RakanSceneEngine(canvasRef.current);
    engine.onWebGLError = (msg) => setWebglMessage(msg);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync Viewport Settings
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.setViewportConfig({
      quality: previewQuality,
      viewMode,
      shadingMode,
      showAxesAndGrid,
      showHudGuides,
    });
  }, [previewQuality, viewMode, shadingMode, showAxesAndGrid, showHudGuides]);

  // Resize observer respecting chosen aspect ratio inside stage container
  const updateStageSize = useCallback(() => {
    const el = containerRef.current;
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!el || !engine || !canvas) return;

    const availW = Math.max(120, el.clientWidth - 16);
    const availH = Math.max(120, el.clientHeight - 16);
    const targetAspect =
      project.aspectRatio === "9:16"
        ? 9 / 16
        : project.aspectRatio === "1:1"
          ? 1
          : 16 / 9;

    let drawW = availW;
    let drawH = drawW / targetAspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * targetAspect;
    }

    canvas.style.width = `${Math.floor(drawW)}px`;
    canvas.style.height = `${Math.floor(drawH)}px`;
    engine.resize(drawW, drawH);
  }, [project.aspectRatio]);

  useEffect(() => {
    updateStageSize();
    const obs = new ResizeObserver(() => updateStageSize());
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [updateStageSize]);

  // Render whenever project, currentTime, selection, or viewport modes change
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.renderFrame(project, currentTime, selectedEntityId, false);
  }, [
    project,
    currentTime,
    selectedEntityId,
    viewMode,
    shadingMode,
    previewQuality,
    showAxesAndGrid,
    showHudGuides,
  ]);

  const toNdc = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      y: -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const isTranslateDrag =
      toolMode === "translate" &&
      Boolean(selectedEntityId) &&
      !selectedEntity?.locked;

    pointerState.current = {
      active: true,
      button: e.button,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      draggingEntity: isTranslateDrag,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = pointerState.current;
    if (!st.active || !engineRef.current) return;

    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    if (Math.hypot(e.clientX - st.startX, e.clientY - st.startY) > 4) {
      st.moved = true;
    }
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    if (st.draggingEntity && selectedEntityId && selectedEntity) {
      const ndc = toNdc(e.clientX, e.clientY);
      const projected = engineRef.current.projectDragOnGround(
        ndc.x,
        ndc.y,
        selectedEntity.position.y
      );
      if (projected) {
        onMoveSelectedEntity(selectedEntityId, projected);
      }
      return;
    }

    // Orbit / Pan in Free Director Camera (auto-switches to free view if user drags to inspect)
    if (st.moved) {
      if (viewMode !== "free") {
        setViewMode("free");
      }
      if (st.button === 2 || e.shiftKey) {
        engineRef.current.panFreeCamera(dx, dy);
      } else {
        engineRef.current.orbitFreeCamera(dx, dy);
      }
      engineRef.current.renderFrame(project, currentTime, selectedEntityId, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = pointerState.current;
    if (!st.active) return;
    st.active = false;

    if (!st.moved && engineRef.current) {
      const ndc = toNdc(e.clientX, e.clientY);
      const picked = engineRef.current.pickEntityAtNormalizedPoint(ndc.x, ndc.y);
      onSelectEntity(picked);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!engineRef.current) return;
    if (viewMode !== "free") setViewMode("free");
    engineRef.current.zoomFreeCamera(e.deltaY);
    engineRef.current.renderFrame(project, currentTime, selectedEntityId, false);
  };

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[#0a0d14] select-none">
      {/* Top Viewport Strip: Shot Selector + View & Gizmo Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#20293a] bg-[#10151f] px-2.5 py-1.5 text-[11px]">
        {/* Shots Switcher Strip (Per-Shot Isolation Visual Indicator) */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full">
          <span className="text-[10px] text-slate-400 shrink-0 ml-1">اللقطات:</span>
          {project.shots.map((sh, idx) => {
            const isActive = sh.id === activeShotInfo.shot.id;
            return (
              <button
                key={sh.id}
                onClick={() => onSelectShot(sh.id, sh.startTime)}
                className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] shrink-0 transition border ${
                  isActive
                    ? "bg-amber-500/20 border-amber-500 text-amber-300 font-semibold"
                    : "bg-[#161e2c] border-[#263145] text-slate-300 hover:border-slate-500"
                }`}
              >
                <Video className="h-3 w-3" />
                <span>
                  #{idx + 1} {sh.name}
                </span>
                <span className="font-mono text-[9px] opacity-75">
                  ({sh.duration}s)
                </span>
              </button>
            );
          })}
          <button
            onClick={onAddShot}
            className="flex items-center gap-0.5 rounded border border-dashed border-amber-500/50 px-2 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/10 shrink-0"
          >
            <Plus className="h-3 w-3" />
            <span>لقطة</span>
          </button>
        </div>

        {/* Viewport Camera, Gizmo & Quality Controls */}
        <div className="flex flex-wrap items-center gap-1">
          {/* Shot Camera vs Free Orbit */}
          <div className="flex rounded border border-[#263145] bg-[#0c1018] p-0.5">
            <button
              onClick={() => setViewMode("shot")}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] ${
                viewMode === "shot"
                  ? "bg-amber-500 text-slate-950 font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Camera className="h-3 w-3" />
              <span>كاميرا اللقطة</span>
            </button>
            <button
              onClick={() => setViewMode("free")}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] ${
                viewMode === "free"
                  ? "bg-sky-500 text-slate-950 font-bold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Hand className="h-3 w-3" />
              <span>تحريك حر 3D</span>
            </button>
          </div>

          {/* Pointer Tool: Camera Orbit vs Object Translate Gizmo */}
          <button
            onClick={() =>
              setToolMode((m) => (m === "camera" ? "translate" : "camera"))
            }
            className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
              toolMode === "translate"
                ? "border-emerald-500 bg-emerald-500/15 text-emerald-300 font-semibold"
                : "border-[#263145] bg-[#151c28] text-slate-300"
            }`}
            title="تبديل بين تحريك الكاميرا وسحب العنصر المحدد"
          >
            <Move className="h-3 w-3" />
            <span>{toolMode === "translate" ? "سحب العنصر نشط" : "أداة التحريك"}</span>
          </button>

          {/* Axes & Grid */}
          <button
            onClick={onToggleAxesAndGrid}
            className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
              showAxesAndGrid
                ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                : "border-[#263145] bg-[#151c28] text-slate-400"
            }`}
          >
            <Axis3d className="h-3 w-3" />
            <span>المحاور</span>
          </button>

          {/* Safe Frame HUD */}
          <button
            onClick={onToggleHudGuides}
            className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
              showHudGuides
                ? "border-sky-500/50 bg-sky-500/10 text-sky-300"
                : "border-[#263145] bg-[#151c28] text-slate-400"
            }`}
          >
            <Eye className="h-3 w-3" />
            <span>إطار الأمان</span>
          </button>

          {/* Shading Mode */}
          <select
            value={shadingMode}
            onChange={(e) => setShadingMode(e.target.value as ShadingMode)}
            className="rounded border border-[#263145] bg-[#151c28] px-1.5 py-0.5 text-[10px] text-slate-200 outline-none"
          >
            <option value="lit">إضاءة واقعية (Lit)</option>
            <option value="wireframe">شبكي (Wireframe)</option>
            <option value="unlit">مسطح (Unlit)</option>
          </select>

          {/* Quality Mode */}
          <select
            value={previewQuality}
            onChange={(e) => onChangePreviewQuality(e.target.value as PreviewQuality)}
            className="rounded border border-[#263145] bg-[#151c28] px-1.5 py-0.5 text-[10px] text-amber-300 outline-none"
          >
            <option value="preview">معاينة خفيفة (للهاتف)</option>
            <option value="balanced">جودة متوازنة</option>
            <option value="final">Final Render عالي</option>
          </select>

          <button
            onClick={onOpenCompositingStudio}
            className="flex items-center gap-1 rounded border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-300 hover:bg-purple-500/25"
          >
            <Layers className="h-3 w-3" />
            <span>الطبقات واللون</span>
          </button>
        </div>
      </div>

      {/* Center 3D Canvas Stage */}
      <div
        ref={containerRef}
        onContextMenu={(e) => e.preventDefault()}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#070a10]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          className="rounded shadow-[0_12px_45px_rgba(0,0,0,0.85)] border border-[#1e2636] touch-none cursor-crosshair"
        />

        {/* Live Telemetry Badge (Top-Right of Stage) */}
        <div className="pointer-events-none absolute top-2.5 right-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-[#0b101b]/85 border border-[#253147] px-2 py-0.5 font-mono text-[10px] text-amber-300">
            {activeShotInfo.shot.name} • {activeShotInfo.shot.camera.focalLength}mm f/
            {activeShotInfo.shot.camera.aperture}
          </span>
          <span className="rounded bg-[#0b101b]/85 border border-[#253147] px-2 py-0.5 font-mono text-[10px] text-sky-300">
            LUT: {activeShotInfo.shot.colorGrading.lut.toUpperCase()}
          </span>
          {selectedEntity && (
            <span className="rounded bg-emerald-950/85 border border-emerald-500/40 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              المحدد: {selectedEntity.name} [X:{selectedEntity.position.x.toFixed(1)}{" "}
              Y:{selectedEntity.position.y.toFixed(1)} Z:
              {selectedEntity.position.z.toFixed(1)}]
            </span>
          )}
        </div>

        {/* Mobile / Touch Quick Camera Controls Overlay (Bottom-Left of Stage) */}
        <div className="absolute bottom-2.5 left-3 flex items-center gap-1">
          <button
            onClick={() => {
              setViewMode("free");
              engineRef.current?.zoomFreeCamera(-120);
              engineRef.current?.renderFrame(project, currentTime, selectedEntityId, false);
            }}
            title="تكبير الكاميرا"
            className="rounded border border-[#28354d] bg-[#111724]/85 p-1.5 text-slate-300 hover:text-amber-300"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => {
              setViewMode("free");
              engineRef.current?.zoomFreeCamera(120);
              engineRef.current?.renderFrame(project, currentTime, selectedEntityId, false);
            }}
            title="تصغير الكاميرا"
            className="rounded border border-[#28354d] bg-[#111724]/85 p-1.5 text-slate-300 hover:text-amber-300"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          {selectedEntity && (
            <button
              onClick={() => {
                setViewMode("free");
                engineRef.current?.focusOnPosition(selectedEntity.position);
                engineRef.current?.renderFrame(project, currentTime, selectedEntityId, false);
              }}
              className="rounded border border-[#28354d] bg-[#111724]/85 px-2 py-1 text-[10px] text-amber-300"
            >
              تركيز على العنصر
            </button>
          )}
        </div>

        {webglMessage && (
          <div className="absolute bottom-3 right-3 rounded border border-amber-500/50 bg-amber-950/90 px-3 py-1.5 text-xs text-amber-200">
            {webglMessage}
          </div>
        )}
      </div>

      {/* Bottom Transport Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#20293a] bg-[#10151f] px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              const prevIdx = Math.max(0, activeShotInfo.shotIndex - 1);
              const s = project.shots[prevIdx];
              if (s) onSelectShot(s.id, s.startTime);
            }}
            title="اللقطة السابقة"
            className="rounded border border-[#263145] bg-[#151c28] p-1.5 text-slate-300 hover:text-white"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-1.5 rounded px-3.5 py-1 font-bold transition ${
              isPlaying
                ? "bg-rose-500 text-white hover:bg-rose-400"
                : "bg-amber-500 text-slate-950 hover:bg-amber-400"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>إيقاف مؤقت</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>تشغيل المشهد</span>
              </>
            )}
          </button>

          <button
            onClick={onStop}
            title="إيقاف والعودة للبداية"
            className="rounded border border-[#263145] bg-[#151c28] p-1.5 text-slate-300 hover:text-rose-300"
          >
            <Square className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={() => {
              const nextIdx = Math.min(
                project.shots.length - 1,
                activeShotInfo.shotIndex + 1
              );
              const s = project.shots[nextIdx];
              if (s) onSelectShot(s.id, s.startTime);
            }}
            title="اللقطة التالية"
            className="rounded border border-[#263145] bg-[#151c28] p-1.5 text-slate-300 hover:text-white"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onToggleLoop}
            className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
              project.loopEnabled
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-[#263145] bg-[#151c28] text-slate-400"
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>تكرار النطاق</span>
          </button>
        </div>

        {/* Scrubber + Timecode */}
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <input
            type="range"
            min={0}
            max={project.duration}
            step={0.04}
            value={Math.min(project.duration, currentTime)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-[#263145] bg-[#0c1018] px-2 py-0.5 text-amber-400 font-semibold">
            {formatTimecode(currentTime, project.fps)}
          </span>
          <span className="text-slate-500">/</span>
          <span className="text-slate-300">
            {formatTimecode(project.duration, project.fps)}
          </span>
          <span className="hidden sm:inline rounded bg-[#182030] px-1.5 py-0.5 text-[10px] text-sky-300">
            {project.resolution.toUpperCase()} • {project.aspectRatio} • {project.fps}FPS
          </span>
        </div>
      </div>
    </section>
  );
}
