"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import {
  applyLutProfileToGrading,
  COLOR_LUT_PROFILES,
} from "@/studio/colorGrading";
import { CustomSavedPreset } from "@/studio/projectStorage";
import {
  ColorLUTId,
  CompositingLayer,
  CompositingLayerType,
  LayerBlendMode,
  StudioProject,
  StudioShot,
} from "@/studio/types";

interface CompositingStudioModalProps {
  open: boolean;
  project: StudioProject;
  activeShot: StudioShot;
  customPresets: CustomSavedPreset[];
  hasCopiedShot: boolean;
  onClose: () => void;
  onSelectShot: (shotId: string, startTime: number) => void;
  onUpdateActiveShot: (updater: (s: StudioShot) => StudioShot) => void;
  onCopyShotSettings: () => void;
  onPasteShotSettings: () => void;
  onApplyToShotIds: (shotIds: string[]) => void;
  onResetShotSettings: () => void;
  onSaveCustomPreset: (name: string) => void;
  onApplyCustomPreset: (preset: CustomSavedPreset) => void;
}

export function CompositingStudioModal({
  open,
  project,
  activeShot,
  customPresets,
  hasCopiedShot,
  onClose,
  onSelectShot,
  onUpdateActiveShot,
  onCopyShotSettings,
  onPasteShotSettings,
  onApplyToShotIds,
  onResetShotSettings,
  onSaveCustomPreset,
  onApplyCustomPreset,
}: CompositingStudioModalProps) {
  const [activeTab, setActiveTab] = useState<"layers" | "grading" | "post">(
    "layers"
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    activeShot.layers[0]?.id || null
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [presetName, setPresetName] = useState("");
  const [batchShotIds, setBatchShotIds] = useState<string[]>([]);

  if (!open) return null;

  const selectedLayer =
    activeShot.layers.find((l) => l.id === selectedLayerId) ||
    activeShot.layers[0];

  const updateLayer = (
    layerId: string,
    updater: (l: CompositingLayer) => CompositingLayer
  ) => {
    onUpdateActiveShot((sh) => ({
      ...sh,
      layers: sh.layers.map((l) => (l.id === layerId ? updater(l) : l)),
    }));
  };

  const reorderLayers = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    onUpdateActiveShot((sh) => {
      const next = [...sh.layers];
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= next.length ||
        toIdx >= next.length
      ) {
        return sh;
      }
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...sh, layers: next };
    });
  };

  const addNewLayer = (type: CompositingLayerType) => {
    const names: Record<CompositingLayerType, string> = {
      adjustment_color: "طبقة تعديل لوني إضافية",
      text_title: "طبقة عنوان / رسم توضيحي",
      backdrop_image: "طبقة خلفية لونية",
      post_processing: "طبقة مؤثرات نهائية",
      scene_3d: "طبقة المشهد 3D",
      characters: "طبقة الشخصيات",
      props: "طبقة الأجسام",
      lighting: "طبقة الإضاءة",
      vfx: "طبقة المؤثرات",
    };
    const newLayer: CompositingLayer = {
      id: `ly_${Date.now().toString(36)}`,
      name: names[type],
      type,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: "source-over",
      positionX: 0,
      positionY: 0,
      scale: 1,
      rotation: 0,
      crop: { top: 0, right: 0, bottom: 0, left: 0 },
      mask: { enabled: false, shape: "none", feather: 0.25, invert: false },
      overlayTitle: type === "text_title" ? "عنوان توضيحي جديد" : undefined,
      overlayStyle: type === "text_title" ? "doc_lower_third" : undefined,
      backdropColor: type === "backdrop_image" ? "#1e293b" : undefined,
      tintColor: type === "adjustment_color" ? "#f59e0b" : undefined,
    };
    onUpdateActiveShot((sh) => ({
      ...sh,
      layers: [newLayer, ...sh.layers],
    }));
    setSelectedLayerId(newLayer.id);
  };

  const g = activeShot.colorGrading;
  const pp = activeShot.postProcessing;

  return (
    <div className="fixed inset-y-12 left-3 z-40 flex w-[460px] max-w-[95vw] flex-col rounded-lg border border-[#2c3850] bg-[#0e131d]/95 text-xs text-slate-200 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-md">
      {/* Studio Header */}
      <div className="flex items-center justify-between border-b border-[#232c3d] bg-[#131a27] px-3 py-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-purple-400" />
          <div>
            <div className="font-bold text-slate-100">
              Layer & Compositing Studio
            </div>
            <div className="text-[10px] text-amber-300">
              معالجة مستقلة للقطة: {activeShot.name}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Independent Per-Shot Switcher + Copy/Paste/Batch Bar */}
      <div className="border-b border-[#20293a] bg-[#0b1018] px-3 py-2 space-y-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <span className="text-[10px] text-slate-400 shrink-0">اختر اللقطة:</span>
          {project.shots.map((sh, i) => (
            <button
              key={sh.id}
              onClick={() => onSelectShot(sh.id, sh.startTime)}
              className={`rounded px-2 py-0.5 text-[10px] shrink-0 border ${
                sh.id === activeShot.id
                  ? "bg-amber-500 text-slate-950 border-amber-500 font-bold"
                  : "bg-[#151d2b] border-[#263145] text-slate-300"
              }`}
            >
              #{i + 1} {sh.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <button
            onClick={onCopyShotSettings}
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#161e2e] px-2 py-1 hover:border-amber-500"
          >
            <Copy className="h-3 w-3 text-amber-400" />
            <span>نسخ معالجة اللقطة</span>
          </button>
          <button
            disabled={!hasCopiedShot}
            onClick={onPasteShotSettings}
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#161e2e] px-2 py-1 disabled:opacity-35 hover:border-sky-500"
          >
            <ClipboardPaste className="h-3 w-3 text-sky-400" />
            <span>لصق هنا</span>
          </button>
          <button
            onClick={() => onApplyToShotIds(project.shots.map((s) => s.id))}
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#161e2e] px-2 py-1 hover:border-emerald-500"
          >
            <Sparkles className="h-3 w-3 text-emerald-400" />
            <span>تطبيق على كل اللقطات</span>
          </button>
          <button
            onClick={onResetShotSettings}
            className="flex items-center gap-1 rounded border border-[#2a364d] bg-[#161e2e] px-2 py-1 hover:border-rose-500"
          >
            <RotateCcw className="h-3 w-3 text-rose-400" />
            <span>إعادة ضبط</span>
          </button>
        </div>
      </div>

      {/* Sub-Studio Tabs */}
      <div className="grid grid-cols-3 border-b border-[#232c3d] bg-[#111723] p-1 gap-1">
        <button
          onClick={() => setActiveTab("layers")}
          className={`rounded py-1.5 font-semibold transition ${
            activeTab === "layers"
              ? "bg-purple-500/20 border border-purple-500/50 text-purple-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          1. لوحة الطبقات ({activeShot.layers.length})
        </button>
        <button
          onClick={() => setActiveTab("grading")}
          className={`rounded py-1.5 font-semibold transition ${
            activeTab === "grading"
              ? "bg-amber-500/20 border border-amber-500/50 text-amber-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          2. التلوين Color Grading
        </button>
        <button
          onClick={() => setActiveTab("post")}
          className={`rounded py-1.5 font-semibold transition ${
            activeTab === "post"
              ? "bg-sky-500/20 border border-sky-500/50 text-sky-200"
              : "text-slate-400 hover:text-white"
          }`}
        >
          3. Post-Processing
        </button>
      </div>

      {/* Studio Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ==================== 1. LAYER STACK ==================== */}
        {activeTab === "layers" && (
          <>
            {/* Add New Layer Buttons */}
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => addNewLayer("adjustment_color")}
                className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-300"
              >
                <Plus className="h-3 w-3" />
                <span>طبقة لونية Adjustment</span>
              </button>
              <button
                onClick={() => addNewLayer("text_title")}
                className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] text-sky-300"
              >
                <Plus className="h-3 w-3" />
                <span>طبقة نص / رسم بياني</span>
              </button>
              <button
                onClick={() => addNewLayer("backdrop_image")}
                className="flex items-center gap-1 rounded border border-purple-500/40 bg-purple-500/10 px-2 py-1 text-[10px] text-purple-300"
              >
                <Plus className="h-3 w-3" />
                <span>طبقة خلفية</span>
              </button>
            </div>

            {/* Draggable Layer Stack */}
            <div className="space-y-1">
              {activeShot.layers.map((layer, idx) => {
                const isSel = selectedLayer?.id === layer.id;
                return (
                  <div
                    key={layer.id}
                    draggable={!layer.locked}
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) {
                        reorderLayers(dragIndex, idx);
                        setDragIndex(null);
                      }
                    }}
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`flex items-center justify-between gap-1.5 rounded border px-2 py-1.5 cursor-pointer ${
                      isSel
                        ? "border-purple-400 bg-purple-500/15"
                        : "border-[#232c3d] bg-[#141b27] hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(layer.id, (l) => ({
                            ...l,
                            visible: !l.visible,
                          }));
                        }}
                        className="text-slate-300 hover:text-white"
                      >
                        {layer.visible ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-rose-400" />
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(layer.id, (l) => ({
                            ...l,
                            locked: !l.locked,
                          }));
                        }}
                        className="text-slate-400 hover:text-white"
                      >
                        {layer.locked ? (
                          <Lock className="h-3 w-3 text-amber-400" />
                        ) : (
                          <Unlock className="h-3 w-3" />
                        )}
                      </button>
                      <span className="truncate font-medium text-slate-100">
                        {layer.name}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="font-mono text-[9px] text-slate-400 ml-1">
                        {Math.round(layer.opacity * 100)}%
                      </span>
                      <button
                        onClick={() => reorderLayers(idx, idx - 1)}
                        disabled={idx === 0}
                        className="rounded p-0.5 hover:bg-slate-800 disabled:opacity-30"
                        title="تحريك لأعلى"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => reorderLayers(idx, idx + 1)}
                        disabled={idx === activeShot.layers.length - 1}
                        className="rounded p-0.5 hover:bg-slate-800 disabled:opacity-30"
                        title="تحريك لأسفل"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Layer Properties */}
            {selectedLayer && (
              <div className="rounded border border-[#28344b] bg-[#131926] p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <input
                    value={selectedLayer.name}
                    disabled={selectedLayer.locked}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        name: e.target.value,
                      }))
                    }
                    className="bg-transparent font-bold text-purple-300 outline-none flex-1"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        const clone: CompositingLayer = {
                          ...JSON.parse(JSON.stringify(selectedLayer)),
                          id: `ly_dup_${Date.now().toString(36)}`,
                          name: `${selectedLayer.name} (نسخة)`,
                        };
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          layers: [clone, ...sh.layers],
                        }));
                      }}
                      className="rounded border border-[#2c3952] px-1.5 py-0.5 text-[10px] text-sky-300"
                    >
                      نسخ الطبقة
                    </button>
                    {activeShot.layers.length > 2 && (
                      <button
                        onClick={() =>
                          onUpdateActiveShot((sh) => ({
                            ...sh,
                            layers: sh.layers.filter(
                              (l) => l.id !== selectedLayer.id
                            ),
                          }))
                        }
                        className="rounded p-1 text-rose-400 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Group Name + Opacity + Blend Mode */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      الشفافية Opacity ({Math.round(selectedLayer.opacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          opacity: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-purple-500"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      نمط الدمج Blend Mode
                    </span>
                    <select
                      value={selectedLayer.blendMode}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          blendMode: e.target.value as LayerBlendMode,
                        }))
                      }
                      className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-1 text-[11px]"
                    >
                      <option value="source-over">Normal (قياسي)</option>
                      <option value="screen">Screen (تفتيح ضوئي)</option>
                      <option value="multiply">Multiply (مضاعفة داكنة)</option>
                      <option value="overlay">Overlay (تداخل تباين)</option>
                      <option value="soft-light">Soft Light (ضوء ناعم)</option>
                      <option value="lighten">Lighten</option>
                      <option value="color-dodge">Color Dodge (توهج)</option>
                    </select>
                  </label>
                </div>

                {/* Transform Position / Scale / Rotation */}
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">إزاحة X%</span>
                    <input
                      type="number"
                      value={selectedLayer.positionX}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          positionX: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">الحجم Scale</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.2}
                      max={3}
                      value={selectedLayer.scale}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          scale: parseFloat(e.target.value) || 1,
                        }))
                      }
                      className="w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">دوران °</span>
                    <input
                      type="number"
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          rotation: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-0.5 font-mono"
                    />
                  </label>
                </div>

                {/* Crop & Layer Mask */}
                <div className="grid grid-cols-2 gap-2 border-t border-[#222b3c] pt-2">
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      قص الحواف السينمائي (Crop Top/Bottom)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={0.35}
                      step={0.02}
                      value={selectedLayer.crop.top}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          crop: { ...l.crop, top: v, bottom: v },
                        }));
                      }}
                      className="w-full accent-purple-500"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400">
                      قناع الطبقة (Layer Mask)
                    </span>
                    <select
                      value={
                        selectedLayer.mask.enabled
                          ? selectedLayer.mask.shape
                          : "none"
                      }
                      onChange={(e) => {
                        const val = e.target.value as CompositingLayer["mask"]["shape"];
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          mask: {
                            ...l.mask,
                            enabled: val !== "none",
                            shape: val,
                          },
                        }));
                      }}
                      className="mt-0.5 w-full rounded border border-[#28344b] bg-[#0c1018] px-1.5 py-1 text-[11px]"
                    >
                      <option value="none">بدون قناع</option>
                      <option value="circle">قناع بؤري دائري</option>
                      <option value="rectangle">قناع إطار مستطيل</option>
                    </select>
                  </label>
                </div>

                {/* Text / Chart Specific Controls */}
                {selectedLayer.type === "text_title" && (
                  <div className="border-t border-[#222b3c] pt-2 space-y-1.5">
                    <input
                      placeholder="العنوان الرئيسي للطبقة..."
                      value={selectedLayer.overlayTitle || ""}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          overlayTitle: e.target.value,
                        }))
                      }
                      className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                    />
                    <input
                      placeholder="العنوان الفرعي / البيانات..."
                      value={selectedLayer.overlaySubtitle || ""}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({
                          ...l,
                          overlaySubtitle: e.target.value,
                        }))
                      }
                      className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ==================== 2. COLOR GRADING ==================== */}
        {activeTab === "grading" && (
          <div className="space-y-3">
            {/* Built-in LUT Profiles */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-300">
                <Palette className="h-3.5 w-3.5" />
                <span>ملفات التعريف اللونية الجاهزة (LUT Profiles)</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {COLOR_LUT_PROFILES.map((lut) => (
                  <button
                    key={lut.id}
                    onClick={() =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        colorGrading: applyLutProfileToGrading(
                          sh.colorGrading,
                          lut.id as ColorLUTId
                        ),
                      }))
                    }
                    className={`rounded border p-1.5 text-right transition ${
                      g.lut === lut.id
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-[#253045] bg-[#141b27] hover:border-slate-500"
                    }`}
                  >
                    <div
                      style={{ background: lut.swatch }}
                      className="h-3.5 w-full rounded mb-1"
                    />
                    <div className="truncate text-[10px] font-medium">
                      {lut.labelAr}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Save / Load Custom User Presets */}
            <div className="rounded border border-[#232c3d] bg-[#131926] p-2 space-y-1.5">
              <div className="flex gap-1">
                <input
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="اسم الإعداد المسبق (Preset)..."
                  className="flex-1 rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 text-[11px]"
                />
                <button
                  onClick={() => {
                    if (presetName.trim()) {
                      onSaveCustomPreset(presetName.trim());
                      setPresetName("");
                    }
                  }}
                  className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-slate-950"
                >
                  <Save className="h-3 w-3" />
                  <span>حفظ Preset</span>
                </button>
              </div>
              {customPresets.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {customPresets.map((cp) => (
                    <button
                      key={cp.id}
                      onClick={() => onApplyCustomPreset(cp)}
                      className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200 hover:bg-amber-500/25"
                    >
                      {cp.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Primary Grading Sliders */}
            <div className="rounded border border-[#232c3d] bg-[#131926] p-2.5 space-y-1.5">
              <div className="font-semibold text-slate-200 mb-1">
                التحكم اللوني الأساسي (Primary Grading)
              </div>
              {(
                [
                  ["exposure", "التعريض Exposure", -2, 2, 0.05],
                  ["contrast", "التباين Contrast", -80, 80, 1],
                  ["highlights", "الإضاءات العالية Highlights", -80, 80, 1],
                  ["shadows", "الظلال Shadows", -80, 80, 1],
                  ["whites", "الأبيض Whites", -80, 80, 1],
                  ["blacks", "الأسود Blacks", -80, 80, 1],
                  ["saturation", "التشبع Saturation", -100, 100, 1],
                  ["vibrance", "الحيوية Vibrance", -100, 100, 1],
                  ["temperature", "الحرارة اللونية Temperature", -80, 80, 1],
                  ["tint", "الانحراف اللوني Tint", -80, 80, 1],
                  ["gamma", "غاما Gamma", 0.5, 2.0, 0.05],
                  ["hueShift", "تدوير اللون Hue", -180, 180, 2],
                ] as const
              ).map(([field, label, min, max, step]) => (
                <div key={field} className="flex items-center gap-2">
                  <span className="w-40 text-[10px] text-slate-300 truncate">
                    {label}
                  </span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={g[field]}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        colorGrading: { ...sh.colorGrading, [field]: v },
                      }));
                    }}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="w-10 text-left font-mono text-[10px] text-amber-300">
                    {Number(g[field]).toFixed(step < 1 ? 2 : 0)}
                  </span>
                </div>
              ))}
            </div>

            {/* Curves & Color Wheels */}
            <div className="rounded border border-[#232c3d] bg-[#131926] p-2.5 space-y-2">
              <div className="font-semibold text-slate-200">
                منحنيات الإضاءة وعجلات الألوان (Curves & Wheels)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["shadows", "midtones", "highlights"] as const).map((pt) => (
                  <label key={pt} className="block text-center">
                    <span className="text-[10px] text-slate-400 capitalize">
                      Curve {pt}
                    </span>
                    <input
                      type="range"
                      min={-0.5}
                      max={0.5}
                      step={0.05}
                      value={g.curves[pt]}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          colorGrading: {
                            ...sh.colorGrading,
                            curves: { ...sh.colorGrading.curves, [pt]: v },
                          },
                        }));
                      }}
                      className="w-full accent-sky-500"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    عجلة الظلال الباردة/الدافئة (Lift B/R)
                  </span>
                  <input
                    type="range"
                    min={-0.6}
                    max={0.6}
                    step={0.05}
                    value={g.liftWheel.b}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        colorGrading: {
                          ...sh.colorGrading,
                          liftWheel: { r: -v * 0.5, g: 0, b: v },
                        },
                      }));
                    }}
                    className="w-full accent-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-slate-400">
                    عجلة الإضاءة العليا (Gain R/B)
                  </span>
                  <input
                    type="range"
                    min={-0.6}
                    max={0.6}
                    step={0.05}
                    value={g.gainWheel.r}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        colorGrading: {
                          ...sh.colorGrading,
                          gainWheel: { r: v, g: v * 0.25, b: -v * 0.5 },
                        },
                      }));
                    }}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>
            </div>

            {/* Apply to Selected Subset of Shots */}
            {project.shots.length > 1 && (
              <div className="rounded border border-[#232c3d] bg-[#131926] p-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-200">
                  تطبيق التلوين الحالي على مجموعة لقطات مختارة:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {project.shots.map((s, idx) => {
                    const checked = batchShotIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-center gap-1 rounded border border-[#28344b] bg-[#0c1018] px-2 py-0.5 text-[10px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setBatchShotIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id)
                            )
                          }
                        />
                        <span>#{idx + 1}</span>
                      </label>
                    );
                  })}
                  <button
                    disabled={batchShotIds.length === 0}
                    onClick={() => onApplyToShotIds(batchShotIds)}
                    className="rounded bg-emerald-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 disabled:opacity-35"
                  >
                    تطبيق على المحدد
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 3. POST-PROCESSING ==================== */}
        {activeTab === "post" && (
          <div className="space-y-2">
            {(
              [
                ["bloom", "توهج ضوئي سينمائي (Bloom)"],
                ["vignette", "تظليل حواف العدسة (Vignette)"],
                ["depthOfField", "عزل عمق المجال (Depth of Field)"],
                ["motionBlur", "ضبابية الحركة (Motion Blur)"],
                ["ambientOcclusion", "تظليل الزوايا المحيطي (Ambient Occlusion)"],
                ["filmGrain", "حبيبات الفيلم السينمائي (Film Grain)"],
                ["chromaticAberration", "الزيغ اللوني للعدسة (Chromatic Aberration)"],
                ["sharpen", "تعزيز الحدة والتفاصيل (Sharpen)"],
                ["fog", "ضباب الغلاف الجوي (Atmospheric Fog)"],
                ["colorCorrection", "المعالجة اللونية الشاملة (Color Correction)"],
              ] as const
            ).map(([effectKey, labelAr]) => {
              const eff = pp[effectKey];
              return (
                <div
                  key={effectKey}
                  className="rounded border border-[#232c3d] bg-[#131926] p-2 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-medium text-slate-200">
                      <input
                        type="checkbox"
                        checked={eff.enabled}
                        onChange={(e) =>
                          onUpdateActiveShot((sh) => ({
                            ...sh,
                            postProcessing: {
                              ...sh.postProcessing,
                              [effectKey]: {
                                ...sh.postProcessing[effectKey],
                                enabled: e.target.checked,
                              },
                            },
                          }))
                        }
                      />
                      <span>{labelAr}</span>
                    </label>
                    <span className="font-mono text-[10px] text-sky-300">
                      {Math.round(eff.intensity * 100)}%
                    </span>
                  </div>
                  {eff.enabled && (
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={eff.intensity}
                      onChange={(e) =>
                        onUpdateActiveShot((sh) => ({
                          ...sh,
                          postProcessing: {
                            ...sh.postProcessing,
                            [effectKey]: {
                              ...sh.postProcessing[effectKey],
                              intensity: parseFloat(e.target.value),
                            },
                          },
                        }))
                      }
                      className="w-full accent-sky-500"
                    />
                  )}
                </div>
              );
            })}

            {/* Tone Mapping Exposure */}
            <div className="rounded border border-[#232c3d] bg-[#131926] p-2 space-y-1">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 font-medium text-slate-200">
                  <input
                    type="checkbox"
                    checked={pp.toneMapping.enabled}
                    onChange={(e) =>
                      onUpdateActiveShot((sh) => ({
                        ...sh,
                        postProcessing: {
                          ...sh.postProcessing,
                          toneMapping: {
                            ...sh.postProcessing.toneMapping,
                            enabled: e.target.checked,
                          },
                        },
                      }))
                    }
                  />
                  <span>ACES Filmic Tone Mapping</span>
                </label>
                <span className="font-mono text-[10px] text-amber-300">
                  {pp.toneMapping.exposure.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={pp.toneMapping.exposure}
                onChange={(e) =>
                  onUpdateActiveShot((sh) => ({
                    ...sh,
                    postProcessing: {
                      ...sh.postProcessing,
                      toneMapping: {
                        ...sh.postProcessing.toneMapping,
                        exposure: parseFloat(e.target.value),
                      },
                    },
                  }))
                }
                className="w-full accent-amber-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
