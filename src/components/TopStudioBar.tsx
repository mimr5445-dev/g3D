"use client";

import React, { useState } from "react";
import {
  Clapperboard,
  Download,
  FolderOpen,
  Layers,
  Maximize2,
  PlusSquare,
  Redo2,
  Save,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Film,
} from "lucide-react";
import { STUDIO_MODES } from "@/studio/assetCatalog";
import { StudioMode, StudioProject } from "@/studio/types";

interface TopStudioBarProps {
  project: StudioProject;
  autoSaveStatus: "saved" | "saving" | "idle";
  canUndo: boolean;
  canRedo: boolean;
  onRenameProject: (name: string) => void;
  onChangeStudioMode: (mode: StudioMode) => void;
  onNewProject: () => void;
  onOpenProjectsModal: () => void;
  onOpenScenariosModal: () => void;
  onOpenAiModal: () => void;
  onManualSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenProjectSettings: () => void;
  onOpenDisplaySettings: () => void;
  onOpenCompositingStudio: () => void;
  onToggleFullscreenPreview: () => void;
  onOpenExportModal: () => void;
}

export function TopStudioBar({
  project,
  autoSaveStatus,
  canUndo,
  canRedo,
  onRenameProject,
  onChangeStudioMode,
  onNewProject,
  onOpenProjectsModal,
  onOpenScenariosModal,
  onOpenAiModal,
  onManualSave,
  onUndo,
  onRedo,
  onOpenProjectSettings,
  onOpenDisplaySettings,
  onOpenCompositingStudio,
  onToggleFullscreenPreview,
  onOpenExportModal,
}: TopStudioBarProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(project.name);

  const commitName = () => {
    setEditingName(false);
    if (draftName.trim()) {
      onRenameProject(draftName.trim());
    } else {
      setDraftName(project.name);
    }
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232c3d] bg-[#0e131c] px-3 py-1.5 text-xs text-slate-200 select-none">
      {/* Right Section (RTL start): Brand + Project Name + File Ops */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 border-l border-[#232c3d] pl-3">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-amber-500/15 border border-amber-500/40 text-amber-400">
            <Clapperboard className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="font-bold tracking-wide text-slate-100 text-[12px]">
              RAKAN MOTION STUDIO
            </div>
            <div className="text-[10px] text-amber-400/90">
              استوديو الإنتاج السينمائي والتحريك 3D
            </div>
          </div>
        </div>

        {/* Editable Project Title */}
        <div className="flex items-center gap-1.5 rounded border border-[#253044] bg-[#141b27] px-2.5 py-1">
          <span className="text-[10px] text-slate-400">المشروع:</span>
          {editingName ? (
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => e.key === "Enter" && commitName()}
              className="w-44 bg-transparent text-xs font-semibold text-amber-300 outline-none border-b border-amber-500"
            />
          ) : (
            <button
              onClick={() => {
                setDraftName(project.name);
                setEditingName(true);
              }}
              title="انقر لإعادة تسمية المشروع"
              className="max-w-[190px] truncate font-semibold text-slate-100 hover:text-amber-300"
            >
              {project.name}
            </button>
          )}
          <span
            className={`mr-1 rounded px-1.5 py-0.5 text-[10px] ${
              autoSaveStatus === "saving"
                ? "bg-amber-500/20 text-amber-300"
                : "bg-emerald-500/15 text-emerald-300"
            }`}
          >
            {autoSaveStatus === "saving" ? "جارٍ الحفظ..." : "حفظ تلقائي"}
          </span>
        </div>

        {/* Project File Buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={onNewProject}
            className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-amber-500/50 hover:text-amber-300 transition"
          >
            <PlusSquare className="h-3.5 w-3.5 text-amber-400" />
            <span>مشروع جديد</span>
          </button>
          <button
            onClick={onOpenProjectsModal}
            className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-amber-500/50 hover:text-amber-300 transition"
          >
            <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>فتح / إدارة</span>
          </button>
          <button
            onClick={onManualSave}
            className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-emerald-500/50 hover:text-emerald-300 transition"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            <span>حفظ</span>
          </button>
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-1 border-r border-[#232c3d] pr-2">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 disabled:opacity-35 hover:border-slate-500"
            title="تراجع (Undo)"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">تراجع</span>
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 disabled:opacity-35 hover:border-slate-500"
            title="إعادة (Redo)"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">إعادة</span>
          </button>
        </div>
      </div>

      {/* Center Section: 5 Specialized Production Studio Modes + Scenarios + AI */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1 rounded border border-[#263145] bg-[#121823] px-2 py-1">
          <span className="text-[10px] text-slate-400">نمط الإنتاج:</span>
          <select
            value={project.studioMode}
            onChange={(e) => onChangeStudioMode(e.target.value as StudioMode)}
            className="bg-transparent text-xs font-semibold text-amber-400 outline-none cursor-pointer"
          >
            {STUDIO_MODES.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#111620] text-slate-100">
                {m.nameAr}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={onOpenScenariosModal}
          className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-300 hover:bg-amber-500/20 transition"
        >
          <Film className="h-3.5 w-3.5" />
          <span>السيناريوهات الجاهزة (32)</span>
        </button>

        <button
          onClick={onOpenAiModal}
          className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/20 transition"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>إنشاء بالذكاء الاصطناعي</span>
        </button>
      </div>

      {/* Left Section (RTL end): Compositing Studio, Settings, Final Preview, Export */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={onOpenCompositingStudio}
          className="flex items-center gap-1 rounded border border-purple-500/40 bg-purple-500/10 px-2.5 py-1 font-medium text-purple-300 hover:bg-purple-500/20 transition"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Layer & Compositing</span>
        </button>

        <button
          onClick={onOpenProjectSettings}
          className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-slate-500"
        >
          <Settings className="h-3.5 w-3.5 text-slate-400" />
          <span className="hidden lg:inline">إعدادات المشروع</span>
        </button>

        <button
          onClick={onOpenDisplaySettings}
          className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-slate-500"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
          <span className="hidden lg:inline">إعدادات العرض</span>
        </button>

        <button
          onClick={onToggleFullscreenPreview}
          className="flex items-center gap-1 rounded border border-[#263145] bg-[#151c28] px-2 py-1 hover:border-sky-500/50 text-sky-300"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>معاينة نهائية</span>
        </button>

        <button
          onClick={onOpenExportModal}
          className="flex items-center gap-1.5 rounded bg-amber-500 px-3 py-1 font-bold text-slate-950 hover:bg-amber-400 transition shadow-sm"
        >
          <Download className="h-3.5 w-3.5" />
          <span>تصدير الفيديو</span>
        </button>
      </div>
    </header>
  );
}
