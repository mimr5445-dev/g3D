"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Camera,
  Car,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Mountain,
  Music,
  Palette,
  Plane,
  Play,
  Plus,
  Search,
  Sun,
  Trash2,
  Unlock,
  Upload,
  Users,
  Layers3,
} from "lucide-react";
import { ASSET_CATALOG } from "@/studio/assetCatalog";
import { getAssetVisualPreviewUrl } from "@/studio/assetThumbnails";
import { AssetCategory, AssetDefinition, SceneEntity } from "@/studio/types";

interface LeftAssetLibraryProps {
  activeCategory: AssetCategory | "outliner";
  onChangeCategory: (cat: AssetCategory | "outliner") => void;
  entities: SceneEntity[];
  selectedEntityId: string | null;
  onSelectEntity: (id: string | null) => void;
  onToggleEntityVisible: (id: string) => void;
  onToggleEntityLocked: (id: string) => void;
  onDeleteEntity: (id: string) => void;
  onAddOrApplyAsset: (asset: AssetDefinition) => void;
  onPreviewAudioAsset: (assetId: string) => void;
  onImportAudioFile: (file: File) => void;
}

const LIBRARY_TABS: {
  id: AssetCategory | "outliner";
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "characters", labelAr: "الشخصيات", icon: Users },
  { id: "vehicles", labelAr: "المركبات والسفن", icon: Car },
  { id: "aircraft", labelAr: "الطائرات", icon: Plane },
  { id: "environments", labelAr: "البيئات", icon: Mountain },
  { id: "props", labelAr: "العناصر والأجسام", icon: Box },
  { id: "vfx", labelAr: "المؤثرات البصرية", icon: Flame },
  { id: "cameras", labelAr: "الكاميرات", icon: Camera },
  { id: "lights", labelAr: "الإضاءة", icon: Sun },
  { id: "materials", labelAr: "المواد والخامات", icon: Palette },
  { id: "audio", labelAr: "الأصوات والموسيقى", icon: Music },
  { id: "outliner", labelAr: "عناصر المشهد", icon: Layers3 },
];

export function LeftAssetLibrary({
  activeCategory,
  onChangeCategory,
  entities,
  selectedEntityId,
  onSelectEntity,
  onToggleEntityVisible,
  onToggleEntityLocked,
  onDeleteEntity,
  onAddOrApplyAsset,
  onPreviewAudioAsset,
  onImportAudioFile,
}: LeftAssetLibraryProps) {
  const [search, setSearch] = useState("");
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const filteredAssets = useMemo(() => {
    if (activeCategory === "outliner") return [];
    const q = search.trim().toLowerCase();
    return ASSET_CATALOG.filter((a) => {
      if (a.category !== activeCategory) return false;
      if (!q) return true;
      return (
        a.nameAr.toLowerCase().includes(q) ||
        a.nameEn.toLowerCase().includes(q) ||
        a.descriptionAr.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, search]);

  useEffect(() => {
    if (activeCategory === "outliner") return;
    const next: Record<string, string> = {};
    for (const asset of filteredAssets) {
      if (!thumbnails[asset.id]) {
        next[asset.id] = getAssetVisualPreviewUrl(asset);
      }
    }
    if (Object.keys(next).length > 0) {
      setThumbnails((prev) => ({ ...prev, ...next }));
    }
  }, [activeCategory, filteredAssets, thumbnails]);

  const getActionLabel = (cat: AssetCategory) => {
    switch (cat) {
      case "environments":
        return "تفعيل البيئة";
      case "cameras":
        return "تطبيق الكاميرا";
      case "lights":
        return "إضافة مصدر ضوء";
      case "materials":
        return "تطبيق الخامة";
      case "audio":
        return "إضافة للمسار";
      default:
        return "إضافة للمشهد";
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#232c3d] bg-[#10151f] text-slate-200 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#232c3d] px-3 py-2">
        <span className="text-xs font-bold text-slate-100">
          مكتبة الأصول والمشهد
        </span>
        <span className="rounded bg-[#1a2232] px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
          {activeCategory === "outliner"
            ? `${entities.length} عنصر`
            : `${filteredAssets.length} أصل`}
        </span>
      </div>

      {/* Category Rail + Grid */}
      <div className="flex min-h-0 flex-1">
        {/* Compact Vertical Category Strip with clear Arabic labels */}
        <div className="flex w-[86px] shrink-0 flex-col gap-0.5 overflow-y-auto border-l border-[#20293a] bg-[#0c1018] p-1">
          {LIBRARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeCategory(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded px-1 py-2 text-center transition ${
                  active
                    ? "bg-amber-500/15 border border-amber-500/45 text-amber-300 font-semibold"
                    : "text-slate-400 hover:bg-[#161e2c] hover:text-slate-200 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[10px] leading-tight">{tab.labelAr}</span>
              </button>
            );
          })}
        </div>

        {/* Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Search & Audio Upload */}
          {activeCategory !== "outliner" && (
            <div className="border-b border-[#20293a] p-2 space-y-1.5">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث في المكتبة..."
                  className="w-full rounded border border-[#263145] bg-[#0c1018] py-1.5 pr-8 pl-2 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-amber-500/60"
                />
              </div>

              {activeCategory === "audio" && (
                <div>
                  <input
                    ref={audioInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportAudioFile(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    onClick={() => audioInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/10 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>استيراد ملف صوتي من الجهاز</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Scrollable Asset Cards or Scene Outliner */}
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {activeCategory === "outliner" ? (
              entities.length === 0 ? (
                <div className="rounded border border-dashed border-[#273247] p-4 text-center text-xs text-slate-500">
                  لا توجد عناصر مضافة في المشهد حاليًا. اختر قسمًا لإضافة شخصيات أو آليات.
                </div>
              ) : (
                entities.map((ent) => {
                  const isSel = ent.id === selectedEntityId;
                  return (
                    <div
                      key={ent.id}
                      onClick={() => onSelectEntity(ent.id)}
                      className={`flex items-center justify-between gap-1.5 rounded border p-2 cursor-pointer transition ${
                        isSel
                          ? "border-amber-500 bg-amber-500/10 text-amber-200"
                          : "border-[#232c3d] bg-[#151c28] hover:border-slate-600"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">
                          {ent.name}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {ent.kind.toUpperCase()} • ({ent.position.x.toFixed(1)},{" "}
                          {ent.position.z.toFixed(1)})
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => onToggleEntityVisible(ent.id)}
                          title={ent.visible ? "إخفاء" : "إظهار"}
                          className="rounded p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-100"
                        >
                          {ent.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-rose-400" />
                          )}
                        </button>
                        <button
                          onClick={() => onToggleEntityLocked(ent.id)}
                          title={ent.locked ? "فك القفل" : "قفل العنصر"}
                          className="rounded p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-100"
                        >
                          {ent.locked ? (
                            <Lock className="h-3.5 w-3.5 text-amber-400" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => onDeleteEntity(ent.id)}
                          title="حذف من المشهد"
                          className="rounded p-1 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="group overflow-hidden rounded border border-[#242e42] bg-[#141b27] hover:border-amber-500/50 transition"
                >
                  {/* Real Visual 3D Thumbnail */}
                  <div className="relative h-20 w-full bg-[#0b0f17] overflow-hidden">
                    {thumbnails[asset.id] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbnails[asset.id]}
                        alt={asset.nameAr}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-slate-500">
                        معاينة 3D...
                      </div>
                    )}
                    {asset.rigged && (
                      <span className="absolute top-1.5 right-1.5 rounded bg-amber-500/90 px-1.5 py-0.5 text-[9px] font-bold text-slate-950">
                        هيكل مفصلي Rigged
                      </span>
                    )}
                    {asset.destructible && (
                      <span className="absolute top-1.5 right-1.5 rounded bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                        قابل للتحطم
                      </span>
                    )}
                  </div>

                  {/* Details & Action */}
                  <div className="p-2 space-y-1.5">
                    <div>
                      <div className="text-xs font-semibold text-slate-100 leading-snug">
                        {asset.nameAr}
                      </div>
                      <div className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                        {asset.descriptionAr}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 pt-0.5">
                      {asset.category === "audio" && (
                        <button
                          onClick={() => onPreviewAudioAsset(asset.id)}
                          className="flex items-center gap-1 rounded border border-[#2c3850] bg-[#1b2434] px-2 py-1 text-[10px] text-sky-300 hover:border-sky-400"
                        >
                          <Play className="h-3 w-3" />
                          <span>استماع</span>
                        </button>
                      )}
                      <button
                        onClick={() => onAddOrApplyAsset(asset)}
                        className="flex flex-1 items-center justify-center gap-1 rounded bg-[#1f293d] border border-[#31405c] py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500 hover:text-slate-950 hover:border-amber-500 transition"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{getActionLabel(asset.category)}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}

            {activeCategory !== "outliner" && (
              <div className="rounded border border-[#20293a] bg-[#0c1018] p-2 text-[10px] text-slate-400 leading-relaxed">
                ملاحظة تقنية: تعمل أصول الاستوديو بنظام النماذج الإجرائية متعددة الأجزاء والهياكل المفصلية (Procedural Multi-Part Rigged 3D) لضمان سرعة التحميل الفورية ودعم التحريك الكامل دون ملفات خارجية مفقودة.
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
