import {
  LightingPresetId,
  LightType,
  SceneLightSource,
  ShotShadowSettings,
} from "./types";

export const LIGHTING_PRESETS: {
  id: LightingPresetId;
  labelAr: string;
  skyColor: string;
  fogColor: string;
}[] = [
  { id: "daylight", labelAr: "ضوء النهار الساطع (Daylight)", skyColor: "#38bdf8", fogColor: "#bae6fd" },
  { id: "sunset", labelAr: "غروب الشمس الذهبي (Golden Sunset)", skyColor: "#c2410c", fogColor: "#fb923c" },
  { id: "night", labelAr: "الليل السينمائي (Moonlit Night)", skyColor: "#060b19", fogColor: "#0f172a" },
  { id: "studio", labelAr: "إضاءة استوديو احترافية (Three-Point Studio)", skyColor: "#18181b", fogColor: "#27272a" },
  { id: "dramatic", labelAr: "إضاءة سينمائية درامية (Dramatic Contrast)", skyColor: "#090d16", fogColor: "#1e293b" },
  { id: "backlight", labelAr: "إضاءة خلفية حوافية (Rim Backlight)", skyColor: "#0f172a", fogColor: "#1e1b4b" },
  { id: "rainy", labelAr: "إضاءة مشهد ممطر ملبد (Rainy Overcast)", skyColor: "#1e293b", fogColor: "#334155" },
];

export function kelvinToHex(kelvin: number): string {
  const temp = Math.max(1500, Math.min(12000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function createDefaultShadows(): ShotShadowSettings {
  return {
    enabled: true,
    softShadows: true,
    resolution: 1024,
    bias: -0.0004,
    intensity: 0.78,
    contactShadows: true,
  };
}

export function createLightSource(
  type: LightType,
  index = 1,
  overrides: Partial<SceneLightSource> = {}
): SceneLightSource {
  const labels: Record<LightType, string> = {
    ambient: "إضاءة محيطية Ambient",
    directional: "ضوء اتجاهي Directional",
    point: "ضوء نقطي Point",
    spot: "كشاف بؤري Spot",
    area: "إضاءة مساحية Area",
  };
  return {
    id: `lgt_${type}_${Date.now().toString(36)}_${index}`,
    name: `${labels[type]} #${index}`,
    type,
    enabled: true,
    position:
      type === "directional"
        ? { x: 14, y: 20, z: 12 }
        : type === "spot"
          ? { x: -6, y: 10, z: 8 }
          : { x: 0, y: 6, z: 4 },
    target: { x: 0, y: 1, z: 0 },
    color: "#ffffff",
    temperature: 5600,
    intensity: type === "ambient" ? 0.55 : type === "directional" ? 1.8 : 2.2,
    distance: 45,
    angle: 38,
    castShadow: type !== "ambient",
    ...overrides,
  };
}

export function buildLightsForPreset(preset: LightingPresetId, seed = "s"): SceneLightSource[] {
  switch (preset) {
    case "daylight":
      return [
        {
          id: `l_${seed}_amb`,
          name: "إضاءة السماء المحيطية",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 10, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#dbeafe",
          temperature: 6200,
          intensity: 0.75,
          distance: 60,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_sun`,
          name: "شمس الظهيرة الرئيسية",
          type: "directional",
          enabled: true,
          position: { x: 18, y: 26, z: 14 },
          target: { x: 0, y: 0, z: 0 },
          color: "#fffbeb",
          temperature: 5600,
          intensity: 2.1,
          distance: 80,
          angle: 45,
          castShadow: true,
        },
      ];
    case "sunset":
      return [
        {
          id: `l_${seed}_amb`,
          name: "وهج الشفق المحيطي",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 8, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#fed7aa",
          temperature: 3400,
          intensity: 0.5,
          distance: 60,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_sun`,
          name: "شمس الغروب الذهبية",
          type: "directional",
          enabled: true,
          position: { x: -24, y: 8, z: -12 },
          target: { x: 0, y: 1, z: 0 },
          color: "#fb923c",
          temperature: 2900,
          intensity: 2.4,
          distance: 80,
          angle: 45,
          castShadow: true,
        },
        {
          id: `l_${seed}_fill`,
          name: "إضاءة تعبئة باردة",
          type: "area",
          enabled: true,
          position: { x: 10, y: 7, z: 10 },
          target: { x: 0, y: 1, z: 0 },
          color: "#60a5fa",
          temperature: 7500,
          intensity: 0.85,
          distance: 40,
          angle: 50,
          castShadow: false,
        },
      ];
    case "night":
      return [
        {
          id: `l_${seed}_amb`,
          name: "ضوء الليل الخافت",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 10, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#1e3a8a",
          temperature: 8200,
          intensity: 0.35,
          distance: 60,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_moon`,
          name: "ضوء القمر الفضي",
          type: "directional",
          enabled: true,
          position: { x: -14, y: 20, z: 12 },
          target: { x: 0, y: 0, z: 0 },
          color: "#93c5fd",
          temperature: 7800,
          intensity: 1.25,
          distance: 70,
          angle: 45,
          castShadow: true,
        },
        {
          id: `l_${seed}_lamp`,
          name: "إنارة دافئة موقعية",
          type: "point",
          enabled: true,
          position: { x: 4, y: 5, z: 3 },
          target: { x: 0, y: 1, z: 0 },
          color: "#fbbf24",
          temperature: 3200,
          intensity: 2.2,
          distance: 28,
          angle: 40,
          castShadow: true,
        },
      ];
    case "studio":
      return [
        {
          id: `l_${seed}_amb`,
          name: "إضاءة استوديو أساسية",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 8, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#e2e8f0",
          temperature: 5500,
          intensity: 0.55,
          distance: 50,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_key`,
          name: "Key Light رئيسي",
          type: "spot",
          enabled: true,
          position: { x: 8, y: 11, z: 9 },
          target: { x: 0, y: 1.5, z: 0 },
          color: "#fff7ed",
          temperature: 5200,
          intensity: 2.6,
          distance: 45,
          angle: 42,
          castShadow: true,
        },
        {
          id: `l_${seed}_fill`,
          name: "Fill Softbox تعبئة",
          type: "area",
          enabled: true,
          position: { x: -9, y: 7, z: 8 },
          target: { x: 0, y: 1.5, z: 0 },
          color: "#bae6fd",
          temperature: 6500,
          intensity: 1.1,
          distance: 40,
          angle: 55,
          castShadow: false,
        },
        {
          id: `l_${seed}_rim`,
          name: "Rim Light حوافي",
          type: "directional",
          enabled: true,
          position: { x: -4, y: 10, z: -12 },
          target: { x: 0, y: 1.5, z: 0 },
          color: "#fde68a",
          temperature: 4400,
          intensity: 1.3,
          distance: 50,
          angle: 35,
          castShadow: false,
        },
      ];
    case "dramatic":
      return [
        {
          id: `l_${seed}_amb`,
          name: "ظل محيطي عميق",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 8, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#1e293b",
          temperature: 7000,
          intensity: 0.28,
          distance: 50,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_key`,
          name: "كشاف درامي حاد",
          type: "spot",
          enabled: true,
          position: { x: 9, y: 14, z: 6 },
          target: { x: 0, y: 1.2, z: 0 },
          color: "#f59e0b",
          temperature: 3800,
          intensity: 3.1,
          distance: 50,
          angle: 34,
          castShadow: true,
        },
        {
          id: `l_${seed}_rim`,
          name: "ضوء خلفي بارد مضاد",
          type: "directional",
          enabled: true,
          position: { x: -12, y: 9, z: -14 },
          target: { x: 0, y: 1.2, z: 0 },
          color: "#38bdf8",
          temperature: 8000,
          intensity: 1.55,
          distance: 60,
          angle: 40,
          castShadow: false,
        },
      ];
    case "backlight":
      return [
        {
          id: `l_${seed}_amb`,
          name: "ضوء أمامي خافت",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 6, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#334155",
          temperature: 6400,
          intensity: 0.32,
          distance: 50,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_back`,
          name: "شعاع خلفي قوي Silhouette",
          type: "directional",
          enabled: true,
          position: { x: 0, y: 9, z: -18 },
          target: { x: 0, y: 1.5, z: 0 },
          color: "#fbbf24",
          temperature: 4100,
          intensity: 2.9,
          distance: 70,
          angle: 45,
          castShadow: true,
        },
      ];
    case "rainy":
      return [
        {
          id: `l_${seed}_amb`,
          name: "غيوم ممطرة رمادية",
          type: "ambient",
          enabled: true,
          position: { x: 0, y: 12, z: 0 },
          target: { x: 0, y: 0, z: 0 },
          color: "#64748b",
          temperature: 7400,
          intensity: 0.48,
          distance: 60,
          angle: 45,
          castShadow: false,
        },
        {
          id: `l_${seed}_sky`,
          name: "ضوء عاصفة علوي",
          type: "directional",
          enabled: true,
          position: { x: -10, y: 22, z: 8 },
          target: { x: 0, y: 0, z: 0 },
          color: "#94a3b8",
          temperature: 7600,
          intensity: 1.4,
          distance: 75,
          angle: 45,
          castShadow: true,
        },
      ];
  }
}
