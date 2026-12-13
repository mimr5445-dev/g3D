import {
  ASSET_CATALOG,
  CAMERA_PRESETS_LIST,
  CHARACTER_ACTIONS,
  DEFAULT_TIMELINE_TRACKS,
} from "./assetCatalog";
import { createDefaultShotCamera } from "./cameraSystem";
import {
  createDefaultColorGrading,
  createDefaultLayerStack,
  createDefaultPostProcessing,
} from "./colorGrading";
import { buildLightsForPreset, createDefaultShadows } from "./lightingSystem";
import { syncShotTrackClips } from "./timelineEngine";
import {
  STUDIO_SCHEMA_VERSION,
  StudioProject,
  StudioShot,
  ValidationResult,
} from "./types";

const VALID_ASSET_IDS = new Set(ASSET_CATALOG.map((a) => a.id));
const VALID_ENV_IDS = new Set(
  ASSET_CATALOG.filter((a) => a.category === "environments").map((a) => a.id)
);
const VALID_ACTIONS = new Set(CHARACTER_ACTIONS.map((a) => a.id));
const VALID_CAM_PRESETS = new Set(CAMERA_PRESETS_LIST.map((c) => c.id));

export function validateAndMigrateProjectJson(rawInput: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      valid: false,
      errors: ["بنية ملف المشروع غير صالحة: يجب أن يكون الملف كائن JSON منظمًا."],
      warnings: [],
    };
  }

  const obj = rawInput as Record<string, unknown>;
  let migratedFromVersion: number | undefined;

  const rawVersion = typeof obj.schemaVersion === "number" ? obj.schemaVersion : 1;
  if (rawVersion < STUDIO_SCHEMA_VERSION) {
    migratedFromVersion = rawVersion;
    warnings.push(
      `تمت ترقية بنية المشروع تلقائيًا من الإصدار v${rawVersion} إلى الإصدار الحديث v${STUDIO_SCHEMA_VERSION}.`
    );
  }

  if (typeof obj.name !== "string" || obj.name.trim().length === 0) {
    errors.push("حقل اسم المشروع (name) مفقود أو فارغ.");
  }

  // Validate Environment
  const envObj = (obj.environment as Record<string, unknown>) || {};
  const envAssetId =
    typeof envObj.assetId === "string" ? envObj.assetId : "env_modern_city";

  if (!VALID_ENV_IDS.has(envAssetId)) {
    errors.push(`معرّف البيئة "${envAssetId}" غير موجود في كتالوج المحرك.`);
  }

  // Validate Entities strictly against catalog
  const rawEntities = Array.isArray(obj.entities) ? obj.entities : null;
  if (!rawEntities) {
    errors.push("قائمة عناصر المشهد (entities) مفقودة أو ليست مصفوفة.");
  } else {
    rawEntities.forEach((ent, index) => {
      if (!ent || typeof ent !== "object") {
        errors.push(`العنصر رقم ${index + 1} تالف البنية.`);
        return;
      }
      const e = ent as Record<string, unknown>;
      const assetId = typeof e.assetId === "string" ? e.assetId : "";
      if (!VALID_ASSET_IDS.has(assetId)) {
        errors.push(`الأصل "${assetId}" في العنصر (${e.name || index + 1}) غير معرّف في مكتبة المحرك.`);
      }
      if (
        typeof e.characterAction === "string" &&
        !VALID_ACTIONS.has(e.characterAction as never)
      ) {
        errors.push(`الحركة "${e.characterAction}" غير مدعومة في نظام الهيكل العظمي.`);
      }
    });
  }

  // Validate Shots
  const rawShots = Array.isArray(obj.shots) ? obj.shots : null;
  if (!rawShots || rawShots.length === 0) {
    errors.push("يجب أن يحتوي السيناريو على لقطة واحدة على الأقل داخل قائمة (shots).");
  } else {
    rawShots.forEach((sh, idx) => {
      if (!sh || typeof sh !== "object") {
        errors.push(`اللقطة رقم ${idx + 1} غير صالحة.`);
        return;
      }
      const s = sh as Record<string, unknown>;
      const cam = (s.camera as Record<string, unknown>) || {};
      if (
        typeof cam.preset === "string" &&
        !VALID_CAM_PRESETS.has(cam.preset as never)
      ) {
        errors.push(`وضع الكاميرا "${cam.preset}" في اللقطة (${s.name || idx + 1}) غير موجود.`);
      }
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, migratedFromVersion };
  }

  // Construct upgraded v3 StudioProject safely
  const now = new Date().toISOString();
  const upgradedShots: StudioShot[] = (rawShots as Record<string, unknown>[]).map(
    (s, idx) => {
      const shotId = typeof s.id === "string" ? s.id : `shot_mig_${idx + 1}`;
      const preset =
        typeof s.lightingPreset === "string"
          ? (s.lightingPreset as StudioShot["lightingPreset"])
          : "dramatic";
      const existingLights = Array.isArray(s.lights)
        ? (s.lights as StudioShot["lights"])
        : buildLightsForPreset(preset, shotId);
      const existingShadows =
        s.shadows && typeof s.shadows === "object"
          ? { ...createDefaultShadows(), ...(s.shadows as object) }
          : createDefaultShadows();
      const existingCam =
        s.camera && typeof s.camera === "object"
          ? {
              ...createDefaultShotCamera("wide"),
              ...(s.camera as object),
            }
          : createDefaultShotCamera("wide");
      const existingGrade =
        s.colorGrading && typeof s.colorGrading === "object"
          ? { ...createDefaultColorGrading(), ...(s.colorGrading as object) }
          : createDefaultColorGrading();
      const existingPost =
        s.postProcessing && typeof s.postProcessing === "object"
          ? { ...createDefaultPostProcessing(), ...(s.postProcessing as object) }
          : createDefaultPostProcessing();
      const existingLayers = Array.isArray(s.layers) && s.layers.length > 0
        ? (s.layers as StudioShot["layers"])
        : createDefaultLayerStack(`${shotId}_ly`);

      return {
        id: shotId,
        name: typeof s.name === "string" ? s.name : `لقطة ${idx + 1}`,
        notes: typeof s.notes === "string" ? s.notes : "",
        startTime: typeof s.startTime === "number" ? s.startTime : idx * 4,
        duration: typeof s.duration === "number" && s.duration > 0 ? s.duration : 4,
        lightingPreset: preset,
        lights: existingLights,
        shadows: existingShadows,
        camera: existingCam,
        colorGrading: existingGrade,
        postProcessing: existingPost,
        layers: existingLayers,
      };
    }
  );

  const project: StudioProject = syncShotTrackClips({
    id: typeof obj.id === "string" ? obj.id : `proj_imp_${Date.now().toString(36)}`,
    schemaVersion: STUDIO_SCHEMA_VERSION,
    name: String(obj.name),
    description: typeof obj.description === "string" ? obj.description : "",
    studioMode:
      typeof obj.studioMode === "string"
        ? (obj.studioMode as StudioProject["studioMode"])
        : "cinematic",
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : now,
    updatedAt: now,
    duration: typeof obj.duration === "number" && obj.duration > 0 ? obj.duration : 12,
    fps: obj.fps === 24 || obj.fps === 60 ? obj.fps : 30,
    aspectRatio:
      obj.aspectRatio === "9:16" || obj.aspectRatio === "1:1"
        ? obj.aspectRatio
        : "16:9",
    resolution:
      obj.resolution === "720p" ||
      obj.resolution === "1440p" ||
      obj.resolution === "4k"
        ? obj.resolution
        : "1080p",
    loopStart: typeof obj.loopStart === "number" ? obj.loopStart : 0,
    loopEnd: typeof obj.loopEnd === "number" ? obj.loopEnd : 12,
    loopEnabled: obj.loopEnabled !== false,
    environment: {
      assetId: envAssetId,
      timeOfDay:
        typeof envObj.timeOfDay === "string"
          ? (envObj.timeOfDay as StudioProject["environment"]["timeOfDay"])
          : "night",
      weather:
        typeof envObj.weather === "string"
          ? (envObj.weather as StudioProject["environment"]["weather"])
          : "clear",
      groundColor: typeof envObj.groundColor === "string" ? envObj.groundColor : "",
      skyColor: typeof envObj.skyColor === "string" ? envObj.skyColor : "#090d16",
      fogDensity: typeof envObj.fogDensity === "number" ? envObj.fogDensity : 0.012,
      waterLevel: 0,
      windStrength: 0.3,
      mapShowBorders: envObj.mapShowBorders !== false,
      mapShowGrid: envObj.mapShowGrid !== false,
    },
    entities: (rawEntities as StudioProject["entities"]).map((e, i) => ({
      ...e,
      id: e.id || `ent_imp_${i}`,
      visible: e.visible !== false,
      locked: Boolean(e.locked),
      position: e.position || { x: 0, y: 0, z: 0 },
      rotation: e.rotation || { x: 0, y: 0, z: 0 },
      scale: e.scale || { x: 1, y: 1, z: 1 },
      castShadow: e.castShadow !== false,
      receiveShadow: e.receiveShadow !== false,
      keyframes: Array.isArray(e.keyframes) ? e.keyframes : [],
    })),
    shots: upgradedShots,
    tracks:
      Array.isArray(obj.tracks) && obj.tracks.length > 0
        ? (obj.tracks as StudioProject["tracks"])
        : JSON.parse(JSON.stringify(DEFAULT_TIMELINE_TRACKS)),
    clips: Array.isArray(obj.clips) ? (obj.clips as StudioProject["clips"]) : [],
  });

  return {
    valid: true,
    errors: [],
    warnings,
    migratedFromVersion,
    project,
  };
}
