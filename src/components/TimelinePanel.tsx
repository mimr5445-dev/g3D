"use client";

import React, { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Diamond,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  EasingType,
  StudioProject,
  TimelineClip,
  TimelineTrackType,
} from "@/studio/types";

interface TimelinePanelProps {
  project: StudioProject;
  currentTime: number;
  selectedClipId: string | null;
  expandedHeight: number;
  onChangeExpandedHeight: (h: number) => void;
  onSeek: (time: number) => void;
  onSelectClip: (id: string | null) => void;
  onMoveClip: (clipId: string, newStart: number) => void;
  onResizeClip: (clipId: string, newStart: number, newDuration: number) => void;
  onSplitClip: (clipId: string) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onMoveClipTrack: (clipId: string, trackType: TimelineTrackType) => void;
  onAddClipKeyframe: (clipId: string, easing: EasingType) => void;
  onAddTrackClip: (trackType: TimelineTrackType) => void;
  onToggleTrackMute: (trackId: string) => void;
  onToggleTrackVisible: (trackId: string) => void;
  onToggleTrackLock: (trackId: string) => void;
  onUpdateLoopRange: (start: number, end: number) => void;
}

export function TimelinePanel({
  project,
  currentTime,
  selectedClipId,
  expandedHeight,
  onChangeExpandedHeight,
  onSeek,
  onSelectClip,
  onMoveClip,
  onResizeClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onMoveClipTrack,
  onAddClipKeyframe,
  onAddTrackClip,
  onToggleTrackMute,
  onToggleTrackVisible,
  onToggleTrackLock,
  onUpdateLoopRange,
}: TimelinePanelProps) {
  const [pxPerSec, setPxPerSec] = useState(58);
  const [collapsed, setCollapsed] = useState(false);
  const [activeEasing, setActiveEasing] = useState<EasingType>("cinematic");

  const dragRef = useRef<{
    clipId: string;
    mode: "move" | "resize_end" | "resize_start";
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  const selectedClip: TimelineClip | undefined = project.clips.find(
    (c) => c.id === selectedClipId
  );

  const totalWidthPx = Math.max(760, (project.duration + 4) * pxPerSec);

  const handleTimelinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    // Note: In RTL container, we place the timeline canvas in explicit `dir="ltr"` for universal left-to-right time progression (00:00 -> End)!
    const deltaSec = (e.clientX - d.startX) / pxPerSec;

    if (d.mode === "move") {
      onMoveClip(d.clipId, Math.max(0, d.origStart + deltaSec));
    } else if (d.mode === "resize_end") {
      onResizeClip(
        d.clipId,
        d.origStart,
        Math.max(0.4, d.origDur + deltaSec)
      );
    } else if (d.mode === "resize_start") {
      const nextStart = Math.max(
        0,
        Math.min(d.origStart + d.origDur - 0.4, d.origStart + deltaSec)
      );
      const nextDur = d.origDur - (nextStart - d.origStart);
      onResizeClip(d.clipId, nextStart, nextDur);
    }
  };

  const handleTimelinePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <section
      style={{ height: collapsed ? 38 : expandedHeight }}
      className="flex shrink-0 flex-col border-t border-[#232c3d] bg-[#0d121b] text-xs text-slate-200 select-none transition-[height]"
    >
      {/* Top Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#20293a] bg-[#111723] px-3 py-1">
        {/* Right Tools: Expand/Collapse + Clip Editing Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex items-center gap-1 rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[11px] font-semibold text-amber-300"
          >
            {collapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>المحرر الزمني (13 مساراً)</span>
          </button>

          {!collapsed && (
            <>
              <button
                onClick={() =>
                  onChangeExpandedHeight(expandedHeight > 300 ? 235 : 350)
                }
                className="rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[10px] text-slate-300 hover:text-white"
              >
                {expandedHeight > 300 ? "حجم قياسي" : "توسيع المسارات"}
              </button>

              <div className="h-4 w-px bg-[#232c3d] mx-0.5" />

              <button
                disabled={!selectedClipId}
                onClick={() => selectedClipId && onSplitClip(selectedClipId)}
                className="flex items-center gap-1 rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[10px] disabled:opacity-35 hover:border-amber-500/50 text-slate-200"
                title="قص وتقسيم الحدث عند المؤشر الزمني"
              >
                <Scissors className="h-3 w-3 text-amber-400" />
                <span>قص / تقسيم</span>
              </button>

              <button
                disabled={!selectedClipId}
                onClick={() => selectedClipId && onDuplicateClip(selectedClipId)}
                className="flex items-center gap-1 rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[10px] disabled:opacity-35 hover:border-sky-500/50 text-slate-200"
              >
                <Copy className="h-3 w-3 text-sky-400" />
                <span>تكرار</span>
              </button>

              <button
                disabled={!selectedClipId}
                onClick={() => selectedClipId && onDeleteClip(selectedClipId)}
                className="flex items-center gap-1 rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[10px] disabled:opacity-35 hover:border-rose-500/50 text-slate-200"
              >
                <Trash2 className="h-3 w-3 text-rose-400" />
                <span>حذف الحدث</span>
              </button>

              <button
                disabled={!selectedClipId}
                onClick={() =>
                  selectedClipId &&
                  onAddClipKeyframe(selectedClipId, activeEasing)
                }
                className="flex items-center gap-1 rounded border border-[#28344b] bg-[#172030] px-2 py-0.5 text-[10px] disabled:opacity-35 hover:border-amber-500 text-amber-300"
              >
                <Diamond className="h-3 w-3" />
                <span>+ Keyframe</span>
              </button>

              <select
                value={activeEasing}
                onChange={(e) => setActiveEasing(e.target.value as EasingType)}
                className="rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 text-[10px] text-slate-300"
                title="منحنى التسارع والتباطؤ Easing"
              >
                <option value="cinematic">منحنى: Cinematic Smooth</option>
                <option value="easeInOut">منحنى: Ease In-Out</option>
                <option value="easeIn">منحنى: Ease In تسارع</option>
                <option value="easeOut">منحنى: Ease Out تباطؤ</option>
                <option value="linear">منحنى: Linear خطي</option>
              </select>

              {selectedClip && selectedClip.trackType !== "shots" && (
                <select
                  value={selectedClip.trackType}
                  onChange={(e) =>
                    onMoveClipTrack(
                      selectedClip.id,
                      e.target.value as TimelineTrackType
                    )
                  }
                  className="rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 text-[10px] text-sky-300"
                  title="تحريك الحدث بين المسارات"
                >
                  {project.tracks
                    .filter((t) => t.type !== "shots")
                    .map((t) => (
                      <option key={t.id} value={t.type}>
                        نقل إلى: {t.nameAr}
                      </option>
                    ))}
                </select>
              )}
            </>
          )}
        </div>

        {/* Left Tools: Loop Region + Zoom + Selected Clip Precise Duration */}
        {!collapsed && (
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            {selectedClip && (
              <div className="flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5">
                <span className="text-amber-300">المدة:</span>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  value={selectedClip.duration}
                  onChange={(e) =>
                    onResizeClip(
                      selectedClip.id,
                      selectedClip.startTime,
                      Math.max(0.5, parseFloat(e.target.value) || 1)
                    )
                  }
                  className="w-12 rounded bg-[#0c1018] px-1 font-mono text-amber-200"
                />
                <span>ث</span>
              </div>
            )}

            <div className="hidden md:flex items-center gap-1 rounded border border-[#263145] bg-[#0c1018] px-2 py-0.5 font-mono">
              <span className="text-slate-400">نطاق التشغيل:</span>
              <input
                type="number"
                step={1}
                min={0}
                max={Math.max(0, project.loopEnd - 1)}
                value={project.loopStart}
                onChange={(e) =>
                  onUpdateLoopRange(
                    parseFloat(e.target.value) || 0,
                    project.loopEnd
                  )
                }
                className="w-10 bg-transparent text-center text-sky-300"
              />
              <span>-</span>
              <input
                type="number"
                step={1}
                min={project.loopStart + 1}
                max={project.duration}
                value={project.loopEnd}
                onChange={(e) =>
                  onUpdateLoopRange(
                    project.loopStart,
                    parseFloat(e.target.value) || project.duration
                  )
                }
                className="w-10 bg-transparent text-center text-sky-300"
              />
              <span>s</span>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-slate-400">تكبير:</span>
              <input
                type="range"
                min={28}
                max={120}
                value={pxPerSec}
                onChange={(e) => setPxPerSec(Number(e.target.value))}
                className="w-20 accent-amber-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Multi-Track Scrollable Workspace */}
      {!collapsed && (
        <div
          className="flex min-h-0 flex-1 overflow-auto"
          onPointerMove={handleTimelinePointerMove}
          onPointerUp={handleTimelinePointerUp}
        >
          {/* Track Headers Column (RTL aligned right) */}
          <div className="sticky right-0 z-20 w-52 shrink-0 border-l border-[#232c3d] bg-[#101622]">
            <div className="flex h-6 items-center justify-between border-b border-[#232c3d] px-2.5 text-[10px] font-semibold text-slate-400">
              <span>المسارات (13)</span>
              <span>إضافة / كتم</span>
            </div>
            {project.tracks.map((trk) => (
              <div
                key={trk.id}
                className="flex h-7 items-center justify-between border-b border-[#1b2333] px-2 text-[11px] hover:bg-[#161e2e]"
              >
                <span className="truncate font-medium text-slate-200">
                  {trk.nameAr}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => onAddTrackClip(trk.type)}
                    title="إضافة حدث في هذا المسار"
                    className="rounded p-0.5 text-amber-400 hover:bg-amber-500/20"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  {(trk.type === "music" ||
                    trk.type === "sfx" ||
                    trk.type === "voiceover") && (
                    <button
                      onClick={() => onToggleTrackMute(trk.id)}
                      className="rounded p-0.5 text-slate-400 hover:text-white"
                    >
                      {trk.muted ? (
                        <VolumeX className="h-3 w-3 text-rose-400" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => onToggleTrackVisible(trk.id)}
                    className="rounded p-0.5 text-slate-400 hover:text-white"
                  >
                    {trk.visible ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3 text-rose-400" />
                    )}
                  </button>
                  <button
                    onClick={() => onToggleTrackLock(trk.id)}
                    className="rounded p-0.5 text-slate-400 hover:text-white"
                  >
                    {trk.locked ? (
                      <Lock className="h-3 w-3 text-amber-400" />
                    ) : (
                      <Unlock className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* LTR Time Ruler & Clips Grid */}
          <div
            dir="ltr"
            style={{ width: totalWidthPx }}
            className="relative shrink-0 bg-[#0b0f17]"
          >
            {/* Time Ruler */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const sec = Math.max(0, (e.clientX - rect.left) / pxPerSec);
                onSeek(Math.min(project.duration, sec));
              }}
              className="sticky top-0 z-10 h-6 border-b border-[#232c3d] bg-[#121926] cursor-pointer"
            >
              {/* Loop Work-Area Highlight */}
              {project.loopEnabled && (
                <div
                  style={{
                    left: project.loopStart * pxPerSec,
                    width: Math.max(
                      4,
                      (project.loopEnd - project.loopStart) * pxPerSec
                    ),
                  }}
                  className="pointer-events-none absolute top-0 bottom-0 bg-amber-500/10 border-x border-amber-500/40"
                />
              )}

              {Array.from(
                { length: Math.ceil(project.duration) + 3 },
                (_, sec) => (
                  <div
                    key={sec}
                    style={{ left: sec * pxPerSec }}
                    className="pointer-events-none absolute top-0 bottom-0 border-l border-[#273248] pl-1 font-mono text-[9px] text-slate-400 leading-6"
                  >
                    {sec}s
                  </div>
                )
              )}
            </div>

            {/* Track Lanes */}
            {project.tracks.map((trk) => {
              const trackClips = project.clips.filter(
                (c) => c.trackType === trk.type
              );
              return (
                <div
                  key={trk.id}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      onSeek(
                        Math.min(
                          project.duration,
                          Math.max(0, (e.clientX - rect.left) / pxPerSec)
                        )
                      );
                    }
                  }}
                  className={`relative h-7 border-b border-[#171f2e] ${
                    !trk.visible ? "opacity-40" : ""
                  }`}
                >
                  {trackClips.map((clip) => {
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(24, clip.duration * pxPerSec);
                    const isSelected = clip.id === selectedClipId;

                    return (
                      <div
                        key={clip.id}
                        style={{
                          left,
                          width,
                          backgroundColor: `${clip.color}30`,
                          borderColor: isSelected ? "#fbbf24" : clip.color,
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                          if (trk.locked) return;
                          dragRef.current = {
                            clipId: clip.id,
                            mode: "move",
                            startX: e.clientX,
                            origStart: clip.startTime,
                            origDur: clip.duration,
                          };
                        }}
                        className={`group absolute top-0.5 bottom-0.5 flex items-center justify-between rounded border px-1.5 text-[10px] cursor-grab active:cursor-grabbing overflow-hidden ${
                          isSelected
                            ? "ring-1 ring-amber-400 z-10"
                            : "hover:brightness-110"
                        }`}
                      >
                        {/* Left Resize Handle */}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            if (trk.locked) return;
                            dragRef.current = {
                              clipId: clip.id,
                              mode: "resize_start",
                              startX: e.clientX,
                              origStart: clip.startTime,
                              origDur: clip.duration,
                            };
                          }}
                          className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/15 hover:bg-amber-400"
                        />

                        <span
                          dir="rtl"
                          className="truncate font-medium text-slate-100 px-1"
                        >
                          {clip.label} ({clip.duration.toFixed(1)}s)
                        </span>

                        {/* Keyframe Diamonds */}
                        {clip.keyframes.map((kf) => (
                          <span
                            key={kf.id}
                            style={{
                              left: Math.min(width - 8, kf.offset * pxPerSec),
                            }}
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 w-2 rotate-45 bg-amber-300 border border-slate-950"
                          />
                        ))}

                        {/* Right Resize Handle */}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            if (trk.locked) return;
                            dragRef.current = {
                              clipId: clip.id,
                              mode: "resize_end",
                              startX: e.clientX,
                              origStart: clip.startTime,
                              origDur: clip.duration,
                            };
                          }}
                          className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/15 hover:bg-amber-400"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead Vertical Line */}
            <div
              style={{ left: currentTime * pxPerSec }}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-amber-400 shadow-[0_0_8px_#f59e0b]"
            >
              <div className="h-3 w-3 -translate-x-[5px] bg-amber-400 rotate-45" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
