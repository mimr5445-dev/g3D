"use client";

import React, { useState } from "react";
import {
  Camera,
  Copy,
  ClipboardPaste,
  KeyRound,
  Lightbulb,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
} from "lucide-react";
import {
  ASSET_CATALOG,
  CAMERA_PRESETS_LIST,
  CHARACTER_ACTIONS,
  FACIAL_EXPRESSIONS,
} from "@/studio/assetCatalog";
import {
  focalLengthToFov,
  getPresetCameraDefaults,
} from "@/studio/cameraSystem";
import {
  buildLightsForPreset,
  createLightSource,
  kelvinToHex,
  LIGHTING_PRESETS,
} from "@/studio/lightingSystem";
import {
  CameraShotPreset,
  CharacterAction,
  CharacterRigPose,
  EasingType,
  FacialExpression,
  LightingPresetId,
  LightType,
  SceneEntity,
  StudioProject,
  StudioShot,
  TimelineClip,
} from "@/studio/types";

interface RightInspectorPanelProps {
  project: StudioProject;
  activeShot: StudioShot;
  currentTime: number;
  selectedEntity: SceneEntity | null;
  selectedClip: TimelineClip | null;
  hasCopiedShotSettings: boolean;
  onUpdateEntity: (id: string, updater: (e: SceneEntity) => SceneEntity) => void;
  onDeleteEntity: (id: string) => void;
  onUpdateActiveShot: (updater: (s: StudioShot) => StudioShot) => void;
  onCopyShotSettings: () => void;
  onPasteShotSettings: () => void;
  onApplyShotSettingsToAll: () => void;
  onResetShotSettings: () => void;
  onUpdateEnvironment: (
    updater: (env: StudioProject["environment"]) => StudioProject["environment"]
  ) => void;
  onUpdateClip: (id: string, updater: (c: TimelineClip) => TimelineClip) => void;
  onAddAnimationClipForEntity: (entity: SceneEntity, action: CharacterAction) => void;
  onOpenCompositingStudio: () => void;
}

const DEFAULT_RIG_POSE: CharacterRigPose = {
  headYaw: 0,
  headPitch: 0,
  spineLean: 0,
  leftArmPitch: 0,
  rightArmPitch: 0,
  armSpread: 0,
  kneeBend: 0,
};

export function RightInspectorPanel({
  project,
  activeShot,
  currentTime,
  selectedEntity,
  selectedClip,
  hasCopiedShotSettings,
  onUpdateEntity,
  onDeleteEntity,
  onUpdateActiveShot,
  onCopyShotSettings,
  onPasteShotSettings,
  onApplyShotSettingsToAll,
  onResetShotSettings,
  onUpdateEnvironment,
  onUpdateClip,
  onAddAnimationClipForEntity,
  onOpenCompositingStudio,
}: RightInspectorPanelProps) {
  const [tab, setTab] = useState<"entity" | "camera" | "lighting" | "scene">(
    "entity"
  );

  const materials = ASSET_CATALOG.filter((a) => a.category === "materials");
  const shotLocalTime = Math.max(0, currentTime - activeShot.startTime);

  const addEntityKeyframeNow = (ent: SceneEntity) => {
    onUpdateEntity(ent.id, (prev) => {
      const kf = {
        id: `kf_${Date.now().toString(36)}`,
        time: Math.round(currentTime * 10) / 10,
        position: { ...prev.position },
        rotationY: prev.rotation.y,
        action: prev.characterAction,
        easing: "cinematic" as EasingType,
      };
      const filtered = prev.keyframes.filter(
        (k) => Math.abs(k.time - kf.time) > 0.15
      );
      return {
        ...prev,
        keyframes: [...filtered, kf].sort((a, b) => a.time - b.time),
      };
    });
  };

  const addCameraKeyframeNow = () => {
    onUpdateActiveShot((sh) => {
      const kf = {
        id: `ckf_${Date.now().toString(36)}`,
        timeOffset: Math.round(shotLocalTime * 10) / 10,
        position: { ...sh.camera.position },
        target: { ...sh.camera.target },
        focalLength: sh.camera.focalLength,
        roll: sh.camera.rotation.z || 0,
        easing: "cinematic" as EasingType,
      };
      const others = sh.camera.keyframes.filter(
        (k) => Math.abs(k.timeOffset - kf.timeOffset) > 0.15
      );
      return {
        ...sh,
        camera: {
          ...sh.camera,
          keyframes: [...others, kf].sort((a, b) => a.timeOffset - b.timeOffset),
        },
      };
    });
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#232c3d] bg-[#10151f] text-xs text-slate-200 select-none">
      {/* Inspector Mode Tabs */}
      <div className="grid grid-cols-4 border-b border-[#232c3d] bg-[#0c1018] p-1 gap-1">
        <button
          onClick={() => setTab("entity")}
          className={`flex flex-col items-center gap-0.5 rounded py-1.5 text-[10px] transition ${
            tab === "entity"
              ? "bg-amber-500/15 border border-amber-500/45 text-amber-300 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>العنصر</span>
        </button>
        <button
          onClick={() => setTab("camera")}
          className={`flex flex-col items-center gap-0.5 rounded py-1.5 text-[10px] transition ${
            tab === "camera"
              ? "bg-amber-500/15 border border-amber-500/45 text-amber-300 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          <span>الكاميرا</span>
        </button>
        <button
          onClick={() => setTab("lighting")}
          className={`flex flex-col items-center gap-0.5 rounded py-1.5 text-[10px] transition ${
            tab === "lighting"
              ? "bg-amber-500/15 border border-amber-500/45 text-amber-300 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span>الإضاءة</span>
        </button>
        <button
          onClick={() => setTab("scene")}
          className={`flex flex-col items-center gap-0.5 rounded py-1.5 text-[10px] transition ${
            tab === "scene"
              ? "bg-amber-500/15 border border-amber-500/45 text-amber-300 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>البيئة/المقطع</span>
        </button>
      </div>

      {/* Active Shot Isolation Toolbar */}
      <div className="border-b border-[#20293a] bg-[#131a26] px-2.5 py-1.5 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-amber-300 truncate">
            اللقطة النشطة: {activeShot.name}
          </span>
          <button
            onClick={onOpenCompositingStudio}
            className="rounded bg-purple-500/20 border border-purple-500/40 px-1.5 py-0.5 text-[10px] text-purple-300 hover:bg-purple-500/30"
          >
            التلوين والطبقات
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1 text-[10px]">
          <button
            onClick={onCopyShotSettings}
            className="flex items-center justify-center gap-1 rounded border border-[#2a364d] bg-[#172030] py-1 hover:border-amber-500/50"
            title="نسخ إعدادات المعالجة والإضاءة والكاميرا من اللقطة الحالية"
          >
            <Copy className="h-3 w-3 text-amber-400" />
            <span>نسخ</span>
          </button>
          <button
            onClick={onPasteShotSettings}
            disabled={!hasCopiedShotSettings}
            className="flex items-center justify-center gap-1 rounded border border-[#2a364d] bg-[#172030] py-1 disabled:opacity-35 hover:border-sky-500/50"
            title="لصق الإعدادات المنسوخة على اللقطة الحالية فقط"
          >
            <ClipboardPaste className="h-3 w-3 text-sky-400" />
            <span>لصق</span>
          </button>
          <button
            onClick={onApplyShotSettingsToAll}
            className="flex items-center justify-center gap-1 rounded border border-[#2a364d] bg-[#172030] py-1 hover:border-emerald-500/50"
            title="تطبيق إعدادات الإضاءة والتلوين الحالية على جميع اللقطات"
          >
            <Sparkles className="h-3 w-3 text-emerald-400" />
            <span>تعميم</span>
          </button>
          <button
            onClick={onResetShotSettings}
            className="flex items-center justify-center gap-1 rounded border border-[#2a364d] bg-[#172030] py-1 hover:border-rose-500/50"
            title="إعادة إعدادات هذه اللقطة للوضع الافتراضي"
          >
            <RotateCcw className="h-3 w-3 text-rose-400" />
            <span>افتراضي</span>
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ==================== TAB 1: SELECTED ENTITY ==================== */}
        {tab === "entity" && (
          <>
            {!selectedEntity ? (
              <div className="rounded border border-dashed border-[#2a364d] bg-[#131a26] p-4 text-center space-y-2">
                <p className="text-slate-300 font-semibold">
                  لم يتم تحديد عنصر في المسرح
                </p>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  انقر على أي شخصية أو مركبة أو عنصر داخل المشهد ثلاثي الأبعاد لتعديل هيكله العظمي أو حركته أو خاماته، أو انتقل إلى تبويب الكاميرا والإضاءة.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Entity Header */}
                <div className="flex items-center justify-between rounded border border-[#263145] bg-[#141c29] p-2">
                  <input
                    value={selectedEntity.name}
                    onChange={(e) =>
                      onUpdateEntity(selectedEntity.id, (prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    className="bg-transparent font-bold text-amber-300 outline-none w-full"
                  />
                  <button
                    onClick={() => onDeleteEntity(selectedEntity.id)}
                    className="rounded p-1 text-rose-400 hover:bg-rose-500/20"
                    title="حذف العنصر"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Transform Position / Rotation / Scale */}
                <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">
                      الموقع والاتجاه والحجم (Transform)
                    </span>
                    <button
                      onClick={() => addEntityKeyframeNow(selectedEntity)}
                      className="flex items-center gap-1 rounded bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/30"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>+ Keyframe هنا</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(["x", "y", "z"] as const).map((axis) => (
                      <label key={axis} className="block">
                        <span className="font-mono text-[10px] text-slate-400 uppercase">
                          Pos {axis}
                        </span>
                        <input
                          type="number"
                          step={0.5}
                          value={selectedEntity.position[axis]}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              position: { ...prev.position, [axis]: val },
                            }));
                          }}
                          className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-1 font-mono text-xs text-slate-100"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        زاوية الاتجاه (Yaw °)
                      </span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedEntity.rotation.y}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            rotation: { ...prev.rotation, y: val },
                          }));
                        }}
                        className="w-full accent-amber-500"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        المقياس (Scale: {selectedEntity.scale.x.toFixed(1)}x)
                      </span>
                      <input
                        type="range"
                        min={0.3}
                        max={3.5}
                        step={0.1}
                        value={selectedEntity.scale.x}
                        onChange={(e) => {
                          const s = parseFloat(e.target.value);
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            scale: { x: s, y: s, z: s },
                          }));
                        }}
                        className="w-full accent-amber-500"
                      />
                    </label>
                  </div>

                  {/* Motion Keyframes List */}
                  {selectedEntity.keyframes.length > 0 && (
                    <div className="border-t border-[#222b3c] pt-1.5 space-y-1">
                      <div className="text-[10px] text-amber-300 font-semibold">
                        نقاط الحركة الزمنية ({selectedEntity.keyframes.length}):
                      </div>
                      {selectedEntity.keyframes.map((kf) => (
                        <div
                          key={kf.id}
                          className="flex items-center justify-between rounded bg-[#0c1018] px-2 py-1 text-[10px] font-mono"
                        >
                          <span>
                            {kf.time.toFixed(1)}s → ({kf.position.x.toFixed(1)},{" "}
                            {kf.position.z.toFixed(1)})
                          </span>
                          <button
                            onClick={() =>
                              onUpdateEntity(selectedEntity.id, (prev) => ({
                                ...prev,
                                keyframes: prev.keyframes.filter(
                                  (x) => x.id !== kf.id
                                ),
                              }))
                            }
                            className="text-rose-400 hover:underline"
                          >
                            حذف
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* CHARACTER RIGGING & EXPRESSIONS */}
                {selectedEntity.kind === "character" && (
                  <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2.5">
                    <div className="font-semibold text-amber-300">
                      نظام تحريك الشخصية والهيكل العظمي (Rigging)
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[10px] text-slate-400">
                        الحركة الأساسية (Skeletal Action)
                      </span>
                      <select
                        value={selectedEntity.characterAction || "idle"}
                        onChange={(e) => {
                          const act = e.target.value as CharacterAction;
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            characterAction: act,
                          }));
                        }}
                        className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5 text-xs text-slate-100"
                      >
                        {CHARACTER_ACTIONS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.labelAr}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      onClick={() =>
                        onAddAnimationClipForEntity(
                          selectedEntity,
                          selectedEntity.characterAction || "walk"
                        )
                      }
                      className="w-full rounded border border-amber-500/40 bg-amber-500/15 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                    >
                      + ربط الحركة الحالية بالخط الزمني
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-400">
                          تعبير الوجه
                        </span>
                        <select
                          value={selectedEntity.expression || "neutral"}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              expression: e.target.value as FacialExpression,
                            }))
                          }
                          className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                        >
                          {FACIAL_EXPRESSIONS.map((ex) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.labelAr}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[10px] text-slate-400">
                          الأداة باليد
                        </span>
                        <select
                          value={selectedEntity.equippedProp || "none"}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              equippedProp: e.target
                                .value as SceneEntity["equippedProp"],
                            }))
                          }
                          className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                        >
                          <option value="none">بدون أداة</option>
                          <option value="rifle">بندقية تكتيكية</option>
                          <option value="tablet">جهاز لوحي</option>
                          <option value="sword">سيف تاريخي</option>
                          <option value="medkit">حقيبة إسعاف</option>
                          <option value="radio">جهاز لاسلكي</option>
                          <option value="flag">راية</option>
                        </select>
                      </label>
                    </div>

                    {/* Fine Skeletal Joint Pose Sliders */}
                    <div className="border-t border-[#222b3c] pt-2 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-slate-300">
                          تعديل المفاصل الدقيق (Bone Joints)
                        </span>
                        <button
                          onClick={() =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              rigPose: { ...DEFAULT_RIG_POSE },
                            }))
                          }
                          className="text-[10px] text-slate-400 hover:text-amber-300"
                        >
                          تصفير المفاصل
                        </button>
                      </div>
                      {(
                        [
                          ["headYaw", "التفات الرأس"],
                          ["headPitch", "إمالة الرأس"],
                          ["spineLean", "انحناء الجذع"],
                          ["rightArmPitch", "رفع الذراع اليمنى"],
                          ["leftArmPitch", "رفع الذراع اليسرى"],
                        ] as const
                      ).map(([key, label]) => {
                        const pose = selectedEntity.rigPose || DEFAULT_RIG_POSE;
                        return (
                          <div key={key} className="flex items-center gap-2">
                            <span className="w-28 text-[10px] text-slate-400">
                              {label}
                            </span>
                            <input
                              type="range"
                              min={-75}
                              max={75}
                              value={pose[key]}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                onUpdateEntity(selectedEntity.id, (prev) => ({
                                  ...prev,
                                  rigPose: {
                                    ...(prev.rigPose || DEFAULT_RIG_POSE),
                                    [key]: v,
                                  },
                                }));
                              }}
                              className="flex-1 accent-amber-500"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* VEHICLE & AIRCRAFT CONTROLS */}
                {(selectedEntity.kind === "vehicle" ||
                  selectedEntity.kind === "aircraft") && (
                  <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
                    <div className="font-semibold text-emerald-300">
                      تحكم الحركة الميكانيكية للمركبة / الطائرة
                    </div>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        السرعة المستمرة (متر/ثانية:{" "}
                        {(selectedEntity.speed || 0).toFixed(1)})
                      </span>
                      <input
                        type="range"
                        min={-15}
                        max={25}
                        step={0.5}
                        value={selectedEntity.speed || 0}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            speed: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        دوران البرج العلوي (Turret Yaw °)
                      </span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedEntity.turretYaw || 0}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            turretYaw: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-emerald-500"
                      />
                    </label>
                    <div className="flex items-center gap-3 text-[11px]">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedEntity.wheelSpin !== false}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              wheelSpin: e.target.checked,
                            }))
                          }
                        />
                        <span>دوران العجلات/المراوح</span>
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={selectedEntity.headlightsOn !== false}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              headlightsOn: e.target.checked,
                            }))
                          }
                        />
                        <span>المصابيح</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* VFX CONTROLS */}
                {selectedEntity.kind === "vfx" && (
                  <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
                    <div className="font-semibold text-orange-300">
                      إعدادات المؤثر البصري (VFX)
                    </div>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        الشدة ({(selectedEntity.vfxIntensity ?? 1).toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={2}
                        step={0.05}
                        value={selectedEntity.vfxIntensity ?? 1}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            vfxIntensity: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-orange-500"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        نطاق الانتشار والحجم (
                        {(selectedEntity.vfxRadius ?? 1).toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={0.3}
                        max={3.5}
                        step={0.1}
                        value={selectedEntity.vfxRadius ?? 1}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            vfxRadius: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-orange-500"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          بداية الظهور (ث)
                        </span>
                        <input
                          type="number"
                          step={0.5}
                          value={selectedEntity.vfxStartTime ?? 0}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              vfxStartTime: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          المدة (ث)
                        </span>
                        <input
                          type="number"
                          step={0.5}
                          value={selectedEntity.vfxDuration ?? 5}
                          onChange={(e) =>
                            onUpdateEntity(selectedEntity.id, (prev) => ({
                              ...prev,
                              vfxDuration: Math.max(
                                0.5,
                                parseFloat(e.target.value) || 1
                              ),
                            }))
                          }
                          className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* DESTRUCTIBLE PROP CONTROLS */}
                {(selectedEntity.assetId === "prop_destructible_wall" ||
                  selectedEntity.assetId === "prop_fuel_depot") && (
                  <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-1.5">
                    <div className="font-semibold text-rose-300">
                      فيزياء التحطم الديناميكي
                    </div>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        ثانية لحظة التحطم على الخط الزمني
                      </span>
                      <input
                        type="number"
                        step={0.2}
                        value={selectedEntity.fractureTime ?? 3}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            fractureTime: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                      />
                    </label>
                  </div>
                )}

                {/* MATERIAL & COLOR TINT */}
                <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
                  <div className="font-semibold text-slate-200">
                    الخامات واللون والظلال
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-400">الخامة PBR</span>
                      <select
                        value={selectedEntity.materialId || ""}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            materialId: e.target.value || undefined,
                          }))
                        }
                        className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-1 text-[11px]"
                      >
                        <option value="">خامة افتراضية</option>
                        {materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nameAr}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">اللون المخصص</span>
                      <input
                        type="color"
                        value={selectedEntity.colorTint || "#64748b"}
                        onChange={(e) =>
                          onUpdateEntity(selectedEntity.id, (prev) => ({
                            ...prev,
                            colorTint: e.target.value,
                          }))
                        }
                        className="mt-0.5 h-7 w-full rounded border border-[#28344b] bg-[#0c1018] cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 2: SHOT CINEMATIC CAMERA ==================== */}
        {tab === "camera" && (
          <div className="space-y-3">
            <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
              <div className="font-semibold text-sky-300">
                إعدادات كاميرا اللقطة والعدسة السينمائية
              </div>

              <label className="block">
                <span className="text-[10px] text-slate-400">
                  وضع التصوير السينمائي (Shot Type)
                </span>
                <select
                  value={activeShot.camera.preset}
                  onChange={(e) => {
                    const preset = e.target.value as CameraShotPreset;
                    const defaults = getPresetCameraDefaults(preset);
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      camera: {
                        ...sh.camera,
                        preset,
                        ...defaults,
                      },
                    }));
                  }}
                  className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5 text-xs"
                >
                  {CAMERA_PRESETS_LIST.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.labelAr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[10px] text-slate-400">
                  البعد البؤري للعدسة: {activeShot.camera.focalLength}mm (FOV:{" "}
                  {activeShot.camera.fov}°)
                </span>
                <input
                  type="range"
                  min={14}
                  max={135}
                  value={activeShot.camera.focalLength}
                  onChange={(e) => {
                    const fl = parseFloat(e.target.value);
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      camera: {
                        ...sh.camera,
                        focalLength: fl,
                        fov: focalLengthToFov(fl),
                      },
                    }));
                  }}
                  className="w-full accent-sky-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    فتحة العدسة (f/{activeShot.camera.aperture})
                  </span>
                  <input
                    type="range"
                    min={1.4}
                    max={16}
                    step={0.2}
                    value={activeShot.camera.aperture}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        camera: {
                          ...sh.camera,
                          aperture: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    اهتزاز الكاميرا ({activeShot.camera.shakeIntensity.toFixed(2)})
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={0.8}
                    step={0.02}
                    value={activeShot.camera.shakeIntensity}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        camera: {
                          ...sh.camera,
                          shakeIntensity: parseFloat(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-[11px]">
                <input
                  type="checkbox"
                  checked={activeShot.camera.dofEnabled}
                  onChange={(e) =>
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      camera: { ...sh.camera, dofEnabled: e.target.checked },
                      postProcessing: {
                        ...sh.postProcessing,
                        depthOfField: {
                          ...sh.postProcessing.depthOfField,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                />
                <span>تفعيل عمق المجال السينمائي (Depth of Field)</span>
              </label>

              {/* Camera Position & Target XYZ */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(["x", "y", "z"] as const).map((ax) => (
                  <label key={ax} className="block">
                    <span className="font-mono text-[10px] text-slate-400">
                      Cam {ax.toUpperCase()}
                    </span>
                    <input
                      type="number"
                      step={0.5}
                      value={activeShot.camera.position[ax]}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value) || 0;
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          camera: {
                            ...sh.camera,
                            position: { ...sh.camera.position, [ax]: v },
                          },
                        }));
                      }}
                      className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-1 font-mono"
                    />
                  </label>
                ))}
              </div>

              {/* Follow Target Entity */}
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  تتبع هدف تلقائي (Camera Target Entity)
                </span>
                <select
                  value={activeShot.camera.followEntityId || ""}
                  onChange={(e) =>
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      camera: {
                        ...sh.camera,
                        followEntityId: e.target.value || undefined,
                      },
                    }))
                  }
                  className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                >
                  <option value="">نقطة هدف ثابتة / يدوية</option>
                  {project.entities
                    .filter((en) => en.kind !== "vfx")
                    .map((en) => (
                      <option key={en.id} value={en.id}>
                        {en.name}
                      </option>
                    ))}
                </select>
              </label>

              {/* Shot Transition */}
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  الانتقال إلى اللقطة التالية
                </span>
                <select
                  value={activeShot.camera.transitionToNext}
                  onChange={(e) =>
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      camera: {
                        ...sh.camera,
                        transitionToNext: e.target
                          .value as StudioShot["camera"]["transitionToNext"],
                      },
                    }))
                  }
                  className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                >
                  <option value="cut">قطع مباشر (Hard Cut)</option>
                  <option value="dissolve">مزج متدرج (Cross Dissolve)</option>
                  <option value="fade_black">تلاشي للأسود (Fade to Black)</option>
                  <option value="wipe_horizontal">مسح أفقي (Cinema Wipe)</option>
                  <option value="flash">وميض ضوئي (Flash Cut)</option>
                </select>
              </label>

              {/* Camera Path Keyframes */}
              <div className="border-t border-[#222b3c] pt-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-amber-300">
                    مسار الكاميرا متعدد النقاط ({activeShot.camera.keyframes.length})
                  </span>
                  <button
                    onClick={addCameraKeyframeNow}
                    className="flex items-center gap-1 rounded bg-sky-500/20 border border-sky-500/40 px-2 py-0.5 text-[10px] text-sky-300"
                  >
                    <Plus className="h-3 w-3" />
                    <span>إضافة Keyframe</span>
                  </button>
                </div>
                {activeShot.camera.keyframes.map((ck) => (
                  <div
                    key={ck.id}
                    className="flex items-center justify-between rounded bg-[#0c1018] px-2 py-1 text-[10px] font-mono"
                  >
                    <span>
                      +{ck.timeOffset.toFixed(1)}s | {ck.focalLength}mm
                    </span>
                    <button
                      onClick={() =>
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          camera: {
                            ...sh.camera,
                            keyframes: sh.camera.keyframes.filter(
                              (x) => x.id !== ck.id
                            ),
                          },
                        }))
                      }
                      className="text-rose-400"
                    >
                      حذف
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: LIGHTING & SHADOWS ==================== */}
        {tab === "lighting" && (
          <div className="space-y-3">
            <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
              <div className="font-semibold text-amber-300">
                قوالب الإضاءة للقطة الحالية
              </div>
              <select
                value={activeShot.lightingPreset}
                onChange={(e) => {
                  const preset = e.target.value as LightingPresetId;
                  onUpdateActiveShot((sh) => ({
                    ...sh,
                    lightingPreset: preset,
                    lights: buildLightsForPreset(preset, sh.id),
                  }));
                }}
                className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5 text-xs"
              >
                {LIGHTING_PRESETS.map((lp) => (
                  <option key={lp.id} value={lp.id}>
                    {lp.labelAr}
                  </option>
                ))}
              </select>

              {/* Add Multiple Light Sources */}
              <div className="grid grid-cols-3 gap-1 pt-1">
                {(
                  [
                    ["directional", "+ اتجاهي"],
                    ["spot", "+ كشاف Spot"],
                    ["point", "+ نقطي Point"],
                  ] as [LightType, string][]
                ).map(([lType, lbl]) => (
                  <button
                    key={lType}
                    onClick={() =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        lights: [
                          ...sh.lights,
                          createLightSource(lType, sh.lights.length + 1),
                        ],
                      }))
                    }
                    className="rounded border border-[#2c3952] bg-[#182132] py-1 text-[10px] text-amber-300 hover:border-amber-500"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Individual Light Sources */}
            {activeShot.lights.map((lgt) => (
              <div
                key={lgt.id}
                className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={lgt.enabled}
                      onChange={(e) =>
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          lights: sh.lights.map((x) =>
                            x.id === lgt.id
                              ? { ...x, enabled: e.target.checked }
                              : x
                          ),
                        }))
                      }
                    />
                    <span>{lgt.name}</span>
                  </label>
                  {activeShot.lights.length > 1 && (
                    <button
                      onClick={() =>
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          lights: sh.lights.filter((x) => x.id !== lgt.id),
                        }))
                      }
                      className="text-rose-400 hover:bg-rose-500/20 p-1 rounded"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      الشدة ({lgt.intensity.toFixed(2)})
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={5}
                      step={0.05}
                      value={lgt.intensity}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          lights: sh.lights.map((x) =>
                            x.id === lgt.id ? { ...x, intensity: val } : x
                          ),
                        }));
                      }}
                      className="w-full accent-amber-500"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      حرارة اللون ({lgt.temperature}K)
                    </span>
                    <input
                      type="range"
                      min={2000}
                      max={10000}
                      step={100}
                      value={lgt.temperature}
                      onChange={(e) => {
                        const k = parseFloat(e.target.value);
                        const hex = kelvinToHex(k);
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          lights: sh.lights.map((x) =>
                            x.id === lgt.id
                              ? { ...x, temperature: k, color: hex }
                              : x
                          ),
                        }));
                      }}
                      className="w-full accent-amber-500"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={lgt.color}
                    onChange={(e) => {
                      const c = e.target.value;
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        lights: sh.lights.map((x) =>
                          x.id === lgt.id ? { ...x, color: c } : x
                        ),
                      }));
                    }}
                    className="h-6 w-12 rounded bg-transparent cursor-pointer"
                  />
                  {lgt.type !== "ambient" && (
                    <div className="grid grid-cols-3 gap-1 flex-1">
                      {(["x", "y", "z"] as const).map((ax) => (
                        <input
                          key={ax}
                          type="number"
                          value={lgt.position[ax]}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value) || 0;
                            onUpdateActiveShot((sh) => ({
                              ...sh,
                              lights: sh.lights.map((x) =>
                                x.id === lgt.id
                                  ? {
                                      ...x,
                                      position: { ...x.position, [ax]: v },
                                    }
                                  : x
                              ),
                            }));
                          }}
                          className="rounded border border-[#28344b] bg-[#0c1018] px-1 py-0.5 font-mono text-[10px]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Shadow Studio Settings */}
            <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
              <div className="font-semibold text-slate-200">
                إعدادات الظلال المتقدمة (Shadows)
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={activeShot.shadows.enabled}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        shadows: { ...sh.shadows, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>تفعيل الظلال</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={activeShot.shadows.softShadows}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        shadows: {
                          ...sh.shadows,
                          softShadows: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span>ظلال ناعمة Soft</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={activeShot.shadows.contactShadows}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        shadows: {
                          ...sh.shadows,
                          contactShadows: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span>Contact Shadows</span>
                </label>
                <select
                  value={activeShot.shadows.resolution}
                  onChange={(e) =>
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      shadows: {
                        ...sh.shadows,
                        resolution: Number(e.target.value) as 512 | 1024 | 2048,
                      },
                    }))
                  }
                  className="rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 text-[10px]"
                >
                  <option value={512}>دقة 512px</option>
                  <option value={1024}>دقة 1024px</option>
                  <option value={2048}>دقة 2048px عالية</option>
                </select>
              </div>
              <label className="block">
                <span className="text-[10px] text-slate-400">
                  كثافة الظلال ({activeShot.shadows.intensity.toFixed(2)})
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={activeShot.shadows.intensity}
                  onChange={(e) =>
                    onUpdateActiveShot((sh) => ({
                      ...sh,
                      shadows: {
                        ...sh.shadows,
                        intensity: parseFloat(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: ENVIRONMENT & SELECTED CLIP ==================== */}
        {tab === "scene" && (
          <div className="space-y-3">
            {/* Environment Settings */}
            <div className="rounded border border-[#232c3d] bg-[#131924] p-2.5 space-y-2">
              <div className="font-semibold text-amber-300">
                خصائص البيئة والطقس والوقت
              </div>
              <label className="block">
                <span className="text-[10px] text-slate-400">توقيت المشهد</span>
                <select
                  value={project.environment.timeOfDay}
                  onChange={(e) =>
                    onUpdateEnvironment((env) => ({
                      ...env,
                      timeOfDay: e.target
                        .value as StudioProject["environment"]["timeOfDay"],
                    }))
                  }
                  className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                >
                  <option value="day">نهار مشمس</option>
                  <option value="sunset">غروب ذهبي</option>
                  <option value="night">ليل</option>
                  <option value="dawn">فجر</option>
                  <option value="storm">عاصفة ملبدة</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] text-slate-400">لون السماء</span>
                  <input
                    type="color"
                    value={project.environment.skyColor || "#090d16"}
                    onChange={(e) =>
                      onUpdateEnvironment((env) => ({
                        ...env,
                        skyColor: e.target.value,
                      }))
                    }
                    className="mt-0.5 h-7 w-full rounded bg-transparent cursor-pointer"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400">لون الأرضية</span>
                  <input
                    type="color"
                    value={project.environment.groundColor || "#1e293b"}
                    onChange={(e) =>
                      onUpdateEnvironment((env) => ({
                        ...env,
                        groundColor: e.target.value,
                      }))
                    }
                    className="mt-0.5 h-7 w-full rounded bg-transparent cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Selected Timeline Clip Inspector (Audio / Text / Timing) */}
            {selectedClip && (
              <div className="rounded border border-sky-500/40 bg-[#131924] p-2.5 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-sky-300">
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>خصائص المقطع المحدد: {selectedClip.label}</span>
                </div>

                {selectedClip.trackType === "texts" && (
                  <>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        النص المعروض على الشاشة
                      </span>
                      <input
                        value={selectedClip.textContent || ""}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            textContent: e.target.value,
                          }))
                        }
                        className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        النمط البصري للنص
                      </span>
                      <select
                        value={selectedClip.textStyle || "subtitle"}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            textStyle: e.target
                              .value as TimelineClip["textStyle"],
                          }))
                        }
                        className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                      >
                        <option value="subtitle">ترجمة سينمائية سفلية</option>
                        <option value="title">بطاقة عنوان رئيسي</option>
                        <option value="lower_third">شريط وثائقي Lower-Third</option>
                        <option value="map_pin">تنبيه جيوسياسي على الخريطة</option>
                      </select>
                    </label>
                  </>
                )}

                {(selectedClip.trackType === "music" ||
                  selectedClip.trackType === "sfx" ||
                  selectedClip.trackType === "voiceover") && (
                  <>
                    <label className="block">
                      <span className="text-[10px] text-slate-400">
                        مستوى الصوت ({Math.round((selectedClip.volume ?? 0.75) * 100)}%)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={selectedClip.volume ?? 0.75}
                        onChange={(e) =>
                          onUpdateClip(selectedClip.id, (c) => ({
                            ...c,
                            volume: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-500"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          تلاشي الدخول Fade In (ث)
                        </span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={selectedClip.fadeIn ?? 0.2}
                          onChange={(e) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              fadeIn: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-400">
                          تلاشي الخروج Fade Out (ث)
                        </span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          value={selectedClip.fadeOut ?? 0.3}
                          onChange={(e) =>
                            onUpdateClip(selectedClip.id, (c) => ({
                              ...c,
                              fadeOut: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
