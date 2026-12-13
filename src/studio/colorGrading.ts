import {
  ColorLUTId,
  CompositingLayer,
  ShotColorGrading,
  ShotPostProcessing,
} from "./types";

export const COLOR_LUT_PROFILES: {
  id: ColorLUTId;
  labelAr: string;
  labelEn: string;
  swatch: string;
  grading: Partial<ShotColorGrading>;
}[] = [
  {
    id: "none",
    labelAr: "قياسي محايد (Rec.709)",
    labelEn: "Neutral Rec.709",
    swatch: "linear-gradient(135deg,#475569,#94a3b8)",
    grading: { contrast: 0, saturation: 0, temperature: 0, tint: 0 },
  },
  {
    id: "cinematic",
    labelAr: "سينمائي برتقالي/تيل (Cinematic)",
    labelEn: "Cinematic Teal & Orange",
    swatch: "linear-gradient(135deg,#0f766e,#f59e0b)",
    grading: {
      contrast: 22,
      highlights: 8,
      shadows: -16,
      saturation: 10,
      temperature: 8,
      liftWheel: { r: -0.08, g: 0.03, b: 0.14 },
      gainWheel: { r: 0.12, g: 0.04, b: -0.06 },
    },
  },
  {
    id: "filmic",
    labelAr: "فيلمي ناعم (Filmic Kodak)",
    labelEn: "Filmic Soft Roll-off",
    swatch: "linear-gradient(135deg,#44403c,#d6d3d1)",
    grading: {
      contrast: 14,
      highlights: -18,
      blacks: 8,
      saturation: -6,
      temperature: 6,
      gamma: 1.06,
    },
  },
  {
    id: "warm",
    labelAr: "دافئ ذهبي (Warm Golden)",
    labelEn: "Warm Amber",
    swatch: "linear-gradient(135deg,#92400e,#fbbf24)",
    grading: {
      exposure: 0.1,
      contrast: 10,
      saturation: 14,
      temperature: 34,
      tint: 6,
    },
  },
  {
    id: "cold",
    labelAr: "بارد فولاذي (Cold Steel)",
    labelEn: "Cold Arctic",
    swatch: "linear-gradient(135deg,#1e3a8a,#38bdf8)",
    grading: {
      contrast: 18,
      saturation: -12,
      temperature: -36,
      tint: -6,
      liftWheel: { r: -0.06, g: 0.0, b: 0.12 },
    },
  },
  {
    id: "documentary",
    labelAr: "وثائقي واضح (Documentary Crisp)",
    labelEn: "Documentary Natural",
    swatch: "linear-gradient(135deg,#1e293b,#38bdf8)",
    grading: {
      exposure: 0.08,
      contrast: 12,
      whites: 10,
      vibrance: 16,
      saturation: 4,
    },
  },
  {
    id: "night",
    labelAr: "ليلي تكتيكي (Night Ops)",
    labelEn: "Moonlight Night",
    swatch: "linear-gradient(135deg,#020617,#1d4ed8)",
    grading: {
      exposure: -0.25,
      contrast: 26,
      shadows: -20,
      saturation: -22,
      temperature: -28,
    },
  },
  {
    id: "high_contrast",
    labelAr: "تباين درامي عالٍ (High Contrast)",
    labelEn: "Stark High Contrast",
    swatch: "linear-gradient(135deg,#09090b,#fafafa)",
    grading: {
      contrast: 45,
      whites: 20,
      blacks: -25,
      saturation: -8,
    },
  },
  {
    id: "desaturated",
    labelAr: "باهت تاريخي (Desaturated Bleach)",
    labelEn: "Bleach Bypass",
    swatch: "linear-gradient(135deg,#27272a,#a1a1aa)",
    grading: {
      contrast: 24,
      saturation: -58,
      vibrance: -25,
      temperature: -8,
    },
  },
];

export function createDefaultColorGrading(lut: ColorLUTId = "none"): ShotColorGrading {
  const base: ShotColorGrading = {
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    saturation: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    gamma: 1.0,
    hueShift: 0,
    lut,
    curves: { shadows: 0, midtones: 0, highlights: 0 },
    liftWheel: { r: 0, g: 0, b: 0 },
    gammaWheel: { r: 0, g: 0, b: 0 },
    gainWheel: { r: 0, g: 0, b: 0 },
  };
  if (lut !== "none") {
    const profile = COLOR_LUT_PROFILES.find((p) => p.id === lut);
    if (profile) {
      return {
        ...base,
        ...profile.grading,
        lut,
        liftWheel: profile.grading.liftWheel || base.liftWheel,
        gammaWheel: profile.grading.gammaWheel || base.gammaWheel,
        gainWheel: profile.grading.gainWheel || base.gainWheel,
      };
    }
  }
  return base;
}

export function applyLutProfileToGrading(
  current: ShotColorGrading,
  lut: ColorLUTId
): ShotColorGrading {
  return createDefaultColorGrading(lut);
}

export function createDefaultPostProcessing(): ShotPostProcessing {
  return {
    bloom: { enabled: true, intensity: 0.32, threshold: 0.72, radius: 14 },
    vignette: { enabled: true, intensity: 0.34 },
    depthOfField: { enabled: false, intensity: 0.38 },
    motionBlur: { enabled: false, intensity: 0.25 },
    ambientOcclusion: { enabled: true, intensity: 0.3 },
    filmGrain: { enabled: false, intensity: 0.16 },
    chromaticAberration: { enabled: false, intensity: 0.22 },
    sharpen: { enabled: false, intensity: 0.25 },
    toneMapping: { enabled: true, mode: "aces", exposure: 1.05 },
    fog: { enabled: true, intensity: 0.25, color: "#0f172a", density: 0.015 },
    colorCorrection: { enabled: true, intensity: 1.0 },
  };
}

export function createDefaultLayerStack(seed = "ly"): CompositingLayer[] {
  const mk = (
    suffix: string,
    name: string,
    type: CompositingLayer["type"]
  ): CompositingLayer => ({
    id: `${seed}_${suffix}`,
    name,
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
  });

  // Top-to-bottom stack order (index 0 = top foreground layer)
  return [
    mk("post", "طبقة المؤثرات النهائية Post-processing", "post_processing"),
    mk("adj", "طبقة التعديلات اللونية Adjustment Layer", "adjustment_color"),
    mk("txt", "طبقة النصوص والعناوين Titles & Graphics", "text_title"),
    mk("vfx", "طبقة المؤثرات البصرية VFX", "vfx"),
    mk("lgt", "طبقة الإضاءة والظلال Lighting", "lighting"),
    mk("chr", "طبقة الشخصيات Characters", "characters"),
    mk("prp", "طبقة الأجسام والمركبات Objects & Vehicles", "props"),
    mk("scn", "طبقة المشهد ثلاثي الأبعاد 3D Environment", "scene_3d"),
    {
      ...mk("bg", "طبقة الخلفية السماوية Backdrop", "backdrop_image"),
      backdropColor: "#090d16",
    },
  ];
}

export function buildCssFilterFromGrading(
  g: ShotColorGrading,
  post: ShotPostProcessing,
  adjOpacity = 1
): string {
  const mix = (val: number, neutral: number) => neutral + (val - neutral) * adjOpacity;
  const expMult = Math.pow(2, g.exposure * 0.65);
  const brightBase =
    expMult *
    (1 + (g.whites * 0.0022 + g.highlights * 0.0018 + g.shadows * 0.0014 - g.blacks * 0.0018)) *
    (post.toneMapping.enabled ? post.toneMapping.exposure : 1);
  const brightness = Math.max(0.25, Math.min(2.6, mix(brightBase, 1)));

  const contrastVal =
    (1 + g.contrast / 100) *
    (1 + (g.curves.highlights - g.curves.shadows) * 0.5) *
    (post.ambientOcclusion.enabled ? 1 + post.ambientOcclusion.intensity * 0.12 : 1) *
    (post.sharpen.enabled ? 1 + post.sharpen.intensity * 0.14 : 1);
  const contrast = Math.max(0.3, Math.min(2.8, mix(contrastVal, 1)));

  const satVal = Math.max(
    0,
    (1 + g.saturation / 100) * (1 + g.vibrance / 140)
  );
  const saturate = Math.max(0, Math.min(3, mix(satVal, 1)));

  const hue = Math.round((g.hueShift + g.tint * 0.35) * adjOpacity);
  const sepia = g.temperature > 0 ? Math.min(0.45, (g.temperature / 100) * 0.32 * adjOpacity) : 0;

  return `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) hue-rotate(${hue}deg) sepia(${sepia.toFixed(3)})`;
}
