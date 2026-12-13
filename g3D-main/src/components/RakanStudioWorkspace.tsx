"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Minimize2, Sliders } from "lucide-react";
import { RakanAudioEngine } from "@/studio/audioSystem";
import { createDefaultShotCamera, getPresetCameraDefaults } from "@/studio/cameraSystem";
import {
  createDefaultColorGrading,
  createDefaultLayerStack,
  createDefaultPostProcessing,
} from "@/studio/colorGrading";
import {
  buildLightsForPreset,
  createDefaultShadows,
  createLightSource,
} from "@/studio/lightingSystem";
import {
  CustomSavedPreset,
  deleteSavedProject,
  listCustomPresets,
  listSavedProjects,
  loadAllCustomAudioBlobs,
  loadProjectById,
  loadUiPreferences,
  saveCustomAudioBlob,
  saveCustomPreset,
  saveProjectToStorage,
  saveUiPreferences,
} from "@/studio/projectStorage";
import {
  buildProjectFromScenarioBlueprint,
  createBlankProject,
  SCENARIO_BLUEPRINTS,
} from "@/studio/scenarioLibrary";
import {
  deleteTimelineClip,
  duplicateTimelineClip,
  moveClipToTrack,
  moveTimelineClip,
  resizeTimelineClip,
  resolveActiveShotAtTime,
  splitTimelineClipAtPlayhead,
  syncShotTrackClips,
} from "@/studio/timelineEngine";
import {
  AssetCategory,
  AssetDefinition,
  CameraShotPreset,
  CharacterAction,
  EasingType,
  LightType,
  PreviewQuality,
  SceneEntity,
  StudioMode,
  StudioProject,
  StudioShot,
  TimelineClip,
  TimelineTrackType,
  Vec3,
} from "@/studio/types";
import { CompositingStudioModal } from "./CompositingStudioModal";
import { LeftAssetLibrary } from "./LeftAssetLibrary";
import { RightInspectorPanel } from "./RightInspectorPanel";
import {
  AiScenarioModal,
  ExportStudioModal,
  ProjectManagerModal,
  ScenariosBrowserModal,
} from "./ScenariosAndModals";
import { StageViewport } from "./StageViewport";
import { TimelinePanel } from "./TimelinePanel";
import { TopStudioBar } from "./TopStudioBar";

type CopiedShotLook = Pick<
  StudioShot,
  "lightingPreset" | "lights" | "shadows" | "colorGrading" | "postProcessing" | "layers"
>;

export function RakanStudioWorkspace() {
  const [project, setProject] = useState<StudioProject>(() =>
    buildProjectFromScenarioBlueprint(SCENARIO_BLUEPRINTS[0])
  );
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [leftCategory, setLeftCategory] = useState<AssetCategory | "outliner">(
    "characters"
  );

  // Responsive mobile drawer state
  const [mobileDrawer, setMobileDrawer] = useState<"none" | "library" | "inspector">("none");
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  // UI Preferences
  const [previewQuality, setPreviewQuality] =
    useState<PreviewQuality>("balanced");
  const [timelineHeight, setTimelineHeight] = useState(245);
  const [showAxesAndGrid, setShowAxesAndGrid] = useState(true);
  const [showHudGuides, setShowHudGuides] = useState(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<
    "saved" | "saving" | "idle"
  >("saved");

  // Modals
  const [compositingOpen, setCompositingOpen] = useState(false);
  const [scenariosOpen, setScenariosOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [projectModalState, setProjectModalState] = useState<{
    open: boolean;
    tab: "projects" | "settings";
  }>({ open: false, tab: "projects" });
  const [displaySettingsOpen, setDisplaySettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Saved projects, presets & clipboard
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);
  const [customPresets, setCustomPresets] = useState<CustomSavedPreset[]>([]);
  const [copiedShotLook, setCopiedShotLook] = useState<CopiedShotLook | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const audioEngineRef = useRef<RakanAudioEngine | null>(null);
  if (!audioEngineRef.current && typeof window !== "undefined") {
    audioEngineRef.current = new RakanAudioEngine();
  }

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  // Commit project mutation with Undo/Redo support
  const commitProject = useCallback(
    (updater: StudioProject | ((prev: StudioProject) => StudioProject)) => {
      setProject((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        setUndoStack((u) => [...u.slice(-39), prev]);
        setRedoStack([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setProject((cur) => {
        setRedoStack((r) => [...r, cur]);
        return previous;
      });
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setProject((cur) => {
        setUndoStack((u) => [...u, cur]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  // Startup initialization: Restore UI prefs, Audio blobs, Presets, and Last Active Project
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const prefs = loadUiPreferences();
    setPreviewQuality(prefs.previewQuality);
    setTimelineHeight(prefs.timelineHeight);
    setShowAxesAndGrid(prefs.showAxesAndGrid);
    setShowHudGuides(prefs.showHudGuides);

    (async () => {
      // Restore audio blobs into AudioEngine
      const blobs = await loadAllCustomAudioBlobs();
      for (const item of blobs) {
        await audioEngineRef.current?.registerCustomAudioArrayBuffer(
          item.id,
          item.buffer
        );
      }

      const presets = await listCustomPresets();
      setCustomPresets(presets);

      const allProjects = await listSavedProjects();
      setSavedProjects(allProjects);

      if (prefs.lastActiveProjectId) {
        const restored = await loadProjectById(prefs.lastActiveProjectId);
        if (restored) {
          setProject(restored);
          setSelectedEntityId(restored.entities[0]?.id || null);
          return;
        }
      }

      // First run: save initial scenario so projects list is ready
      setSelectedEntityId(project.entities[0]?.id || null);
      const saved = await saveProjectToStorage(project, true);
      setSavedProjects([saved]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced Auto-Save to IndexedDB & PostgreSQL
  useEffect(() => {
    if (!hydratedRef.current) return;
    setAutoSaveStatus("saving");
    const timer = setTimeout(async () => {
      const saved = await saveProjectToStorage(project, true);
      setSavedProjects((prev) => {
        const others = prev.filter((p) => p.id !== saved.id);
        return [saved, ...others];
      });
      setAutoSaveStatus("saved");
    }, 1000);
    return () => clearTimeout(timer);
  }, [project]);

  // Real-time Playback Loop + WebAudio Multi-track Sync
  useEffect(() => {
    if (!isPlaying) {
      audioEngineRef.current?.syncPlayback(project, currentTime, false);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      setCurrentTime((prev) => {
        let next = prev + dt;
        const endBound = project.loopEnabled
          ? Math.min(project.duration, project.loopEnd)
          : project.duration;

        if (next >= endBound) {
          if (project.loopEnabled) {
            next = project.loopStart;
          } else {
            setIsPlaying(false);
            return project.duration;
          }
        }
        audioEngineRef.current?.syncPlayback(project, next, true);
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, project]);

  // Derived active shot & selected items
  const activeShotInfo = useMemo(
    () => resolveActiveShotAtTime(project, currentTime),
    [project, currentTime]
  );
  const activeShot = activeShotInfo.shot;

  const selectedEntity = useMemo(
    () => project.entities.find((e) => e.id === selectedEntityId) || null,
    [project.entities, selectedEntityId]
  );

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  // Update Active Shot ONLY (Strict Per-Shot Isolation!)
  const updateActiveShot = useCallback(
    (updater: (s: StudioShot) => StudioShot) => {
      const targetShotId = activeShot.id;
      commitProject((prev) => {
        const updatedShots = prev.shots.map((s) =>
          s.id === targetShotId ? updater(s) : s
        );
        return syncShotTrackClips({ ...prev, shots: updatedShots });
      });
    },
    [activeShot.id, commitProject]
  );

  // Add or Apply Asset from Left Library
  const handleAddOrApplyAsset = useCallback(
    (asset: AssetDefinition) => {
      if (asset.category === "environments") {
        commitProject((prev) => ({
          ...prev,
          environment: { ...prev.environment, assetId: asset.id },
        }));
        showToast(`تم تفعيل البيئة: ${asset.nameAr}`);
        return;
      }

      if (asset.category === "cameras") {
        const preset = asset.subType as CameraShotPreset;
        const defaults = getPresetCameraDefaults(preset);
        updateActiveShot((sh) => ({
          ...sh,
          camera: { ...sh.camera, preset, ...defaults },
        }));
        showToast(`تم تطبيق الكاميرا (${asset.nameAr}) على ${activeShot.name}`);
        return;
      }

      if (asset.category === "lights") {
        const lType = asset.subType as LightType;
        updateActiveShot((sh) => ({
          ...sh,
          lights: [...sh.lights, createLightSource(lType, sh.lights.length + 1)],
        }));
        showToast(`تمت إضافة مصدر إضاءة جديد إلى ${activeShot.name}`);
        return;
      }

      if (asset.category === "materials") {
        const targetId =
          selectedEntityId ||
          project.entities.find((e) => e.kind !== "vfx")?.id ||
          null;
        if (!targetId) {
          showToast("أضف شخصية أو مركبة أو عنصرًا أولاً لتطبيق الخامة عليه.");
          return;
        }
        commitProject((prev) => ({
          ...prev,
          entities: prev.entities.map((e) =>
            e.id === targetId ? { ...e, materialId: asset.id } : e
          ),
        }));
        showToast(`تم تطبيق خامة ${asset.nameAr}`);
        return;
      }

      if (asset.category === "audio") {
        const trackType: TimelineTrackType =
          asset.subType === "music"
            ? "music"
            : asset.subType === "voiceover"
              ? "voiceover"
              : "sfx";
        const newClip: TimelineClip = {
          id: `aud_${Date.now().toString(36)}`,
          trackType,
          label: asset.nameAr,
          startTime: Math.round(currentTime * 10) / 10,
          duration: Math.min(6, Math.max(2.5, project.duration - currentTime)),
          color: asset.accentColor,
          audioAssetId: asset.id,
          volume: 0.8,
          fadeIn: 0.2,
          fadeOut: 0.4,
          keyframes: [],
        };
        commitProject((prev) =>
          syncShotTrackClips({ ...prev, clips: [...prev.clips, newClip] })
        );
        setSelectedClipId(newClip.id);
        showToast(`أُضيف الصوت إلى الخط الزمني: ${asset.nameAr}`);
        return;
      }

      // Spawn 3D Entity (Character, Vehicle, Aircraft, Prop, VFX)
      const countOffset = (project.entities.length % 5) - 2;
      const entId = `ent_${Date.now().toString(36)}`;
      const kindMap: Record<string, SceneEntity["kind"]> = {
        characters: "character",
        vehicles: "vehicle",
        aircraft: "aircraft",
        props: "prop",
        vfx: "vfx",
      };
      const kind = kindMap[asset.category] || "prop";

      const newEntity: SceneEntity = {
        id: entId,
        name: asset.nameAr,
        assetId: asset.id,
        kind,
        visible: true,
        locked: false,
        position: {
          x: countOffset * 2.2,
          y: kind === "aircraft" ? 4.5 : 0,
          z: kind === "vfx" ? 0 : 1.5,
        },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        colorTint: "",
        castShadow: kind !== "vfx",
        receiveShadow: kind !== "vfx",
        characterAction: kind === "character" ? "idle" : undefined,
        expression: kind === "character" ? "determined" : undefined,
        speed: kind === "vehicle" || kind === "aircraft" ? 2.5 : 0,
        wheelSpin: true,
        headlightsOn: true,
        destructible: asset.destructible,
        fractureTime: asset.destructible ? Math.max(2, currentTime + 2) : undefined,
        vfxIntensity: 1.0,
        vfxRadius: 1.2,
        vfxStartTime: Math.round(currentTime * 10) / 10,
        vfxDuration: 4.5,
        keyframes: [],
      };

      const addedClips: TimelineClip[] = [];
      if (kind === "character") {
        addedClips.push({
          id: `clip_chr_${entId}`,
          trackType: "characters",
          label: asset.nameAr,
          startTime: 0,
          duration: project.duration,
          color: "#f59e0b",
          linkedEntityId: entId,
          characterAction: "idle",
          keyframes: [],
        });
      } else if (kind === "vehicle" || kind === "aircraft") {
        addedClips.push({
          id: `clip_veh_${entId}`,
          trackType: "vehicles",
          label: asset.nameAr,
          startTime: 0,
          duration: project.duration,
          color: "#10b981",
          linkedEntityId: entId,
          keyframes: [],
        });
      } else if (kind === "vfx") {
        addedClips.push({
          id: `clip_vfx_${entId}`,
          trackType: "vfx",
          label: asset.nameAr,
          startTime: newEntity.vfxStartTime ?? 0,
          duration: newEntity.vfxDuration ?? 4.5,
          color: "#ef4444",
          linkedEntityId: entId,
          vfxAssetId: asset.id,
          keyframes: [],
        });
      }

      commitProject((prev) =>
        syncShotTrackClips({
          ...prev,
          entities: [...prev.entities, newEntity],
          clips: [...prev.clips, ...addedClips],
        })
      );
      setSelectedEntityId(entId);
      showToast(`تمت إضافة "${asset.nameAr}" إلى المشهد`);
    },
    [
      activeShot.name,
      commitProject,
      currentTime,
      project.duration,
      project.entities,
      selectedEntityId,
      showToast,
      updateActiveShot,
    ]
  );

  // Import Audio File from User's Device -> IndexedDB + AudioEngine + Timeline
  const handleImportAudioFile = useCallback(
    async (file: File) => {
      try {
        const buf = await file.arrayBuffer();
        const customId = `cust_aud_${Date.now().toString(36)}`;
        await saveCustomAudioBlob(customId, file.name, buf);
        const dur =
          (await audioEngineRef.current?.registerCustomAudioArrayBuffer(
            customId,
            buf
          )) || 5;

        const clip: TimelineClip = {
          id: `clip_${customId}`,
          trackType: "voiceover",
          label: `ملف مستورد: ${file.name}`,
          startTime: Math.round(currentTime * 10) / 10,
          duration: Math.min(dur, project.duration),
          color: "#38bdf8",
          customAudioId: customId,
          volume: 0.9,
          fadeIn: 0.1,
          fadeOut: 0.3,
          keyframes: [],
        };

        commitProject((prev) =>
          syncShotTrackClips({ ...prev, clips: [...prev.clips, clip] })
        );
        setSelectedClipId(clip.id);
        showToast(`تم استيراد الملف الصوتي "${file.name}" وربطه بالخط الزمني`);
      } catch {
        showToast("تعذر فك ترميز الملف الصوتي؛ يرجى اختيار صيغة قياسية مثل MP3 أو WAV.");
      }
    },
    [commitProject, currentTime, project.duration, showToast]
  );

  // Add New Shot
  const handleAddShot = useCallback(() => {
    commitProject((prev) => {
      const maxEnd = prev.shots.reduce(
        (m, s) => Math.max(m, s.startTime + s.duration),
        0
      );
      const id = `shot_${Date.now().toString(36)}`;
      const newShot: StudioShot = {
        id,
        name: `لقطة ${prev.shots.length + 1}`,
        notes: "",
        startTime: maxEnd,
        duration: 4,
        lightingPreset: "dramatic",
        lights: buildLightsForPreset("dramatic", id),
        shadows: createDefaultShadows(),
        camera: createDefaultShotCamera("medium"),
        colorGrading: createDefaultColorGrading("none"),
        postProcessing: createDefaultPostProcessing(),
        layers: createDefaultLayerStack(`${id}_ly`),
      };
      return syncShotTrackClips({
        ...prev,
        duration: maxEnd + 4,
        loopEnd: maxEnd + 4,
        shots: [...prev.shots, newShot],
      });
    });
    showToast("تمت إضافة لقطة جديدة بإعدادات مستقلة");
  }, [commitProject, showToast]);

  // Per-Shot Copy / Paste / Apply-to-Batch / Reset
  const handleCopyShotSettings = useCallback(() => {
    const snap: CopiedShotLook = JSON.parse(
      JSON.stringify({
        lightingPreset: activeShot.lightingPreset,
        lights: activeShot.lights,
        shadows: activeShot.shadows,
        colorGrading: activeShot.colorGrading,
        postProcessing: activeShot.postProcessing,
        layers: activeShot.layers,
      })
    );
    setCopiedShotLook(snap);
    showToast(`تم نسخ إعدادات المعالجة والإضاءة من (${activeShot.name})`);
  }, [activeShot, showToast]);

  const handlePasteShotSettings = useCallback(() => {
    if (!copiedShotLook) return;
    const cloned: CopiedShotLook = JSON.parse(JSON.stringify(copiedShotLook));
    updateActiveShot((sh) => ({
      ...sh,
      lightingPreset: cloned.lightingPreset,
      lights: cloned.lights,
      shadows: cloned.shadows,
      colorGrading: cloned.colorGrading,
      postProcessing: cloned.postProcessing,
      layers: cloned.layers,
    }));
    showToast(`تم لصق الإعدادات على (${activeShot.name}) دون المساس ببقية اللقطات`);
  }, [activeShot.name, copiedShotLook, showToast, updateActiveShot]);

  const handleApplyCurrentLookToShots = useCallback(
    (shotIds: string[]) => {
      const targetSet = new Set(shotIds);
      const source: CopiedShotLook = JSON.parse(
        JSON.stringify({
          lightingPreset: activeShot.lightingPreset,
          lights: activeShot.lights,
          shadows: activeShot.shadows,
          colorGrading: activeShot.colorGrading,
          postProcessing: activeShot.postProcessing,
          layers: activeShot.layers,
        })
      );
      commitProject((prev) => ({
        ...prev,
        shots: prev.shots.map((sh) =>
          targetSet.has(sh.id)
            ? {
                ...sh,
                ...JSON.parse(JSON.stringify(source)),
              }
            : sh
        ),
      }));
      showToast(`تم تطبيق إعدادات المعالجة على ${shotIds.length} لقطات`);
    },
    [activeShot, commitProject, showToast]
  );

  const handleResetActiveShot = useCallback(() => {
    updateActiveShot((sh) => ({
      ...sh,
      lightingPreset: "daylight",
      lights: buildLightsForPreset("daylight", sh.id),
      shadows: createDefaultShadows(),
      colorGrading: createDefaultColorGrading("none"),
      postProcessing: createDefaultPostProcessing(),
      layers: createDefaultLayerStack(`${sh.id}_ly`),
    }));
    showToast(`تمت إعادة (${activeShot.name}) إلى الإعدادات الافتراضية`);
  }, [activeShot.name, showToast, updateActiveShot]);

  // Add Clip directly on a Timeline Track
  const handleAddTrackClip = useCallback(
    (trackType: TimelineTrackType) => {
      if (trackType === "shots") {
        handleAddShot();
        return;
      }
      const clipId = `clip_${trackType}_${Date.now().toString(36)}`;
      const newClip: TimelineClip = {
        id: clipId,
        trackType,
        label:
          trackType === "texts"
            ? "عنوان توضيحي جديد"
            : trackType === "music"
              ? "مقطع موسيقي"
              : trackType === "voiceover"
                ? "تعليق صوتي"
                : `حدث (${trackType})`,
        startTime: Math.round(currentTime * 10) / 10,
        duration: 3.5,
        color:
          trackType === "texts"
            ? "#6366f1"
            : trackType === "vfx"
              ? "#ef4444"
              : "#f59e0b",
        textContent:
          trackType === "texts" ? "عنوان سينمائي قابل للتعديل" : undefined,
        textStyle: trackType === "texts" ? "lower_third" : undefined,
        audioAssetId:
          trackType === "music"
            ? "aud_cinematic_epic"
            : trackType === "sfx"
              ? "sfx_engine_roar"
              : trackType === "voiceover"
                ? "vo_narrator_ar"
                : undefined,
        volume: 0.8,
        fadeIn: 0.2,
        fadeOut: 0.3,
        keyframes: [],
      };

      commitProject((prev) =>
        syncShotTrackClips({ ...prev, clips: [...prev.clips, newClip] })
      );
      setSelectedClipId(clipId);
    },
    [commitProject, currentTime, handleAddShot]
  );

  return (
    <div
      dir="rtl"
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0e14] text-slate-100 font-sans"
    >
      {/* 1. TOP STUDIO HEADER BAR */}
      {!fullscreenPreview && (
        <TopStudioBar
          project={project}
          autoSaveStatus={autoSaveStatus}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onRenameProject={(name) =>
            commitProject((p) => ({ ...p, name }))
          }
          onChangeStudioMode={(mode: StudioMode) => {
            commitProject((p) => ({ ...p, studioMode: mode }));
            showToast(`تم التبديل إلى نمط الإنتاج: ${mode.toUpperCase()}`);
          }}
          onNewProject={() => {
            setIsPlaying(false);
            const blank = createBlankProject(
              project.studioMode,
              `مشروع جديد ${savedProjects.length + 1}`
            );
            setProject(blank);
            setUndoStack([]);
            setRedoStack([]);
            setCurrentTime(0);
            setSelectedEntityId(blank.entities[0]?.id || null);
            showToast("تم إنشاء مشروع جديد بنجاح");
          }}
          onOpenProjectsModal={() =>
            setProjectModalState({ open: true, tab: "projects" })
          }
          onOpenScenariosModal={() => setScenariosOpen(true)}
          onOpenAiModal={() => setAiModalOpen(true)}
          onManualSave={async () => {
            setAutoSaveStatus("saving");
            const saved = await saveProjectToStorage(project, true);
            setSavedProjects((prev) => [
              saved,
              ...prev.filter((p) => p.id !== saved.id),
            ]);
            setAutoSaveStatus("saved");
            showToast("تم حفظ المشروع في IndexedDB وقاعدة البيانات بنجاح");
          }}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onOpenProjectSettings={() =>
            setProjectModalState({ open: true, tab: "settings" })
          }
          onOpenDisplaySettings={() => setDisplaySettingsOpen((v) => !v)}
          onOpenCompositingStudio={() => setCompositingOpen((v) => !v)}
          onToggleFullscreenPreview={() => {
            setPreviewQuality("final");
            setFullscreenPreview(true);
            setIsPlaying(true);
          }}
          onOpenExportModal={() => {
            setIsPlaying(false);
            setExportOpen(true);
          }}
        />
      )}

      {/* Mobile Drawer Bar (< lg screens) */}
      {!fullscreenPreview && (
        <div className="flex items-center justify-between border-b border-[#20293a] bg-[#111723] px-3 py-1 text-xs lg:hidden">
          <button
            onClick={() =>
              setMobileDrawer((d) => (d === "library" ? "none" : "library"))
            }
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#172030] px-2.5 py-1 text-amber-300"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>المكتبة والأصول</span>
          </button>
          <span className="text-[11px] text-slate-400 truncate px-2">
            {activeShot.name}
          </span>
          <button
            onClick={() =>
              setMobileDrawer((d) => (d === "inspector" ? "none" : "inspector"))
            }
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#172030] px-2.5 py-1 text-sky-300"
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>خصائص العنصر</span>
          </button>
        </div>
      )}

      {/* Fullscreen Final Preview Exit Banner */}
      {fullscreenPreview && (
        <div className="flex items-center justify-between bg-[#080b11] border-b border-[#1e2636] px-4 py-1.5 text-xs">
          <span className="font-bold text-amber-400">
            وضع المعاينة النهائية السينمائية (Final Render Quality) — {project.name}
          </span>
          <button
            onClick={() => setFullscreenPreview(false)}
            className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1 font-bold text-slate-950"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>العودة لواجهة الاستوديو</span>
          </button>
        </div>
      )}

      {/* 2. CENTRAL THREE-PANEL WORKSPACE */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Asset Library (Desktop Docked + Mobile Drawer) */}
        {!fullscreenPreview && (
          <div
            className={`${
              mobileDrawer === "library"
                ? "fixed inset-y-20 right-0 z-30 w-80"
                : "hidden"
            } lg:relative lg:inset-auto lg:block lg:w-[310px] shrink-0 h-full`}
          >
            <LeftAssetLibrary
              activeCategory={leftCategory}
              onChangeCategory={setLeftCategory}
              entities={project.entities}
              selectedEntityId={selectedEntityId}
              onSelectEntity={(id) => setSelectedEntityId(id)}
              onToggleEntityVisible={(id) =>
                commitProject((p) => ({
                  ...p,
                  entities: p.entities.map((e) =>
                    e.id === id ? { ...e, visible: !e.visible } : e
                  ),
                }))
              }
              onToggleEntityLocked={(id) =>
                commitProject((p) => ({
                  ...p,
                  entities: p.entities.map((e) =>
                    e.id === id ? { ...e, locked: !e.locked } : e
                  ),
                }))
              }
              onDeleteEntity={(id) => {
                commitProject((p) => ({
                  ...p,
                  entities: p.entities.filter((e) => e.id !== id),
                  clips: p.clips.filter((c) => c.linkedEntityId !== id),
                }));
                if (selectedEntityId === id) setSelectedEntityId(null);
              }}
              onAddOrApplyAsset={handleAddOrApplyAsset}
              onPreviewAudioAsset={(assetId) =>
                audioEngineRef.current?.previewSingleAsset(assetId)
              }
              onImportAudioFile={handleImportAudioFile}
            />
          </div>
        )}

        {/* Center Main 3D Stage */}
        <StageViewport
          project={project}
          currentTime={currentTime}
          isPlaying={isPlaying}
          selectedEntityId={selectedEntityId}
          previewQuality={previewQuality}
          showAxesAndGrid={showAxesAndGrid}
          showHudGuides={showHudGuides}
          onChangePreviewQuality={(q) => {
            setPreviewQuality(q);
            saveUiPreferences({ previewQuality: q });
          }}
          onToggleAxesAndGrid={() => {
            setShowAxesAndGrid((v) => {
              saveUiPreferences({ showAxesAndGrid: !v });
              return !v;
            });
          }}
          onToggleHudGuides={() => {
            setShowHudGuides((v) => {
              saveUiPreferences({ showHudGuides: !v });
              return !v;
            });
          }}
          onSelectEntity={(id) => setSelectedEntityId(id)}
          onMoveSelectedEntity={(id: string, newPos: Vec3) => {
            setProject((prev) => ({
              ...prev,
              entities: prev.entities.map((e) =>
                e.id === id ? { ...e, position: newPos } : e
              ),
            }));
          }}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStop={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onSeek={(t) => setCurrentTime(t)}
          onSelectShot={(_shotId, startTime) => {
            setCurrentTime(startTime + 0.02);
          }}
          onAddShot={handleAddShot}
          onToggleLoop={() =>
            commitProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }))
          }
          onOpenCompositingStudio={() => setCompositingOpen(true)}
        />

        {/* Right Context-Sensitive Inspector (Desktop Docked + Mobile Drawer) */}
        {!fullscreenPreview && (
          <div
            className={`${
              mobileDrawer === "inspector"
                ? "fixed inset-y-20 left-0 z-30 w-80"
                : "hidden"
            } lg:relative lg:inset-auto lg:block lg:w-[325px] shrink-0 h-full`}
          >
            <RightInspectorPanel
              project={project}
              activeShot={activeShot}
              currentTime={currentTime}
              selectedEntity={selectedEntity}
              selectedClip={selectedClip}
              hasCopiedShotSettings={Boolean(copiedShotLook)}
              onUpdateEntity={(id, updater) =>
                commitProject((prev) => ({
                  ...prev,
                  entities: prev.entities.map((e) =>
                    e.id === id ? updater(e) : e
                  ),
                }))
              }
              onDeleteEntity={(id) => {
                commitProject((p) => ({
                  ...p,
                  entities: p.entities.filter((e) => e.id !== id),
                  clips: p.clips.filter((c) => c.linkedEntityId !== id),
                }));
                setSelectedEntityId(null);
              }}
              onUpdateActiveShot={updateActiveShot}
              onCopyShotSettings={handleCopyShotSettings}
              onPasteShotSettings={handlePasteShotSettings}
              onApplyShotSettingsToAll={() =>
                handleApplyCurrentLookToShots(project.shots.map((s) => s.id))
              }
              onResetShotSettings={handleResetActiveShot}
              onUpdateEnvironment={(updater) =>
                commitProject((p) => ({
                  ...p,
                  environment: updater(p.environment),
                }))
              }
              onUpdateClip={(id, updater) =>
                commitProject((p) => ({
                  ...p,
                  clips: p.clips.map((c) => (c.id === id ? updater(c) : c)),
                }))
              }
              onAddAnimationClipForEntity={(entity, action: CharacterAction) => {
                const c: TimelineClip = {
                  id: `anim_${Date.now().toString(36)}`,
                  trackType: "animations",
                  label: `${entity.name}: ${action}`,
                  startTime: Math.round(currentTime * 10) / 10,
                  duration: 3.5,
                  color: "#fb923c",
                  linkedEntityId: entity.id,
                  characterAction: action,
                  keyframes: [],
                };
                commitProject((p) =>
                  syncShotTrackClips({ ...p, clips: [...p.clips, c] })
                );
                setSelectedClipId(c.id);
                showToast(`تم ربط حركة (${action}) بالخط الزمني`);
              }}
              onOpenCompositingStudio={() => setCompositingOpen(true)}
            />
          </div>
        )}
      </div>

      {/* 3. BOTTOM MULTI-TRACK PROFESSIONAL TIMELINE */}
      {!fullscreenPreview && (
        <TimelinePanel
          project={project}
          currentTime={currentTime}
          selectedClipId={selectedClipId}
          expandedHeight={timelineHeight}
          onChangeExpandedHeight={(h) => {
            setTimelineHeight(h);
            saveUiPreferences({ timelineHeight: h });
          }}
          onSeek={(t) => setCurrentTime(t)}
          onSelectClip={(id) => setSelectedClipId(id)}
          onMoveClip={(clipId, newStart) =>
            setProject((prev) => moveTimelineClip(prev, clipId, newStart))
          }
          onResizeClip={(clipId, newStart, newDur) =>
            setProject((prev) =>
              resizeTimelineClip(prev, clipId, newStart, newDur)
            )
          }
          onSplitClip={(clipId) =>
            commitProject((prev) =>
              splitTimelineClipAtPlayhead(prev, clipId, currentTime)
            )
          }
          onDuplicateClip={(clipId) =>
            commitProject((prev) => duplicateTimelineClip(prev, clipId))
          }
          onDeleteClip={(clipId) => {
            commitProject((prev) => deleteTimelineClip(prev, clipId));
            setSelectedClipId(null);
          }}
          onMoveClipTrack={(clipId, trackType) =>
            commitProject((prev) => moveClipToTrack(prev, clipId, trackType))
          }
          onAddClipKeyframe={(clipId, easing: EasingType) => {
            commitProject((prev) => ({
              ...prev,
              clips: prev.clips.map((c) => {
                if (c.id !== clipId) return c;
                const offset = Math.max(
                  0,
                  Math.min(c.duration, currentTime - c.startTime)
                );
                return {
                  ...c,
                  keyframes: [
                    ...c.keyframes,
                    {
                      id: `tkf_${Date.now().toString(36)}`,
                      offset: Math.round(offset * 10) / 10,
                      value: 1,
                      easing,
                    },
                  ],
                };
              }),
            }));
            showToast("تمت إضافة Keyframe على الحدث المحدد");
          }}
          onAddTrackClip={handleAddTrackClip}
          onToggleTrackMute={(trackId) =>
            commitProject((p) => ({
              ...p,
              tracks: p.tracks.map((t) =>
                t.id === trackId ? { ...t, muted: !t.muted } : t
              ),
            }))
          }
          onToggleTrackVisible={(trackId) =>
            commitProject((p) => ({
              ...p,
              tracks: p.tracks.map((t) =>
                t.id === trackId ? { ...t, visible: !t.visible } : t
              ),
            }))
          }
          onToggleTrackLock={(trackId) =>
            commitProject((p) => ({
              ...p,
              tracks: p.tracks.map((t) =>
                t.id === trackId ? { ...t, locked: !t.locked } : t
              ),
            }))
          }
          onUpdateLoopRange={(start, end) =>
            commitProject((p) => ({
              ...p,
              loopStart: Math.max(0, start),
              loopEnd: Math.min(p.duration, Math.max(start + 1, end)),
            }))
          }
        />
      )}

      {/* Display Settings Quick Popover */}
      {displaySettingsOpen && (
        <div className="fixed top-12 left-32 z-50 w-72 rounded-lg border border-[#2a364d] bg-[#111723] p-3 text-xs shadow-2xl space-y-2">
          <div className="flex items-center justify-between font-bold text-amber-300">
            <span>إعدادات العرض والأداء</span>
            <button
              onClick={() => setDisplaySettingsOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              إغلاق
            </button>
          </div>
          <label className="flex items-center justify-between">
            <span>إظهار المحاور والشبكة</span>
            <input
              type="checkbox"
              checked={showAxesAndGrid}
              onChange={() => setShowAxesAndGrid((v) => !v)}
            />
          </label>
          <label className="flex items-center justify-between">
            <span>أدلة الإطار السينمائي</span>
            <input
              type="checkbox"
              checked={showHudGuides}
              onChange={() => setShowHudGuides((v) => !v)}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-slate-400">جودة المعاينة الفورية:</span>
            <select
              value={previewQuality}
              onChange={(e) =>
                setPreviewQuality(e.target.value as PreviewQuality)
              }
              className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1"
            >
              <option value="preview">خفيفة للهواتف (أداء سريع)</option>
              <option value="balanced">متوازنة قياسية</option>
              <option value="final">Final Render (ظلال عالية الدقة)</option>
            </select>
          </label>
        </div>
      )}

      {/* 4. LAYER & COMPOSITING + COLOR GRADING + POST-PROCESSING STUDIO */}
      <CompositingStudioModal
        open={compositingOpen}
        project={project}
        activeShot={activeShot}
        customPresets={customPresets}
        hasCopiedShot={Boolean(copiedShotLook)}
        onClose={() => setCompositingOpen(false)}
        onSelectShot={(_id, startTime) => setCurrentTime(startTime + 0.02)}
        onUpdateActiveShot={updateActiveShot}
        onCopyShotSettings={handleCopyShotSettings}
        onPasteShotSettings={handlePasteShotSettings}
        onApplyToShotIds={handleApplyCurrentLookToShots}
        onResetShotSettings={handleResetActiveShot}
        onSaveCustomPreset={async (name) => {
          const preset: CustomSavedPreset = {
            id: `prs_${Date.now().toString(36)}`,
            name,
            presetType: "shot_look",
            colorGrading: JSON.parse(JSON.stringify(activeShot.colorGrading)),
            shotSnapshot: JSON.parse(
              JSON.stringify({
                lightingPreset: activeShot.lightingPreset,
                lights: activeShot.lights,
                shadows: activeShot.shadows,
                colorGrading: activeShot.colorGrading,
                postProcessing: activeShot.postProcessing,
                layers: activeShot.layers,
              })
            ),
            createdAt: new Date().toISOString(),
          };
          await saveCustomPreset(preset);
          setCustomPresets((prev) => [preset, ...prev]);
          showToast(`تم حفظ القالب اللوني "${name}"`);
        }}
        onApplyCustomPreset={(preset) => {
          if (preset.shotSnapshot) {
            const snap = JSON.parse(JSON.stringify(preset.shotSnapshot));
            updateActiveShot((sh) => ({ ...sh, ...snap }));
          } else if (preset.colorGrading) {
            const cg = JSON.parse(JSON.stringify(preset.colorGrading));
            updateActiveShot((sh) => ({ ...sh, colorGrading: cg }));
          }
          showToast(`تم تطبيق القالب "${preset.name}" على اللقطة الحالية`);
        }}
      />

      {/* 5. SCENARIOS, AI DIRECTOR, PROJECT MANAGER & EXPORT MODALS */}
      <ScenariosBrowserModal
        open={scenariosOpen}
        onClose={() => setScenariosOpen(false)}
        onLoadScenarioProject={(proj, autoPlay) => {
          setProject(proj);
          setUndoStack([]);
          setRedoStack([]);
          setCurrentTime(0);
          setSelectedEntityId(proj.entities[0]?.id || null);
          setIsPlaying(autoPlay);
          showToast(`تم تحميل السيناريو: ${proj.name}`);
        }}
      />

      <AiScenarioModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        onLoadProject={(proj, autoPlay) => {
          setProject(proj);
          setUndoStack([]);
          setRedoStack([]);
          setCurrentTime(0);
          setSelectedEntityId(proj.entities[0]?.id || null);
          setIsPlaying(autoPlay);
          showToast("تم بناء السيناريو من الوصف النصي بنجاح");
        }}
      />

      <ProjectManagerModal
        open={projectModalState.open}
        initialTab={projectModalState.tab}
        currentProject={project}
        savedProjects={savedProjects}
        onClose={() => setProjectModalState((s) => ({ ...s, open: false }))}
        onOpenSavedProject={(p) => {
          setIsPlaying(false);
          setProject(p);
          setCurrentTime(0);
          setSelectedEntityId(p.entities[0]?.id || null);
          showToast(`تم استرجاع المشروع: ${p.name}`);
        }}
        onDuplicateSavedProject={async (p) => {
          const copy: StudioProject = {
            ...JSON.parse(JSON.stringify(p)),
            id: `proj_${Date.now().toString(36)}`,
            name: `${p.name} (نسخة)`,
            updatedAt: new Date().toISOString(),
          };
          const saved = await saveProjectToStorage(copy, true);
          setSavedProjects((prev) => [saved, ...prev]);
          showToast("تم نسخ المشروع وحفظه");
        }}
        onDeleteSavedProject={async (id) => {
          await deleteSavedProject(id);
          setSavedProjects((prev) => prev.filter((x) => x.id !== id));
          showToast("تم حذف المشروع");
        }}
        onImportValidatedProject={(p) => {
          setIsPlaying(false);
          setProject(p);
          setCurrentTime(0);
          setSelectedEntityId(p.entities[0]?.id || null);
        }}
        onUpdateProjectSettings={(updater) => commitProject(updater)}
      />

      {audioEngineRef.current && (
        <ExportStudioModal
          open={exportOpen}
          project={project}
          activeShot={activeShot}
          audioEngine={audioEngineRef.current}
          onClose={() => setExportOpen(false)}
        />
      )}

      {/* Subtle Studio Notification Toast */}
      {toastMessage && (
        <div className="pointer-events-none fixed bottom-12 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-500/50 bg-[#0e1420]/95 px-4 py-1.5 text-xs font-semibold text-amber-300 shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
