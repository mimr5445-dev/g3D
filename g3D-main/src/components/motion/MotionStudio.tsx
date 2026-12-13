"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Camera,
  Check,
  Clapperboard,
  Code2,
  Copy,
  Crosshair,
  Download,
  Film,
  Flame,
  FolderOpen,
  Hand,
  Layers,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ANIMATIONS,
  buildMotionDirectorGuide,
  CAMERA_MODES,
  CHARACTERS,
  EMOTIONS,
  ENVIRONMENTS,
  MOTION_VERSION,
  MUSIC_TRACKS,
  PROPS,
  VEHICLES,
  type AnimClipId,
  type CameraModeId,
  type CharacterAssetId,
  type EmotionId,
  type EnvironmentId,
  type MusicTrackId,
  type PropAssetId,
  type VehicleAssetId,
  type WeaponId,
} from "@/motion/catalog";
import { MotionEngine, type EngineSnapshot } from "@/motion/engine";
import {
  PRESET_SCENARIOS,
  validateMotionScenario,
  type CastMember,
  type MotionEvent,
  type MotionScenario,
} from "@/motion/schema";

type DrawerTab = "none" | "library" | "presets" | "script" | "guide";
type TouchTool = "orbit" | "move" | "fire";

const MOTION_DRAFT_KEY = "rakan.motion.draft.v1";

interface SavedProject {
  id: number;
  title: string;
  environment: string;
  scenario: string;
  updatedAt: string;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 25000);
}

function eventColor(ev: MotionEvent): string {
  switch (ev.type) {
    case "move":
    case "action":
      return "#f59e56";
    case "vehicle_move":
      return "#4fd1c5";
    case "fire":
    case "vfx":
      return "#ef5350";
    case "camera":
      return "#64b5f6";
    case "music":
    case "caption":
      return "#b39ddb";
  }
}

function eventSummary(ev: MotionEvent): string {
  switch (ev.type) {
    case "move":
      return `حركة ${ev.actor} (${ev.speed === "run" ? "ركض" : ev.speed === "sneak" ? "تسلل" : "مشي"})`;
    case "action":
      return `${ANIMATIONS[ev.anim]?.name ?? ev.anim} · ${ev.actor}`;
    case "vehicle_move":
      return `تحرك آلية ${ev.actor}`;
    case "fire":
      return `إطلاق ${ev.weapon ?? "نار"} · ${ev.actor}`;
    case "vfx":
      return ev.effect === "explosion" ? "انفجار" : ev.effect === "glass_shatter" ? "تهشّم زجاج" : "تحطم صناديق";
    case "camera":
      return `كاميرا: ${CAMERA_MODES[ev.mode]?.name ?? ev.mode}`;
    case "music":
      return `صوت: ${MUSIC_TRACKS[ev.track]?.name ?? ev.track}`;
    case "caption":
      return `نص: ${ev.text.slice(0, 18)}`;
  }
}

export function MotionStudio() {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MotionEngine | null>(null);

  const [scenario, setScenario] = useState<MotionScenario>(PRESET_SCENARIOS[0]);
  const [history, setHistory] = useState<MotionScenario[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [savedList, setSavedList] = useState<SavedProject[]>([]);

  const [snap, setSnap] = useState<EngineSnapshot>({
    time: 0,
    duration: PRESET_SCENARIOS[0].duration,
    playing: false,
    caption: null,
    cameraMode: "establishing",
    selectedId: null,
    recordingVideo: false,
    exportProgress: 0,
  });

  const [drawer, setDrawer] = useState<DrawerTab>("none");
  const [libCat, setLibCat] = useState<"characters" | "vehicles" | "envs" | "cameras" | "music" | "props">("characters");
  const [touchTool, setTouchTool] = useState<TouchTool>("move");
  const [moveSpeed, setMoveSpeed] = useState<"walk" | "run" | "sneak">("run");
  const [muted, setMuted] = useState(false);
  const [speedRate, setSpeedRate] = useState(1);
  const [recordMode, setRecordMode] = useState(true);
  const [scriptText, setScriptText] = useState(() => JSON.stringify(PRESET_SCENARIOS[0], null, 2));
  const [scriptError, setScriptError] = useState("");
  const [captionInput, setCaptionInput] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [localReady, setLocalReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState<"loading" | "saved" | "saving" | "error">("loading");
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [webglError, setWebglError] = useState("");

  // Pointer drag tracking for orbit vs tap
  const pointerRef = useRef<{ down: boolean; x: number; y: number; moved: boolean }>({
    down: false,
    x: 0,
    y: 0,
    moved: false,
  });

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Initialize Three.js Real-Motion Engine
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let engine: MotionEngine;
    try {
      engine = new MotionEngine(el, (s) => setSnap(s));
    } catch {
      setWebglError("تعذّر تشغيل محرك الرسوم ثلاثي الأبعاد WebGL على هذا المتصفح.");
      return;
    }
    engineRef.current = engine;
    engine.loadScenario(PRESET_SCENARIOS[0], true);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Restore the latest local draft before enabling autosave.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(MOTION_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { version?: number; scenario?: unknown };
        if (parsed.version === 1 && parsed.scenario) {
          const checked = validateMotionScenario(JSON.stringify(parsed.scenario));
          if (checked.ok) {
            setScenario(checked.scenario);
            setScriptText(JSON.stringify(checked.scenario, null, 2));
            engineRef.current?.loadScenario(checked.scenario, false);
            setDraftStatus("saved");
          } else {
            setDraftStatus("error");
          }
        }
      }
    } catch {
      setDraftStatus("error");
    } finally {
      setLocalReady(true);
    }
  }, []);

  // Debounced device-local autosave. Database saving remains an explicit action.
  useEffect(() => {
    if (!localReady) return;
    setDraftStatus("saving");
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          MOTION_DRAFT_KEY,
          JSON.stringify({ version: 1, savedAt: new Date().toISOString(), scenario }),
        );
        setDraftStatus("saved");
      } catch {
        setDraftStatus("error");
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [scenario, localReady]);

  const refreshSaved = useCallback(async () => {
    try {
      const res = await fetch("/api/motion-projects", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { projects: SavedProject[] };
        setSavedList(data.projects);
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void refreshSaved();
  }, [refreshSaved]);

  const applyScenario = useCallback(
    (next: MotionScenario, autoPlay = false, pushUndo = true) => {
      if (pushUndo) {
        setHistory((h) => [...h.slice(-19), scenario]);
      }
      setScenario(next);
      setScriptText(JSON.stringify(next, null, 2));
      setScriptError("");
      engineRef.current?.loadScenario(next, autoPlay);
    },
    [scenario],
  );

  const appendEvent = useCallback(
    (ev: MotionEvent, previewNow = true) => {
      const stamped: MotionEvent = {
        ...ev,
        id: ev.id ?? `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        t: Number(Math.min(scenario.duration - 0.1, Math.max(0, ev.t)).toFixed(2)),
      };
      if (previewNow) {
        engineRef.current?.previewLiveEvent(stamped);
      }
      if (!recordMode) return;
      const next: MotionScenario = {
        ...scenario,
        events: [...scenario.events, stamped].sort((a, b) => a.t - b.t),
      };
      setHistory((h) => [...h.slice(-19), scenario]);
      setScenario(next);
      setScriptText(JSON.stringify(next, null, 2));
    },
    [recordMode, scenario],
  );

  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setScenario(prev);
    setScriptText(JSON.stringify(prev, null, 2));
    engineRef.current?.loadScenario(prev, false);
    notify("تم التراجع خطوة.");
  };

  const selectedCast: CastMember | null =
    scenario.cast.find((c) => c.id === snap.selectedId) ?? null;

  // Stage pointer handlers: Orbit drag OR Tap to select / Tap ground to direct & record!
  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerRef.current = { down: true, x: e.clientX, y: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerRef.current.down) return;
    const dx = e.clientX - pointerRef.current.x;
    const dy = e.clientY - pointerRef.current.y;
    if (Math.hypot(dx, dy) > 5) {
      pointerRef.current.moved = true;
    }
    if (pointerRef.current.moved) {
      engineRef.current?.orbitDrag(dx, dy);
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
    }
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerRef.current.down) return;
    const wasDrag = pointerRef.current.moved;
    pointerRef.current.down = false;
    if (wasDrag || !engineRef.current) return;

    const hit = engineRef.current.pickAt(e.clientX, e.clientY);
    if (hit.castId) {
      engineRef.current.selectCast(hit.castId);
      const member = scenario.cast.find((c) => c.id === hit.castId);
      notify(`تم تحديد: ${member?.label ?? hit.castId}`);
      return;
    }

    if (hit.groundPoint && selectedCast) {
      const { x, z } = hit.groundPoint;
      const t = Number(snap.time.toFixed(2));
      if (touchTool === "fire") {
        const weapon: WeaponId =
          selectedCast.kind === "vehicle"
            ? VEHICLES[selectedCast.asset as VehicleAssetId].defaultWeapon
            : "rifle";
        appendEvent({
          t,
          type: "fire",
          actor: selectedCast.id,
          weapon,
          targetX: x,
          targetZ: z,
          dur: weapon === "rifle" ? 0.9 : 1.25,
        });
        notify(`إطلاق ${weapon === "rifle" ? "نار" : "صاروخ/قذيفة"} نحو (${x}, ${z}) وسُجّل!`);
      } else if (touchTool === "move") {
        if (selectedCast.kind === "character") {
          appendEvent({
            t,
            type: "move",
            actor: selectedCast.id,
            toX: x,
            toZ: z,
            speed: moveSpeed,
            dur: moveSpeed === "run" ? 2.0 : 3.0,
          });
          notify(
            `سيتحرك ${selectedCast.label ?? selectedCast.id} (${moveSpeed === "run" ? "ركض" : moveSpeed === "sneak" ? "تسلل" : "مشي"}) وسُجّل في السيناريو!`,
          );
        } else if (selectedCast.kind === "vehicle") {
          appendEvent({
            t,
            type: "vehicle_move",
            actor: selectedCast.id,
            toX: x,
            toZ: z,
            dur: 3.0,
          });
          notify(`تحركت الآلية ${selectedCast.label ?? selectedCast.id} وسُجّلت في السيناريو!`);
        }
      }
    }
  };

  const spawnAsset = (
    kind: "character" | "vehicle" | "prop",
    asset: CharacterAssetId | VehicleAssetId | PropAssetId,
  ) => {
    const count = scenario.cast.filter((c) => c.asset === asset).length + 1;
    const id = `${asset}_${count}`;
    const label =
      kind === "character"
        ? CHARACTERS[asset as CharacterAssetId].name
        : kind === "vehicle"
          ? VEHICLES[asset as VehicleAssetId].name
          : PROPS[asset as PropAssetId].name;
    const angle = scenario.cast.length * 1.1;
    const radius = kind === "vehicle" ? 5.5 : 2.6;
    const member: CastMember = {
      id,
      asset,
      kind,
      label: count > 1 ? `${label} ${count}` : label,
      x: Number((Math.cos(angle) * radius).toFixed(1)),
      y: kind === "vehicle" && VEHICLES[asset as VehicleAssetId].flying ? 5.2 : undefined,
      z: Number((Math.sin(angle) * radius).toFixed(1)),
      facing: 0,
      emotion: kind === "character" ? CHARACTERS[asset as CharacterAssetId].defaultEmotion : undefined,
    };
    const next: MotionScenario = {
      ...scenario,
      cast: [...scenario.cast, member],
    };
    applyScenario(next, false);
    window.setTimeout(() => engineRef.current?.selectCast(id), 80);
    setDrawer("none");
    notify(`أُضيف «${member.label}» إلى الخشبة — المس الأرض لتحريكه!`);
  };

  const triggerCharacterAnim = (anim: AnimClipId) => {
    if (!selectedCast || selectedCast.kind !== "character") return;
    appendEvent({
      t: snap.time,
      type: "action",
      actor: selectedCast.id,
      anim,
      dur: anim === "fall" ? 3.5 : anim === "punch" || anim === "kick" ? 1.0 : 2.0,
    });
    notify(`حركة: ${ANIMATIONS[anim].name} (مُسجّلة على الخط الزمني)`);
  };

  const triggerEmotion = (emotion: EmotionId) => {
    if (!selectedCast || selectedCast.kind !== "character") return;
    appendEvent({
      t: snap.time,
      type: "action",
      actor: selectedCast.id,
      anim: "idle",
      emotion,
      dur: 1.5,
    });
    notify(`تغيّر الشعور إلى: ${EMOTIONS[emotion].name}`);
  };

  const triggerCameraCue = (mode: CameraModeId) => {
    engineRef.current?.setCameraMode(mode, selectedCast?.id ?? scenario.cast[0]?.id ?? null);
    if (mode !== "free_orbit") {
      appendEvent(
        {
          t: snap.time,
          type: "camera",
          mode,
          target: selectedCast?.id ?? scenario.cast[0]?.id,
          dur: 3.5,
        },
        false,
      );
      notify(`كاميرا: ${CAMERA_MODES[mode].name} (مُسجّلة)`);
    }
  };

  const switchEnvironment = (env: EnvironmentId) => {
    applyScenario({ ...scenario, environment: env }, false);
    setDrawer("none");
    notify(`تغيّرت البيئة إلى: ${ENVIRONMENTS[env].name}`);
  };

  const triggerMusicCue = (track: MusicTrackId) => {
    appendEvent({
      t: snap.time,
      type: "music",
      track,
      volume: track === "silence" ? 0 : 0.48,
      fade: 1.2,
    });
    notify(`الصوت: ${MUSIC_TRACKS[track].name}`);
  };

  const triggerVfxCue = (effect: "explosion" | "glass_shatter" | "crate_smash") => {
    const pos = selectedCast
      ? engineRef.current?.getActorPosition(selectedCast.id) ?? { x: 0, z: 0 }
      : { x: 0, z: 0 };
    appendEvent({
      t: snap.time,
      type: "vfx",
      effect,
      x: Number((pos.x + 1.5).toFixed(1)),
      z: Number(pos.z.toFixed(1)),
    });
    notify(effect === "explosion" ? "انفجار سينمائي!" : "تحطم فيزيائي!");
  };

  const addCaptionCue = () => {
    const clean = captionInput.trim();
    if (!clean) return;
    appendEvent({
      t: snap.time,
      type: "caption",
      text: clean,
      dur: 3.0,
    });
    setCaptionInput("");
    notify("أُضيفت الترجمة للخط الزمني.");
  };

  const deleteEventAt = (idx: number) => {
    const next: MotionScenario = {
      ...scenario,
      events: scenario.events.filter((_, i) => i !== idx),
    };
    applyScenario(next, false);
    notify("حُذف الحدث من الخط الزمني.");
  };

  const handleApplyScript = () => {
    const res = validateMotionScenario(scriptText);
    if (!res.ok) {
      setScriptError(res.error);
      return;
    }
    setScriptError("");
    applyScenario(res.scenario, true);
    setDrawer("none");
    notify("تم تشغيل السيناريو البرمجي كاملًا!");
  };

  const handleSaveProject = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/motion-projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: projectId, scenario }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: number; error?: string };
      if (!res.ok || !data.ok) {
        if (res.status === 404) setProjectId(null);
        notify(data.error ?? "تعذّر الحفظ في قاعدة البيانات.");
      } else {
        setProjectId(data.id ?? null);
        notify("تم حفظ الفيلم في قاعدة البيانات بنجاح.");
        void refreshSaved();
      }
    } catch {
      notify("تعذّر الاتصال بالخادم.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (id: number) => {
    await fetch(`/api/motion-projects/${id}`, { method: "DELETE" });
    if (projectId === id) setProjectId(null);
    void refreshSaved();
    notify("حُذف المشروع المحفوظ.");
  };

  const handleExportVideo = async () => {
    if (!engineRef.current) return;
    if (snap.recordingVideo) {
      engineRef.current.cancelVideoExport();
      notify("أُلغي تسجيل الفيديو.");
      return;
    }
    notify("جارٍ تسجيل الفيلم كاملًا بالصورة والصوت…");
    try {
      const blob = await engineRef.current.recordScenarioVideo();
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      downloadBlob(blob, `RakanMotion-${scenario.title.replace(/\s+/g, "-")}.${ext}`);
      notify(`اكتمل التصدير (${(blob.size / 1048576).toFixed(1)} MB)!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "تعذّر تسجيل الفيديو.");
    }
  };

  const guideText = buildMotionDirectorGuide(JSON.stringify(PRESET_SCENARIOS[0], null, 2));

  const handleCopyGuide = async () => {
    try {
      await navigator.clipboard.writeText(guideText);
      setCopiedGuide(true);
      notify("نُسخ دليل المخرج كاملًا — ألصقه لأي ذكاء اصطناعي!");
      window.setTimeout(() => setCopiedGuide(false), 2000);
    } catch {
      notify("تعذّر النسخ التلقائي — استخدم زر التنزيل.");
    }
  };

  return (
    <main className="ms-shell" dir="rtl">
      {/* Top Cinema Header */}
      <header className="ms-header">
        <div className="ms-brand">
          <span className="ms-logo">
            <Clapperboard size={18} strokeWidth={2.2} />
          </span>
          <div>
            <strong className="latin">RAKAN MOTION</strong>
            <small>استوديو الحركة الحقيقية · v{MOTION_VERSION}</small>
          </div>
        </div>

        <div className="ms-header-actions">
          <span className={`ms-draft-indicator ${draftStatus}`} title="حالة المسودة المحلية">
            {draftStatus === "saving" || draftStatus === "loading" ? (
              <Loader2 size={12} className="ms-spin" />
            ) : draftStatus === "saved" ? (
              <CloudCheck size={13} />
            ) : (
              <Save size={12} />
            )}
            <span>
              {draftStatus === "loading"
                ? "استعادة"
                : draftStatus === "saving"
                  ? "يحفظ محليًا"
                  : draftStatus === "saved"
                    ? "محفوظ محليًا"
                    : "تعذّر الحفظ"}
            </span>
          </span>
          <button
            className="ms-pill"
            onClick={() => void handleSaveProject()}
            disabled={saving}
            title="حفظ في PostgreSQL"
          >
            {saving ? <Loader2 size={14} className="ms-spin" /> : <Save size={14} />}
            <span>حفظ</span>
          </button>
          <button
            className={`ms-pill ${snap.recordingVideo ? "ms-pill-danger" : "ms-pill-accent"}`}
            onClick={() => void handleExportVideo()}
          >
            <Video size={14} />
            <span>{snap.recordingVideo ? `${snap.exportProgress}%` : "فيديو"}</span>
          </button>
          <Link href="/studio" className="ms-pill ms-pill-subtle" title="الاستوديو السابق">
            <span>2D</span>
          </Link>
        </div>
      </header>

      {/* Main 3D Real-Motion Stage */}
      <section className="ms-stage-wrap">
        {webglError ? (
          <div className="ms-fatal">
            <p>{webglError}</p>
          </div>
        ) : (
          <div
            ref={stageRef}
            className={`ms-canvas-host tool-${touchTool}`}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onWheel={(e) => engineRef.current?.orbitZoom(e.deltaY)}
          />
        )}

        {/* Top Floating HUD */}
        <div className="ms-hud-top">
          <div className="ms-hud-badge">
            <span className={`ms-dot ${snap.playing ? "live" : ""}`} />
            <strong>{scenario.title}</strong>
          </div>
          <div className="ms-hud-pills">
            <button
              className={`ms-hud-chip ${recordMode ? "rec-on" : ""}`}
              onClick={() => setRecordMode((r) => !r)}
              title="تسجيل لمساتك كسيناريو تلقائيًا"
            >
              <i>●</i> {recordMode ? "تسجيل السيناريو" : "معاينة فقط"}
            </button>
            <span className="ms-hud-chip latin">
              <Camera size={11} /> {CAMERA_MODES[snap.cameraMode]?.name}
            </span>
          </div>
        </div>

        {/* Left Floating Touch-Tool Switcher */}
        <div className="ms-tool-rail" aria-label="أدوات اللمس">
          <button
            className={touchTool === "move" ? "active" : ""}
            onClick={() => setTouchTool("move")}
            title="المس الأرض لتحريك الشخصية أو الآلية"
          >
            <Hand size={16} />
            <span>توجيه</span>
          </button>
          <button
            className={touchTool === "fire" ? "active fire" : ""}
            onClick={() => setTouchTool("fire")}
            title="المس الهدف لإطلاق النار أو الصواريخ"
          >
            <Crosshair size={16} />
            <span>إطلاق</span>
          </button>
          <button
            className={touchTool === "orbit" ? "active" : ""}
            onClick={() => setTouchTool("orbit")}
            title="تدوير الكاميرا باللمس"
          >
            <Camera size={16} />
            <span>كاميرا</span>
          </button>
          <button onClick={undo} disabled={history.length === 0} title="تراجع">
            <Undo2 size={16} />
            <span>تراجع</span>
          </button>
        </div>

        {/* Cast Quick-Select Strip (Top-Right / Floating) */}
        <div className="ms-cast-strip">
          {scenario.cast
            .filter((c) => c.kind !== "prop")
            .map((member) => (
              <button
                key={member.id}
                className={`ms-cast-pill ${snap.selectedId === member.id ? "selected" : ""}`}
                onClick={() => engineRef.current?.selectCast(member.id)}
              >
                {member.label ?? member.id}
              </button>
            ))}
        </div>

        {/* Subtitle Overlay */}
        {snap.caption ? (
          <div className="ms-subtitle">
            <p>{snap.caption}</p>
          </div>
        ) : null}

        {/* Toast Notification */}
        {toast ? (
          <div className="ms-toast" role="status">
            <Sparkles size={14} />
            <span>{toast}</span>
          </div>
        ) : null}

        {/* Selected Actor/Vehicle Live Action Dock */}
        {selectedCast && drawer === "none" ? (
          <div className="ms-action-dock">
            <div className="ms-dock-head">
              <span>
                <strong>{selectedCast.label ?? selectedCast.id}</strong>
                <small>
                  {touchTool === "fire"
                    ? " · المس هدفًا على الأرض للإطلاق!"
                    : " · المس الأرض لتحريكه أو اختر حركة:"}
                </small>
              </span>
              <button
                className="ms-icon-xs"
                onClick={() => engineRef.current?.selectCast(null)}
                aria-label="إلغاء التحديد"
              >
                <X size={14} />
              </button>
            </div>

            {selectedCast.kind === "character" ? (
              <>
                <div className="ms-chip-row">
                  {(["walk", "run", "sneak"] as const).map((spd) => (
                    <button
                      key={spd}
                      className={`ms-chip ${moveSpeed === spd ? "ms-chip-accent" : ""}`}
                      onClick={() => {
                        setMoveSpeed(spd);
                        setTouchTool("move");
                      }}
                    >
                      {spd === "walk" ? "مشي" : spd === "run" ? "ركض" : "تسلل"}
                    </button>
                  ))}
                  <span className="ms-sep" />
                  {(
                    [
                      "punch",
                      "kick",
                      "aim",
                      "fire",
                      "point",
                      "talk",
                      "crouch",
                      "salute",
                      "wave",
                      "hit",
                      "fall",
                      "celebrate",
                    ] as AnimClipId[]
                  ).map((anim) => (
                    <button
                      key={anim}
                      className="ms-chip"
                      onClick={() => triggerCharacterAnim(anim)}
                    >
                      {ANIMATIONS[anim].name}
                    </button>
                  ))}
                </div>
                <div className="ms-chip-row">
                  <span className="ms-mini-lbl">المشاعر:</span>
                  {(Object.keys(EMOTIONS) as EmotionId[]).map((em) => (
                    <button
                      key={em}
                      className="ms-chip ms-chip-soft"
                      onClick={() => triggerEmotion(em)}
                    >
                      {EMOTIONS[em].name}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="ms-chip-row">
                <button
                  className="ms-chip ms-chip-danger"
                  onClick={() => {
                    appendEvent({
                      t: snap.time,
                      type: "fire",
                      actor: selectedCast.id,
                      weapon: VEHICLES[selectedCast.asset as VehicleAssetId].defaultWeapon,
                      targetX: 0,
                      targetZ: 0,
                      dur: 1.25,
                    });
                    notify("تم الإطلاق نحو مركز المشهد!");
                  }}
                >
                  <Flame size={13} /> أطلق الآن
                </button>
                <button
                  className="ms-chip ms-chip-accent"
                  onClick={() => {
                    setTouchTool("fire");
                    notify("المس أي نقطة على الأرض لإطلاق الصاروخ نحوها!");
                  }}
                >
                  <Crosshair size={13} /> حدّد هدف الإطلاق باللمس
                </button>
                <button
                  className="ms-chip"
                  onClick={() => triggerCameraCue("dolly_track")}
                >
                  تتبّع الآلية بالكاميرا
                </button>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Interactive Timeline & Transport Controls */}
      <section className="ms-timeline">
        <div className="ms-transport">
          <div className="ms-play-group">
            <button
              className="ms-play-btn"
              onClick={() =>
                snap.playing ? engineRef.current?.pause() : engineRef.current?.play()
              }
              aria-label={snap.playing ? "إيقاف مؤقت" : "تشغيل المشهد"}
            >
              {snap.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
            <button
              className="ms-round-btn"
              onClick={() => engineRef.current?.restart()}
              aria-label="إعادة من البداية"
              title="إعادة المشهد"
            >
              <RotateCcw size={15} />
            </button>
            <button
              className="ms-round-btn"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                engineRef.current?.audio.setMuted(next);
              }}
              aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button
              className="ms-speed-btn latin"
              onClick={() => {
                const rates = [0.5, 1, 1.5];
                const next = rates[(rates.indexOf(speedRate) + 1) % rates.length];
                setSpeedRate(next);
                engineRef.current?.setSpeed(next);
              }}
            >
              {speedRate}x
            </button>
          </div>

          <div className="ms-time-readout latin" dir="ltr">
            <strong>{snap.time.toFixed(1)}s</strong>
            <span>/</span>
            <small>{snap.duration.toFixed(1)}s</small>
          </div>
        </div>

        {/* Scrubbable Multi-Track Cue Bar */}
        <div className="ms-scrub-wrap">
          <div className="ms-track-markers" aria-hidden="true">
            {scenario.events.map((ev, i) => (
              <span
                key={ev.id ?? i}
                className="ms-marker"
                style={{
                  left: `${(ev.t / Math.max(1, scenario.duration)) * 100}%`,
                  background: eventColor(ev),
                }}
              />
            ))}
          </div>
          <input
            type="range"
            className="ms-range"
            dir="ltr"
            aria-label="شريط الزمن"
            min={0}
            max={scenario.duration}
            step={0.1}
            value={snap.time}
            onChange={(e) => engineRef.current?.seek(Number(e.target.value))}
          />
        </div>

        {/* Quick Camera Strip */}
        <div className="ms-cam-strip">
          {(
            [
              "establishing",
              "follow_smooth",
              "close_up",
              "over_shoulder",
              "low_hero",
              "crane_rise",
              "orbit_dramatic",
              "handheld_action",
              "top_tactical",
              "dolly_track",
              "dutch_tension",
              "free_orbit",
            ] as CameraModeId[]
          ).map((mode) => (
            <button
              key={mode}
              className={`ms-cam-chip ${snap.cameraMode === mode ? "active" : ""}`}
              onClick={() => triggerCameraCue(mode)}
            >
              {CAMERA_MODES[mode].name}
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Navigation Bar */}
      <nav className="ms-nav" aria-label="أقسام الاستوديو">
        <button
          className={drawer === "none" ? "active" : ""}
          onClick={() => setDrawer("none")}
        >
          <Clapperboard size={18} />
          <span>المسرح</span>
        </button>
        <button
          className={drawer === "library" ? "active" : ""}
          onClick={() => setDrawer(drawer === "library" ? "none" : "library")}
        >
          <Layers size={18} />
          <span>المكتبة</span>
        </button>
        <button
          className={drawer === "presets" ? "active" : ""}
          onClick={() => setDrawer(drawer === "presets" ? "none" : "presets")}
        >
          <Film size={18} />
          <span>مشاهد جاهزة</span>
        </button>
        <button
          className={drawer === "script" ? "active" : ""}
          onClick={() => setDrawer(drawer === "script" ? "none" : "script")}
        >
          <Code2 size={18} />
          <span>السيناريو</span>
        </button>
        <button
          className={drawer === "guide" ? "active" : ""}
          onClick={() => setDrawer(drawer === "guide" ? "none" : "guide")}
        >
          <BookOpen size={18} />
          <span>دليل المخرج</span>
        </button>
      </nav>

      {/* Slide-Up Mobile / Desktop Drawers */}
      {drawer !== "none" ? (
        <div className="ms-drawer-backdrop" onClick={() => setDrawer("none")}>
          <section
            className="ms-drawer"
            onClick={(e) => e.stopPropagation()}
            aria-label="لوحة الاستوديو"
          >
            <header className="ms-drawer-head">
              <h2>
                {drawer === "library"
                  ? "المكتبة الواسعة (أضف للمشهد فورًا)"
                  : drawer === "presets"
                    ? "مشاهد جاهزة ومؤثرات فورية"
                    : drawer === "script"
                      ? "محرر السيناريو البرمجي والمشاريع"
                      : "دليل المخرج الموازي للذكاء الاصطناعي"}
              </h2>
              <button
                className="ms-round-btn"
                onClick={() => setDrawer("none")}
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </header>

            <div className="ms-drawer-body">
              {drawer === "library" ? (
                <>
                  <div className="ms-subtabs">
                    {(
                      [
                        ["characters", "الشخصيات (8)"],
                        ["vehicles", "الآليات والطائرات (6)"],
                        ["envs", "البيئات (6)"],
                        ["props", "أجسام قابلة للتدمير (3)"],
                        ["cameras", "الكاميرات (12)"],
                        ["music", "الصوت والموسيقى (6)"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={libCat === id ? "active" : ""}
                        onClick={() => setLibCat(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {libCat === "characters" ? (
                    <div className="ms-card-grid">
                      {Object.values(CHARACTERS).map((ch) => (
                        <article key={ch.id} className="ms-card">
                          <div className="ms-card-top">
                            <span
                              className="ms-swatch"
                              style={{ background: `#${ch.accent.toString(16).padStart(6, "0")}` }}
                            />
                            <div>
                              <h3>{ch.name}</h3>
                              <small>{ch.role}</small>
                            </div>
                            <code className="latin">{ch.id}</code>
                          </div>
                          <p>{ch.sidecar}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => spawnAsset("character", ch.id)}
                          >
                            <Plus size={14} /> إضافة للمسرح
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {libCat === "vehicles" ? (
                    <div className="ms-card-grid">
                      {Object.values(VEHICLES).map((vh) => (
                        <article key={vh.id} className="ms-card">
                          <div className="ms-card-top">
                            <div>
                              <h3>{vh.name}</h3>
                              <small>{vh.role}</small>
                            </div>
                            <code className="latin">{vh.id}</code>
                          </div>
                          <p>{vh.sidecar}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => spawnAsset("vehicle", vh.id)}
                          >
                            <Plus size={14} /> إنزال الآلية
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {libCat === "envs" ? (
                    <div className="ms-card-grid">
                      {Object.values(ENVIRONMENTS).map((env) => (
                        <article
                          key={env.id}
                          className={`ms-card ${scenario.environment === env.id ? "active-card" : ""}`}
                        >
                          <div className="ms-card-top">
                            <div>
                              <h3>{env.name}</h3>
                              <small>{env.mood}</small>
                            </div>
                            <code className="latin">{env.id}</code>
                          </div>
                          <p>{env.desc}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => switchEnvironment(env.id)}
                          >
                            {scenario.environment === env.id ? "البيئة الحالية" : "تفعيل البيئة"}
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {libCat === "props" ? (
                    <div className="ms-card-grid">
                      {Object.values(PROPS).map((pr) => (
                        <article key={pr.id} className="ms-card">
                          <div className="ms-card-top">
                            <h3>{pr.name}</h3>
                            <code className="latin">{pr.id}</code>
                          </div>
                          <p>{pr.sidecar}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => spawnAsset("prop", pr.id)}
                          >
                            <Plus size={14} /> وضع في المشهد
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {libCat === "cameras" ? (
                    <div className="ms-card-grid">
                      {Object.values(CAMERA_MODES).map((cm) => (
                        <article key={cm.id} className="ms-card">
                          <div className="ms-card-top">
                            <h3>{cm.name}</h3>
                            <code className="latin">{cm.id}</code>
                          </div>
                          <p>{cm.desc}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => {
                              triggerCameraCue(cm.id);
                              setDrawer("none");
                            }}
                          >
                            <Camera size={14} /> تسجيل لقطة الكاميرا
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {libCat === "music" ? (
                    <div className="ms-card-grid">
                      {Object.values(MUSIC_TRACKS).map((m) => (
                        <article key={m.id} className="ms-card">
                          <div className="ms-card-top">
                            <h3>{m.name}</h3>
                            <code className="latin">{m.id}</code>
                          </div>
                          <p>{m.sidecar}</p>
                          <button
                            className="ms-btn-primary"
                            onClick={() => {
                              triggerMusicCue(m.id);
                              setDrawer("none");
                            }}
                          >
                            <Music size={14} /> تفعيل عند {snap.time.toFixed(1)}ث
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : null}

              {drawer === "presets" ? (
                <div className="ms-stack">
                  <div className="ms-card-grid">
                    {PRESET_SCENARIOS.map((preset) => (
                      <article key={preset.title} className="ms-card">
                        <div className="ms-card-top">
                          <div>
                            <h3>{preset.title}</h3>
                            <small>
                              {ENVIRONMENTS[preset.environment].name} · {preset.duration}ث ·{" "}
                              {preset.events.length} حدث
                            </small>
                          </div>
                        </div>
                        <button
                          className="ms-btn-primary"
                          onClick={() => {
                            setProjectId(null);
                            applyScenario(preset, true);
                            setDrawer("none");
                            notify(`تشغيل: ${preset.title}`);
                          }}
                        >
                          <Play size={14} /> تشغيل المشهد الآن
                        </button>
                      </article>
                    ))}
                  </div>

                  <div className="ms-box">
                    <h3>مؤثرات وترجمة فورية عند التوقيت الحالي ({snap.time.toFixed(1)}ث)</h3>
                    <div className="ms-btn-row">
                      <button
                        className="ms-btn-danger"
                        onClick={() => {
                          triggerVfxCue("explosion");
                          setDrawer("none");
                        }}
                      >
                        <Flame size={14} /> تفجير الآن
                      </button>
                      <button
                        className="ms-btn-outline"
                        onClick={() => {
                          triggerVfxCue("glass_shatter");
                          setDrawer("none");
                        }}
                      >
                        تهشيم زجاج
                      </button>
                      <button
                        className="ms-btn-outline"
                        onClick={() => {
                          triggerVfxCue("crate_smash");
                          setDrawer("none");
                        }}
                      >
                        تحطيم صناديق
                      </button>
                    </div>
                    <div className="ms-inline-form">
                      <input
                        value={captionInput}
                        onChange={(e) => setCaptionInput(e.target.value)}
                        placeholder="أضف نص ترجمة أو حوار يظهر على الشاشة…"
                        maxLength={120}
                      />
                      <button className="ms-btn-primary" onClick={addCaptionCue}>
                        إضافة
                      </button>
                    </div>
                  </div>

                  <div className="ms-box">
                    <h3>الأحداث المسجّلة على الخط الزمني ({scenario.events.length})</h3>
                    <div className="ms-event-list">
                      {scenario.events.map((ev, idx) => (
                        <div key={ev.id ?? idx} className="ms-event-row">
                          <button
                            className="ms-event-jump"
                            onClick={() => {
                              engineRef.current?.seek(ev.t);
                              setDrawer("none");
                            }}
                          >
                            <i style={{ background: eventColor(ev) }} />
                            <code className="latin">{ev.t.toFixed(1)}s</code>
                            <span>{eventSummary(ev)}</span>
                          </button>
                          <button
                            className="ms-icon-xs danger"
                            onClick={() => deleteEventAt(idx)}
                            aria-label="حذف الحدث"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {drawer === "script" ? (
                <div className="ms-stack">
                  <p className="ms-hint">
                    ألصق هنا السيناريو الذي كتبه أي نموذج ذكاء اصطناعي وفق «دليل المخرج»، واضغط
                    «تشغيل السيناريو» لتتحرك الشخصيات والآليات والكاميرات فورًا.
                  </p>
                  <div className="ms-btn-row">
                    <button className="ms-btn-primary" onClick={handleApplyScript}>
                      <Play size={14} /> تشغيل السيناريو الآن
                    </button>
                    <button
                      className="ms-btn-outline"
                      onClick={() => void handleSaveProject()}
                      disabled={saving}
                    >
                      <Save size={14} /> حفظ في القاعدة
                    </button>
                    <button
                      className="ms-btn-outline"
                      onClick={() =>
                        downloadBlob(
                          new Blob([scriptText], { type: "application/json" }),
                          `RakanMotion-${scenario.title}.json`,
                        )
                      }
                    >
                      <Download size={14} /> تنزيل JSON
                    </button>
                  </div>
                  {scriptError ? (
                    <p className="ms-error" role="alert">
                      {scriptError}
                    </p>
                  ) : null}
                  <textarea
                    className="ms-code"
                    dir="ltr"
                    spellCheck={false}
                    value={scriptText}
                    onChange={(e) => {
                      setScriptText(e.target.value);
                      setScriptError("");
                    }}
                    aria-label="كود السيناريو JSON"
                  />

                  <div className="ms-box">
                    <h3>
                      <FolderOpen size={15} /> المشاريع المحفوظة في PostgreSQL ({savedList.length})
                    </h3>
                    {savedList.length === 0 ? (
                      <p className="ms-hint">لم تحفظ أي مشروع بعد. اضغط «حفظ في القاعدة».</p>
                    ) : (
                      <div className="ms-event-list">
                        {savedList.map((proj) => (
                          <div key={proj.id} className="ms-event-row">
                            <button
                              className="ms-event-jump"
                              onClick={() => {
                                const parsed = validateMotionScenario(proj.scenario);
                                if (parsed.ok) {
                                  setProjectId(proj.id);
                                  applyScenario(parsed.scenario, true);
                                  setDrawer("none");
                                  notify(`فُتح المشروع: ${proj.title}`);
                                }
                              }}
                            >
                              <strong>{proj.title}</strong>
                              <small>{new Date(proj.updatedAt).toLocaleString("ar")}</small>
                            </button>
                            <button
                              className="ms-icon-xs danger"
                              onClick={() => void handleDeleteSaved(proj.id)}
                              aria-label="حذف المشروع"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {drawer === "guide" ? (
                <div className="ms-stack">
                  <p className="ms-hint">
                    هذا هو <strong>دليل المخرج الموازي</strong>: أرسله لأي نموذج ذكاء اصطناعي
                    واطلب منه قصة أو مشهدًا، فيعيد لك ملف JSON متسلسل التوقيت يعمل هنا بضغطة واحدة
                    دون أن يقرأ شفرة المحرك.
                  </p>
                  <div className="ms-btn-row">
                    <button className="ms-btn-primary" onClick={() => void handleCopyGuide()}>
                      {copiedGuide ? <Check size={14} /> : <Copy size={14} />}
                      {copiedGuide ? "تم النسخ!" : "انسخ الدليل كاملًا"}
                    </button>
                    <button
                      className="ms-btn-outline"
                      onClick={() =>
                        downloadBlob(
                          new Blob([guideText], { type: "text/markdown;charset=utf-8" }),
                          "RakanMotion-DirectorGuide-v4.md",
                        )
                      }
                    >
                      <Download size={14} /> تنزيل الدليل .MD
                    </button>
                    <Link href="/read" className="ms-btn-outline">
                      غرفة الدستور
                    </Link>
                  </div>
                  <pre className="ms-guide-pre">{guideText}</pre>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
