"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  Film,
  FolderOpen,
  Play,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { ASSET_CATALOG, STUDIO_MODES } from "@/studio/assetCatalog";
import { AiDirectorReport } from "@/studio/aiDirector";
import { RakanAudioEngine } from "@/studio/audioSystem";
import {
  BrowserCodecOption,
  computeExportDimensions,
  detectSupportedVideoFormats,
  is4KSupportedByDevice,
  renderProjectToVideoBlob,
} from "@/studio/exportSystem";
import { triggerJsonDownload } from "@/studio/projectStorage";
import {
  buildProjectFromScenarioBlueprint,
  SCENARIO_BLUEPRINTS,
  ScenarioBlueprint,
} from "@/studio/scenarioLibrary";
import {
  AspectRatioPreset,
  ResolutionPreset,
  ScenarioCategory,
  StudioMode,
  StudioProject,
  StudioShot,
} from "@/studio/types";
import { validateAndMigrateProjectJson } from "@/studio/validation";

// ============================================================================
// 1. 32 READY SCENARIOS LIBRARY MODAL
// ============================================================================
export function ScenariosBrowserModal({
  open,
  onClose,
  onLoadScenarioProject,
}: {
  open: boolean;
  onClose: () => void;
  onLoadScenarioProject: (proj: StudioProject, autoPlay: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ScenarioCategory | "all">("all");
  const [envFilter, setEnvFilter] = useState<string>("all");
  const [charFilter, setCharFilter] = useState<string>("all");
  const [durFilter, setDurFilter] = useState<string>("all");

  const environments = useMemo(
    () => ASSET_CATALOG.filter((a) => a.category === "environments"),
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SCENARIO_BLUEPRINTS.filter((bp) => {
      if (category !== "all" && bp.category !== category) return false;
      if (envFilter !== "all" && bp.environmentId !== envFilter) return false;
      if (charFilter === "0" && bp.characterCount !== 0) return false;
      if (charFilter === "1" && bp.characterCount !== 1) return false;
      if (charFilter === "2+" && bp.characterCount < 2) return false;
      if (durFilter === "short" && bp.duration > 10) return false;
      if (durFilter === "long" && bp.duration <= 10) return false;
      if (!q) return true;
      return (
        bp.titleAr.toLowerCase().includes(q) ||
        bp.descriptionAr.toLowerCase().includes(q) ||
        bp.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [search, category, envFilter, charFilter, durFilter]);

  if (!open) return null;

  const catLabels: { id: ScenarioCategory | "all"; label: string }[] = [
    { id: "all", label: `الكل (${SCENARIO_BLUEPRINTS.length})` },
    { id: "cinematic", label: "السينمائية (10)" },
    { id: "military_historical", label: "العسكرية والتاريخية (10)" },
    { id: "documentary", label: "الوثائقية والتفسيرية (8)" },
    { id: "creative_ads", label: "الإبداعية والإعلانية (4)" },
  ];

  const loadBp = (bp: ScenarioBlueprint, playNow: boolean) => {
    const built = buildProjectFromScenarioBlueprint(bp);
    onLoadScenarioProject(built, playNow);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-xl border border-[#2a364d] bg-[#0e131d] text-xs text-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232c3d] px-4 py-3">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                مكتبة السيناريوهات الجاهزة القابلة للتشغيل والتعديل (32 سيناريو)
              </h2>
              <p className="text-[11px] text-slate-400">
                كل سيناريو يمثل مشروعًا كاملًا بلقطات وكاميرات وإضاءة وتلوين وحركات ومؤثرات وصوت فعلي داخل المحرك
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs + Multi-Filters */}
        <div className="border-b border-[#20293a] bg-[#121926] px-4 py-2.5 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {catLabels.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`rounded px-3 py-1 font-semibold transition ${
                  category === c.id
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#192233] text-slate-300 hover:bg-[#212d42]"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بعنوان السيناريو أو الوسم..."
              className="rounded border border-[#2a364d] bg-[#0c1018] px-2.5 py-1.5 text-slate-100 outline-none focus:border-amber-500"
            />
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="rounded border border-[#2a364d] bg-[#0c1018] px-2 py-1.5 text-slate-200"
            >
              <option value="all">جميع البيئات</option>
              {environments.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.nameAr}
                </option>
              ))}
            </select>
            <select
              value={charFilter}
              onChange={(e) => setCharFilter(e.target.value)}
              className="rounded border border-[#2a364d] bg-[#0c1018] px-2 py-1.5 text-slate-200"
            >
              <option value="all">أي عدد شخصيات</option>
              <option value="0">آليات / خرائط فقط (0)</option>
              <option value="1">شخصية واحدة (1)</option>
              <option value="2+">شخصيتان فأكثر (2+)</option>
            </select>
            <select
              value={durFilter}
              onChange={(e) => setDurFilter(e.target.value)}
              className="rounded border border-[#2a364d] bg-[#0c1018] px-2 py-1.5 text-slate-200"
            >
              <option value="all">جميع المدد الزمنية</option>
              <option value="short">سريع (10 ثوانٍ فأقل)</option>
              <option value="long">ممتد (أكثر من 10 ثوانٍ)</option>
            </select>
          </div>
        </div>

        {/* Scenarios Cards Grid */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((bp) => {
            const envName =
              environments.find((e) => e.id === bp.environmentId)?.nameAr ||
              bp.environmentId;
            return (
              <div
                key={bp.id}
                className="flex flex-col justify-between rounded-lg border border-[#253147] bg-[#141b28] p-3 hover:border-amber-500/60 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                      {bp.shotsSpec.length} لقطات • {bp.duration}s
                    </span>
                    <span className="font-mono text-[10px] text-sky-300">
                      {bp.studioMode.toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-[13px] font-bold text-slate-100">
                    {bp.titleAr}
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {bp.descriptionAr}
                  </p>
                  <div className="text-[10px] text-slate-400 pt-1">
                    البيئة: <span className="text-slate-200">{envName}</span> •
                    العناصر: {bp.entitiesSpec.length}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5 pt-2 border-t border-[#20293b]">
                  <button
                    onClick={() => loadBp(bp, true)}
                    className="flex flex-1 items-center justify-center gap-1 rounded bg-amber-500 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>تشغيل السيناريو</span>
                  </button>
                  <button
                    onClick={() => loadBp(bp, false)}
                    className="rounded border border-[#2e3c56] bg-[#1a2334] px-2.5 py-1.5 text-slate-200 hover:border-slate-400"
                  >
                    فتح للتعديل
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. AI SCENARIO DIRECTOR MODAL
// ============================================================================
export function AiScenarioModal({
  open,
  onClose,
  onLoadProject,
}: {
  open: boolean;
  onClose: () => void;
  onLoadProject: (proj: StudioProject, autoPlay: boolean) => void;
}) {
  const [prompt, setPrompt] = useState(
    "أنشئ مشهدًا سينمائيًا ليليًا في ميناء، تدخل فيه سفينة إلى الميناء، وتتحرك كاميرا التصوير من لقطة جوية واسعة إلى لقطة قريبة للسفينة، مع ضباب خفيف وإضاءة الميناء."
  );
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AiDirectorReport | null>(null);

  if (!open) return null;

  const generateNow = async () => {
    setLoading(true);
    setReport(null);
    try {
      const resp = await fetch("/api/ai-director", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = (await resp.json()) as AiDirectorReport;
      setReport(data);
    } catch {
      setReport({
        success: false,
        validation: {
          valid: false,
          errors: ["تعذر الاتصال بخدمة التوليد؛ يرجى المحاولة مرة أخرى."],
          warnings: [],
        },
        resolvedSummary: {
          environmentId: "",
          lighting: "dramatic",
          shotsCount: 0,
          entitiesIds: [],
          vfxIds: [],
          audioIds: [],
        },
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-xl border border-[#2a364d] bg-[#0e131d] p-4 text-xs text-slate-200 shadow-2xl space-y-3">
        <div className="flex items-center justify-between border-b border-[#232c3d] pb-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                إنشاء السيناريو بمساعدة الذكاء الاصطناعي (متحقق من الكتالوج)
              </h2>
              <p className="text-[10px] text-slate-400">
                يحلل الوصف النصي ويولّد لقطات وكاميرات وإضاءة ومؤثرات مطابقة حصريًا لأصول المحرك المعتمدة
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="اكتب وصفًا تفصيليًا للمشهد المطلوب..."
          className="w-full rounded-lg border border-[#2b3850] bg-[#0a0e16] p-3 text-xs text-slate-100 leading-relaxed outline-none focus:border-sky-500"
        />

        {/* Quick Example Prompts */}
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <button
            onClick={() =>
              setPrompt(
                "أنشئ مشهدًا سينمائيًا ليليًا في ميناء، تدخل فيه سفينة إلى الميناء، وتتحرك كاميرا التصوير من لقطة جوية واسعة إلى لقطة قريبة للسفينة، مع ضباب خفيف وإضاءة الميناء."
              )
            }
            className="rounded border border-[#2a364d] bg-[#151d2c] px-2 py-1 hover:border-sky-500"
          >
            مثال: دخول سفينة إلى ميناء ليلاً
          </button>
          <button
            onClick={() =>
              setPrompt(
                "مشهد عسكري وقت الغروب في الصحراء تتحرك فيه قافلة مدرعات ودبابة وجنود مع غبار كثيف وكاميرا كرين."
              )
            }
            className="rounded border border-[#2a364d] bg-[#151d2c] px-2 py-1 hover:border-sky-500"
          >
            مثال: قافلة عسكرية صحراوية وقت الغروب
          </button>
          <button
            onClick={() =>
              setPrompt(
                "مشهد وثائقي على خريطة جغرافية يستعرض تحرك وحدات بحرية ومراسلة تشرح الحدث."
              )
            }
            className="rounded border border-[#2a364d] bg-[#151d2c] px-2 py-1 hover:border-sky-500"
          >
            مثال: خريطة وثائقية وجيوسياسية
          </button>
          <button
            onClick={() =>
              setPrompt("مشهد خيالي يطير فيه تنين عملاق ومركبة فضائية فوق المريخ.")
            }
            className="rounded border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-rose-300"
          >
            اختبار التحقق: طلب أصل غير مدعوم
          </button>
        </div>

        <button
          onClick={generateNow}
          disabled={loading}
          className="w-full rounded-lg bg-sky-500 py-2 font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          {loading ? "جارٍ تحليل الوصف والتحقق من كتالوج المحرك..." : "تحويل الوصف إلى سيناريو موثق"}
        </button>

        {/* Verification Report */}
        {report && (
          <div
            className={`rounded-lg border p-3 space-y-2 ${
              report.success
                ? "border-emerald-500/40 bg-emerald-950/30"
                : "border-rose-500/50 bg-rose-950/35"
            }`}
          >
            {report.success && report.validation.project ? (
              <>
                <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>اجتاز التحقق الكامل من الأصول والكاميرات والحركات</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>البيئة المختارة: {report.resolvedSummary.environmentId}</div>
                  <div>عدد اللقطات: {report.resolvedSummary.shotsCount}</div>
                  <div>
                    الأصول المربوطة:{" "}
                    {report.resolvedSummary.entitiesIds.join(", ")}
                  </div>
                  <div>
                    الصوت والمؤثرات:{" "}
                    {[
                      ...report.resolvedSummary.vfxIds,
                      ...report.resolvedSummary.audioIds,
                    ].join(", ")}
                  </div>
                </div>
                <button
                  onClick={() => {
                    onLoadProject(report.validation.project!, true);
                    onClose();
                  }}
                  className="mt-1 w-full rounded bg-amber-500 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                >
                  فتح السيناريو وتشغيله في المسرح الآن
                </button>
              </>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-rose-300">
                  <AlertTriangle className="h-4 w-4" />
                  <span>تم إيقاف الإنشاء لمنع مشروع غير قابل للتشغيل:</span>
                </div>
                <ul className="list-disc pr-5 text-[11px] text-rose-200 space-y-1">
                  {report.validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 3. PROJECT MANAGER, SETTINGS & JSON IMPORT/EXPORT MODAL
// ============================================================================
export function ProjectManagerModal({
  open,
  initialTab,
  currentProject,
  savedProjects,
  onClose,
  onOpenSavedProject,
  onDuplicateSavedProject,
  onDeleteSavedProject,
  onImportValidatedProject,
  onUpdateProjectSettings,
}: {
  open: boolean;
  initialTab: "projects" | "settings";
  currentProject: StudioProject;
  savedProjects: StudioProject[];
  onClose: () => void;
  onOpenSavedProject: (p: StudioProject) => void;
  onDuplicateSavedProject: (p: StudioProject) => void;
  onDeleteSavedProject: (id: string) => void;
  onImportValidatedProject: (p: StudioProject) => void;
  onUpdateProjectSettings: (
    updater: (p: StudioProject) => StudioProject
  ) => void;
}) {
  const [tab, setTab] = useState<"projects" | "settings">(initialTab);
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    messages: string[];
  } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  if (!open) return null;

  const handleJsonFileImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateAndMigrateProjectJson(parsed);
      if (!result.valid || !result.project) {
        setImportFeedback({
          ok: false,
          messages: result.errors,
        });
        return;
      }
      setImportFeedback({
        ok: true,
        messages: [
          `تم استيراد المشروع "${result.project.name}" والتحقق من جميع الأصول بنجاح.`,
          ...result.warnings,
        ],
      });
      onImportValidatedProject(result.project);
    } catch {
      setImportFeedback({
        ok: false,
        messages: [
          "ملف JSON غير صالح نحويًا (Syntax Error). تم رفض الملف بأمان دون التأثير على المشروع الحالي.",
        ],
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-[#2a364d] bg-[#0e131d] text-xs text-slate-200 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#232c3d] px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setTab("projects")}
              className={`rounded px-3 py-1 font-bold ${
                tab === "projects"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-[#172030] text-slate-300"
              }`}
            >
              إدارة المشاريع واستيراد JSON
            </button>
            <button
              onClick={() => setTab("settings")}
              className={`rounded px-3 py-1 font-bold ${
                tab === "settings"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-[#172030] text-slate-300"
              }`}
            >
              إعدادات المشروع وأنماط الإنتاج
            </button>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === "projects" ? (
            <>
              {/* Import / Export JSON Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#263145] bg-[#141b27] p-3">
                <div>
                  <div className="font-bold text-slate-100">
                    استيراد وتصدير ملفات المشروع والسيناريو (JSON v3)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    يُخزّن الاستوديو المشاريع محليًا في IndexedDB ويزامنها مع PostgreSQL مع دعم ترقية الإصدارات القديمة
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleJsonFileImport(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-300 hover:bg-sky-500/25"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>استيراد JSON</span>
                  </button>
                  <button
                    onClick={() =>
                      triggerJsonDownload(
                        `${currentProject.name.slice(0, 30)}.rakan.json`,
                        currentProject
                      )
                    }
                    className="flex items-center gap-1 rounded bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>تصدير المشروع JSON</span>
                  </button>
                </div>
              </div>

              {importFeedback && (
                <div
                  className={`rounded-lg border p-3 ${
                    importFeedback.ok
                      ? "border-emerald-500/45 bg-emerald-950/35 text-emerald-200"
                      : "border-rose-500/45 bg-rose-950/35 text-rose-200"
                  }`}
                >
                  <ul className="list-disc pr-5 space-y-1">
                    {importFeedback.messages.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Saved Projects List */}
              <div className="space-y-2">
                <div className="font-bold text-slate-200">
                  المشاريع المحفوظة ({savedProjects.length})
                </div>
                {savedProjects.length === 0 ? (
                  <div className="rounded border border-dashed border-[#2a364d] p-6 text-center text-slate-400">
                    لا توجد مشاريع محفوظة بعد. يتم حفظ تعديلاتك تلقائيًا في المتصفح والخادم.
                  </div>
                ) : (
                  savedProjects.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#242f44] bg-[#141b27] p-3"
                    >
                      <div>
                        <div className="font-bold text-slate-100">
                          {sp.name}{" "}
                          {sp.id === currentProject.id && (
                            <span className="mr-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              مفتوح حالياً
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                          v{sp.schemaVersion} • {sp.shots.length} لقطات •{" "}
                          {sp.duration}s • آخر حفظ:{" "}
                          {new Date(sp.updatedAt).toLocaleTimeString("ar")}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            onOpenSavedProject(sp);
                            onClose();
                          }}
                          className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 font-bold text-slate-950"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          <span>فتح</span>
                        </button>
                        <button
                          onClick={() => onDuplicateSavedProject(sp)}
                          className="flex items-center gap-1 rounded border border-[#2c3952] bg-[#1a2334] px-2 py-1 text-slate-200"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ</span>
                        </button>
                        <button
                          onClick={() => onDeleteSavedProject(sp.id)}
                          className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Project Format Settings */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="text-[11px] text-slate-400">نسبة العرض</span>
                  <select
                    value={currentProject.aspectRatio}
                    onChange={(e) =>
                      onUpdateProjectSettings((p) => ({
                        ...p,
                        aspectRatio: e.target.value as AspectRatioPreset,
                      }))
                    }
                    className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
                  >
                    <option value="16:9">16:9 سينمائي أفقي</option>
                    <option value="9:16">9:16 طولي للمنصات</option>
                    <option value="1:1">1:1 مربع</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-400">الدقة المرجعية</span>
                  <select
                    value={currentProject.resolution}
                    onChange={(e) =>
                      onUpdateProjectSettings((p) => ({
                        ...p,
                        resolution: e.target.value as ResolutionPreset,
                      }))
                    }
                    className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
                  >
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                    <option value="1440p">1440p 2K QHD</option>
                    <option value="4k">4K UHD</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-400">معدل الإطارات</span>
                  <select
                    value={currentProject.fps}
                    onChange={(e) =>
                      onUpdateProjectSettings((p) => ({
                        ...p,
                        fps: Number(e.target.value) as 24 | 30 | 60,
                      }))
                    }
                    className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
                  >
                    <option value={24}>24 FPS سينمائي</option>
                    <option value={30}>30 FPS قياسي</option>
                    <option value={60}>60 FPS سلس</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] text-slate-400">
                    مدة المشروع (ثانية)
                  </span>
                  <input
                    type="number"
                    min={4}
                    max={180}
                    value={currentProject.duration}
                    onChange={(e) => {
                      const d = Math.max(4, parseFloat(e.target.value) || 12);
                      onUpdateProjectSettings((p) => ({
                        ...p,
                        duration: d,
                        loopEnd: d,
                      }));
                    }}
                    className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5 font-mono"
                  />
                </label>
              </div>

              {/* 5 Specialized Production Modes Cards */}
              <div className="space-y-2">
                <div className="font-bold text-amber-300">
                  أنماط الإنتاج الاحترافية الخمسة (تبقى جميع الأدوات متاحة في كل نمط):
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {STUDIO_MODES.map((m) => {
                    const active = currentProject.studioMode === m.id;
                    return (
                      <div
                        key={m.id}
                        onClick={() =>
                          onUpdateProjectSettings((p) => ({
                            ...p,
                            studioMode: m.id as StudioMode,
                          }))
                        }
                        className={`cursor-pointer rounded-lg border p-3 transition ${
                          active
                            ? "border-amber-500 bg-amber-500/10"
                            : "border-[#253147] bg-[#141b27] hover:border-slate-500"
                        }`}
                      >
                        <div className="font-bold text-slate-100">
                          {m.nameAr}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {m.subtitleAr}
                        </div>
                        <ul className="mt-1.5 list-disc pr-4 text-[10px] text-slate-300 space-y-0.5">
                          {m.highlightsAr.map((hl, i) => (
                            <li key={i}>{hl}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. PROFESSIONAL EXPORT & FINAL RENDER MODAL
// ============================================================================
export function ExportStudioModal({
  open,
  project,
  activeShot,
  audioEngine,
  onClose,
}: {
  open: boolean;
  project: StudioProject;
  activeShot: StudioShot;
  audioEngine: RakanAudioEngine;
  onClose: () => void;
}) {
  const [resolution, setResolution] = useState<ResolutionPreset>(
    project.resolution
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>(
    project.aspectRatio
  );
  const [fps, setFps] = useState<24 | 30 | 60>(project.fps);
  const [rangeMode, setRangeMode] = useState<"all" | "shot" | "custom">("all");
  const [customStart, setCustomStart] = useState(0);
  const [customEnd, setCustomEnd] = useState(project.duration);
  const [includeAudio, setIncludeAudio] = useState(true);

  const [codecs, setCodecs] = useState<BrowserCodecOption[]>([]);
  const [selectedCodecId, setSelectedCodecId] = useState("");
  const [deviceSupports4K, setDeviceSupports4K] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState({
    percent: 0,
    elapsedSec: 0,
    remainingSec: 0,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultVideo, setResultVideo] = useState<{
    url: string;
    filename: string;
    sizeMb: string;
  } | null>(null);

  const abortRef = useRef<{ aborted: boolean }>({ aborted: false });

  useEffect(() => {
    if (!open) return;
    const detected = detectSupportedVideoFormats();
    setCodecs(detected);
    const firstSupported = detected.find((c) => c.supported);
    if (firstSupported) {
      setSelectedCodecId(firstSupported.id);
    }
    setDeviceSupports4K(is4KSupportedByDevice());
    setCustomEnd(project.duration);
  }, [open, project.duration]);

  if (!open) return null;

  const chosenCodec = codecs.find((c) => c.id === selectedCodecId);
  const dims = computeExportDimensions(resolution, aspectRatio);

  const startRender = async () => {
    if (!chosenCodec || !chosenCodec.supported) {
      setErrorMsg("لا توجد صيغة ترميز فيديو مدعومة في هذا المتصفح.");
      return;
    }

    setErrorMsg(null);
    setResultVideo(null);
    setExporting(true);
    abortRef.current = { aborted: false };

    const startTime =
      rangeMode === "shot"
        ? activeShot.startTime
        : rangeMode === "custom"
          ? customStart
          : 0;
    const endTime =
      rangeMode === "shot"
        ? activeShot.startTime + activeShot.duration
        : rangeMode === "custom"
          ? customEnd
          : project.duration;

    try {
      const res = await renderProjectToVideoBlob({
        project,
        resolution,
        aspectRatio,
        fps,
        mimeType: chosenCodec.mimeType,
        extension: chosenCodec.extension,
        startTime,
        endTime,
        includeAudio,
        audioEngine,
        onProgress: (p) => setProgress(p),
        abortSignal: abortRef.current,
      });

      setResultVideo({
        url: res.url,
        filename: res.filename,
        sizeMb: (res.blob.size / (1024 * 1024)).toFixed(2),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "فشل تصدير الفيديو النهائي."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-xl border border-[#2a364d] bg-[#0e131d] p-4 text-xs text-slate-200 shadow-2xl space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232c3d] pb-2.5">
          <div className="flex items-center gap-2">
            <Video className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                استوديو التصدير والإخراج النهائي (Export Studio)
              </h2>
              <p className="font-mono text-[10px] text-sky-300">
                Output: {dims.width}×{dims.height}px • {fps}fps •{" "}
                {chosenCodec?.extension.toUpperCase() || "WEBM"}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (exporting) abortRef.current.aborted = true;
              onClose();
            }}
            className="p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Resolution, Aspect Ratio, FPS */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] text-slate-400">دقة الفيديو</span>
            <select
              disabled={exporting}
              value={resolution}
              onChange={(e) =>
                setResolution(e.target.value as ResolutionPreset)
              }
              className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
            >
              <option value="720p">720p HD (1280×720)</option>
              <option value="1080p">1080p Full HD (1920×1080)</option>
              <option value="1440p">1440p QHD (2560×1440)</option>
              <option value="4k" disabled={!deviceSupports4K}>
                4K UHD (3840×2160){" "}
                {!deviceSupports4K ? "— غير مدعوم بعتاد الجهاز" : ""}
              </option>
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] text-slate-400">نسبة الأبعاد</span>
            <select
              disabled={exporting}
              value={aspectRatio}
              onChange={(e) =>
                setAspectRatio(e.target.value as AspectRatioPreset)
              }
              className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
            >
              <option value="16:9">16:9 أفقي سينمائي</option>
              <option value="9:16">9:16 عمودي</option>
              <option value="1:1">1:1 مربع</option>
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] text-slate-400">معدل الإطارات</span>
            <select
              disabled={exporting}
              value={fps}
              onChange={(e) => setFps(Number(e.target.value) as 24 | 30 | 60)}
              className="mt-1 w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
            >
              <option value={24}>24 إطار/ثانية</option>
              <option value={30}>30 إطار/ثانية</option>
              <option value={60}>60 إطار/ثانية</option>
            </select>
          </label>
        </div>

        {/* Honest Browser Codec Detection */}
        <div className="rounded-lg border border-[#253147] bg-[#131a27] p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-200">
            صيغة الترميز المتاحة فعليًا في بيئة المتصفح:
          </div>
          <select
            disabled={exporting}
            value={selectedCodecId}
            onChange={(e) => setSelectedCodecId(e.target.value)}
            className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1.5"
          >
            {codecs.map((c) => (
              <option key={c.id} value={c.id} disabled={!c.supported}>
                {c.labelAr} {c.supported ? "✓ مدعوم" : "✗ غير مدعوم في هذا المتصفح"}
              </option>
            ))}
          </select>
          {!codecs.some((c) => c.extension === "mp4" && c.supported) && (
            <div className="text-[10px] text-amber-300/90">
              تنبيه شفافية: متصفحك الحالي لا يدعم ترميز MP4 المباشر عبر MediaRecorder؛ تم تفعيل WebM كبديل موثوق وعالي الجودة.
            </div>
          )}
        </div>

        {/* Export Range & Audio */}
        <div className="rounded-lg border border-[#253147] bg-[#131a27] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                disabled={exporting}
                onClick={() => setRangeMode("all")}
                className={`rounded px-2.5 py-1 font-semibold ${
                  rangeMode === "all"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#1a2436] text-slate-300"
                }`}
              >
                جميع اللقطات ({project.duration}s)
              </button>
              <button
                disabled={exporting}
                onClick={() => setRangeMode("shot")}
                className={`rounded px-2.5 py-1 font-semibold ${
                  rangeMode === "shot"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#1a2436] text-slate-300"
                }`}
              >
                اللقطة الحالية ({activeShot.duration}s)
              </button>
              <button
                disabled={exporting}
                onClick={() => setRangeMode("custom")}
                className={`rounded px-2.5 py-1 font-semibold ${
                  rangeMode === "custom"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-[#1a2436] text-slate-300"
                }`}
              >
                نطاق زمني مخصص
              </button>
            </div>

            <label className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <input
                type="checkbox"
                disabled={exporting}
                checked={includeAudio}
                onChange={(e) => setIncludeAudio(e.target.checked)}
              />
              <span>دمج الصوت النهائي</span>
            </label>
          </div>

          {rangeMode === "custom" && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="block">
                <span className="text-[10px] text-slate-400">من الثانية</span>
                <input
                  type="number"
                  min={0}
                  max={customEnd - 0.5}
                  value={customStart}
                  onChange={(e) =>
                    setCustomStart(parseFloat(e.target.value) || 0)
                  }
                  className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400">إلى الثانية</span>
                <input
                  type="number"
                  min={customStart + 0.5}
                  max={project.duration}
                  value={customEnd}
                  onChange={(e) =>
                    setCustomEnd(
                      parseFloat(e.target.value) || project.duration
                    )
                  }
                  className="w-full rounded border border-[#28344b] bg-[#0c1018] px-2 py-1 font-mono"
                />
              </label>
            </div>
          )}
        </div>

        {/* Live Render Progress */}
        {exporting && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-amber-300 font-bold">
                جارٍ الرندر والترميز... {progress.percent}%
              </span>
              <span>
                المنقضي: {progress.elapsedSec}s | المتبقي:{" "}
                {progress.remainingSec}s
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090d16]">
              <div
                style={{ width: `${progress.percent}%` }}
                className="h-full bg-amber-500 transition-all"
              />
            </div>
            <button
              onClick={() => {
                abortRef.current.aborted = true;
              }}
              className="rounded border border-rose-500/50 bg-rose-500/20 px-3 py-1 text-rose-200"
            >
              إيقاف التصدير
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 p-2.5 text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Completed Video Preview & Download */}
        {resultVideo && (
          <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/25 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">
                اكتمل تصدير الفيديو بنجاح ({resultVideo.sizeMb} MB)
              </span>
              <a
                href={resultVideo.url}
                download={resultVideo.filename}
                className="flex items-center gap-1 rounded bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تنزيل {resultVideo.filename}</span>
              </a>
            </div>
            <video
              src={resultVideo.url}
              controls
              className="max-h-48 w-full rounded bg-black"
            />
          </div>
        )}

        {/* Footer Actions: Start Video Render + Export Project & Scenario Data */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#232c3d] pt-2.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() =>
                triggerJsonDownload(`${project.name}.project.json`, project)
              }
              className="flex items-center gap-1 rounded border border-[#2c3952] bg-[#161f30] px-2.5 py-1.5 text-slate-200 hover:border-slate-400"
            >
              <FileJson className="h-3.5 w-3.5 text-sky-400" />
              <span>تصدير ملف المشروع</span>
            </button>
            <button
              onClick={() =>
                triggerJsonDownload(`${project.name}.scenario.json`, {
                  ...project,
                  exportedAs: "scenario_package",
                })
              }
              className="flex items-center gap-1 rounded border border-[#2c3952] bg-[#161f30] px-2.5 py-1.5 text-slate-200 hover:border-slate-400"
            >
              <FileJson className="h-3.5 w-3.5 text-amber-400" />
              <span>تصدير ملف السيناريو</span>
            </button>
          </div>

          <button
            disabled={exporting}
            onClick={startRender}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            <span>بدء تصدير الفيديو النهائي</span>
          </button>
        </div>
      </div>
    </div>
  );
}
