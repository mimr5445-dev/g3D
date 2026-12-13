import {
  buildProjectFromScenarioBlueprint,
  ScenarioBlueprint,
} from "./scenarioLibrary";
import {
  CameraShotPreset,
  CharacterAction,
  ColorLUTId,
  LightingPresetId,
  StudioMode,
  ValidationResult,
} from "./types";
import { validateAndMigrateProjectJson } from "./validation";

export interface AiDirectorReport {
  success: boolean;
  validation: ValidationResult;
  resolvedSummary: {
    environmentId: string;
    lighting: LightingPresetId;
    shotsCount: number;
    entitiesIds: string[];
    vfxIds: string[];
    audioIds: string[];
  };
}

const UNSUPPORTED_KEYWORDS: { pattern: RegExp; reasonAr: string }[] = [
  { pattern: /تنين|ديناصور|وحش فضائي|dragon|dinosaur|alien monster/i, reasonAr: "العنصر المطلوب (مخلوق خيالي/فضائي) غير موجود في كتالوج الأصول المعتمد حالياً." },
  { pattern: /مركبة فضائية|سفينة فضاء|محطة فضاء|spaceship|ufo/i, reasonAr: "أصول الفضاء الخارجي غير مدرجة في كتالوج المركبات الحالي." },
];

export function compileTextPromptToScenario(promptText: string): AiDirectorReport {
  const text = (promptText || "").trim();
  if (text.length < 6) {
    return {
      success: false,
      validation: {
        valid: false,
        errors: ["يرجى كتابة وصف واضح للمشهد لا يقل عن جملة قصيرة تحدد البيئة أو الحدث."],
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
    };
  }

  // Reject unsupported catalog inventions explicitly
  const unsupportedErrors: string[] = [];
  for (const rule of UNSUPPORTED_KEYWORDS) {
    if (rule.pattern.test(text)) {
      unsupportedErrors.push(rule.reasonAr);
    }
  }
  if (unsupportedErrors.length > 0) {
    return {
      success: false,
      validation: {
        valid: false,
        errors: unsupportedErrors,
        warnings: ["يمنع النظام اختراع أصول غير موجودة في كتالوج المحرك لضمان قابلية التشغيل الكاملة."],
      },
      resolvedSummary: {
        environmentId: "",
        lighting: "dramatic",
        shotsCount: 0,
        entitiesIds: [],
        vfxIds: [],
        audioIds: [],
      },
    };
  }

  // 1. Detect Environment from Catalog
  let environmentId = "env_modern_city";
  let studioMode: StudioMode = "cinematic";
  if (/ميناء|مرفأ|رصيف بحري|harbor|port/i.test(text)) {
    environmentId = "env_seaport_harbor";
  } else if (/ساحل|شاطئ|بحر مفتوح|منارة|coast|sea/i.test(text)) {
    environmentId = "env_coastal_shore";
  } else if (/صحراء|كثبان|رمال|قافلة|desert/i.test(text)) {
    environmentId = "env_desert_dunes";
  } else if (/جبل|جبال|قمم|ممر جبلي|mountain/i.test(text)) {
    environmentId = "env_mountain_pass";
  } else if (/غابة|أشجار|forest/i.test(text)) {
    environmentId = "env_dense_forest";
  } else if (/مطار|مدرج|قاعدة جوية|airport|runway/i.test(text)) {
    environmentId = "env_airbase_runway";
  } else if (/مصنع|صناع|طاقة|خزان|industrial|factory/i.test(text)) {
    environmentId = "env_industrial_zone";
  } else if (/معركة|جبهة|تحصينات|battlefield/i.test(text)) {
    environmentId = "env_battlefield_front";
    studioMode = "geopolitical";
  } else if (/غرفة قيادة|غرفة عمليات|مركز قيادة|command/i.test(text)) {
    environmentId = "env_command_center";
    studioMode = "geopolitical";
  } else if (/خريطة|حدود|دول|جغرافي|إقليم|map|geo/i.test(text)) {
    environmentId = "env_tactical_world_map";
    studioMode = "geopolitical";
  } else if (/شارع|زقاق|حي|مطاردة|street|alley/i.test(text)) {
    environmentId = "env_street_alley";
  }

  if (/وثائقي|تفسيري|إحصائ|بيانات|documentary/i.test(text)) {
    studioMode = "documentary";
  }

  // 2. Detect Time of Day, Weather & Lighting Preset
  let timeOfDay: ScenarioBlueprint["timeOfDay"] = "night";
  let lighting: LightingPresetId = "dramatic";
  let lut: ColorLUTId = "cinematic";

  if (/ليل|ليلي|مساء|قمر|night/i.test(text)) {
    timeOfDay = "night";
    lighting = "night";
    lut = "night";
  } else if (/غروب|شفق|ذهبي|sunset/i.test(text)) {
    timeOfDay = "sunset";
    lighting = "sunset";
    lut = "warm";
  } else if (/عاصف|ممطر|برق|storm|rain/i.test(text)) {
    timeOfDay = "storm";
    lighting = "rainy";
    lut = "cold";
  } else if (/نهار|صباح|شمس|day/i.test(text)) {
    timeOfDay = "day";
    lighting = "daylight";
    lut = studioMode === "documentary" ? "documentary" : "filmic";
  }

  let weather: ScenarioBlueprint["weather"] = "clear";
  if (/ضباب|fog/i.test(text)) weather = "fog";
  if (/مطر|أمطار|عاصف|rain|storm/i.test(text)) weather = "storm";
  if (/غبار|رمال|dust/i.test(text)) weather = "dust";

  // 3. Detect Entities (Characters, Vehicles, Aircraft, Ships, Props)
  const entitiesSpec: ScenarioBlueprint["entitiesSpec"] = [];

  if (/سفينة|فرقاطة|باخرة|ship|vessel/i.test(text)) {
    entitiesSpec.push({
      name: "سفينة الميناء الرئيسية",
      assetId: "sea_destroyer_ship",
      kind: "vehicle",
      pos: [5, 0, -22],
      endPos: [5, 0, 10],
    });
  }
  if (/زورق|قارب|boat/i.test(text)) {
    entitiesSpec.push({
      name: "زورق المرافقة البحري",
      assetId: "sea_patrol_boat",
      kind: "vehicle",
      pos: [11, 0, -16],
      endPos: [11, 0, 14],
    });
  }
  if (/دبابة|دبابات|tank/i.test(text)) {
    entitiesSpec.push({
      name: "دبابة قتال رئيسية",
      assetId: "veh_tank_mbt",
      kind: "vehicle",
      pos: [-3, 0, -14],
      endPos: [-2, 0, 5],
    });
  }
  if (/مدرعة|آليات|مدرعات|apc/i.test(text)) {
    entitiesSpec.push({
      name: "مدرعة تكتيكية 8×8",
      assetId: "veh_apc_armored",
      kind: "vehicle",
      pos: [3, 0, -16],
      endPos: [3, 0, 4],
    });
  }
  if (/قافلة|عربة عسكرية|همفي|convoy/i.test(text)) {
    entitiesSpec.push({
      name: "عربة القافلة المتقدمة",
      assetId: "veh_military_humvee",
      kind: "vehicle",
      pos: [0, 0, -18],
      endPos: [0, 0, 14],
    });
  }
  if (/شاحنة|نقل بري|truck/i.test(text)) {
    entitiesSpec.push({
      name: "شاحنة نقل لوجستي",
      assetId: "veh_truck_logistics",
      kind: "vehicle",
      pos: [-4, 0, -16],
      endPos: [-4, 0, 12],
    });
  }
  if (/سيارة|مطاردة|مركبة مدنية|car|sedan/i.test(text)) {
    entitiesSpec.push({
      name: "سيارة المشهد الرئيسية",
      assetId: "veh_sedan_civil",
      kind: "vehicle",
      pos: [-1.5, 0, -16],
      endPos: [-1.5, 0, 14],
    });
  }
  if (/مقاتلة|طائرة حربية|سرب جوي|fighter|jet/i.test(text)) {
    entitiesSpec.push({
      name: "طائرة مقاتلة نفاثة",
      assetId: "air_fighter_jet",
      kind: "aircraft",
      pos: [0, 7, -26],
      endPos: [0, 8, 24],
    });
  } else if (/طائرة|هبوط طائرة|plane|aircraft/i.test(text)) {
    entitiesSpec.push({
      name: "طائرة نقل استراتيجي",
      assetId: "air_transport_cargo",
      kind: "aircraft",
      pos: [0, 8, -28],
      endPos: [0, 0, 10],
    });
  }
  if (/مروحية|هليكوبتر|helicopter/i.test(text)) {
    entitiesSpec.push({
      name: "مروحية العمليات",
      assetId: "air_heli_tactical",
      kind: "aircraft",
      pos: [-5, 7, -12],
      endPos: [-4, 4.5, 2],
    });
  }

  // Characters & Actions
  const detectedAction: CharacterAction = /ركض|يركض|هروب|run/i.test(text)
    ? "run"
    : /تسلل|sneak/i.test(text)
      ? "sneak"
      : /حوار|يتحدث|شرح|talk/i.test(text)
        ? "talk"
        : /إشارة|يشير|توجيه|point/i.test(text)
          ? "point"
          : /تحية|salute/i.test(text)
            ? "salute"
            : /مشي|يمشي|يتقدم|يدخل|walk/i.test(text)
              ? "walk"
              : "idle";

  if (/جندي|جنود|قوات|soldier/i.test(text)) {
    entitiesSpec.push({
      name: "جندي العمليات",
      assetId: "char_soldier_tactical",
      kind: "character",
      pos: [-1.5, 0, -6],
      endPos: detectedAction === "walk" || detectedAction === "run" ? [-1.5, 0, 4] : undefined,
      action: detectedAction,
    });
  }
  if (/قائد تاريخي|تاريخي|تراثي/i.test(text)) {
    entitiesSpec.push({
      name: "القائد التاريخي",
      assetId: "char_historical_leader",
      kind: "character",
      pos: [0, 0, 1],
      action: "point",
    });
  } else if (/قائد|ضابط|commander/i.test(text)) {
    entitiesSpec.push({
      name: "قائد الميدان",
      assetId: "char_commander_officer",
      kind: "character",
      pos: [1.8, 0, 1.5],
      action: "point",
    });
  }
  if (/مراسلة|مقدمة|باحثة|وثائقي/i.test(text)) {
    entitiesSpec.push({
      name: "المراسلة الوثائقية ليلى",
      assetId: "char_journalist_female",
      kind: "character",
      pos: [0, 0, 2],
      action: "talk",
      expression: "speaking",
    });
  }
  if (/مسعف|إنقاذ|medic/i.test(text)) {
    entitiesSpec.push({
      name: "مسعف الإنقاذ",
      assetId: "char_civilian_medic",
      kind: "character",
      pos: [-2, 0, -3],
      endPos: [0, 0, 1],
      action: "run",
    });
  }
  if (entitiesSpec.length === 0 || /شخصية|بطل|رجل|راكان/i.test(text)) {
    const onPier = environmentId === "env_seaport_harbor";
    entitiesSpec.push({
      name: "راكان",
      assetId: "char_hero_male",
      kind: "character",
      pos: onPier ? [-10, 1.75, -4] : [0, 0, -6],
      endPos: onPier ? [-10, 1.75, 3] : [0, 0, 2],
      action: detectedAction === "idle" ? "walk" : detectedAction,
      expression: "determined",
    });
  }

  if (environmentId === "env_tactical_world_map") {
    entitiesSpec.push({
      name: "مؤشر الموقع الاستراتيجي",
      assetId: "prop_map_marker",
      kind: "prop",
      pos: [0, 0.5, 0],
      routeTarget: [8, 0.5, 4],
      color: "#eab308",
    });
  }

  // 4. Detect VFX
  const vfxIds: string[] = [];
  if (/انفجار|explosion/i.test(text)) {
    entitiesSpec.push({
      name: "انفجار سينمائي",
      assetId: "vfx_explosion",
      kind: "vfx",
      pos: [0, 0.5, 0],
      vfxStart: 3.0,
      vfxDur: 3.5,
      vfxRadius: 1.6,
    });
    vfxIds.push("vfx_explosion");
  }
  if (/دخان|smoke/i.test(text)) {
    entitiesSpec.push({
      name: "عمود دخان",
      assetId: "vfx_smoke_plume",
      kind: "vfx",
      pos: [0.5, 0.3, 0],
      vfxStart: 0,
      vfxDur: 12,
    });
    vfxIds.push("vfx_smoke_plume");
  }
  if (/ضباب|fog/i.test(text)) {
    entitiesSpec.push({
      name: "ضباب خفيف",
      assetId: "vfx_fog_bank",
      kind: "vfx",
      pos: [0, 0.2, 0],
      vfxStart: 0,
      vfxDur: 12,
      vfxRadius: 1.4,
    });
    vfxIds.push("vfx_fog_bank");
  }
  if (/مطر|أمطار|rain/i.test(text)) {
    entitiesSpec.push({
      name: "هطول أمطار",
      assetId: "vfx_rain",
      kind: "vfx",
      pos: [0, 0, 0],
      vfxStart: 0,
      vfxDur: 12,
    });
    vfxIds.push("vfx_rain");
  }
  if (/برق|صاعقة|lightning/i.test(text)) {
    entitiesSpec.push({
      name: "وميض برق",
      assetId: "vfx_lightning",
      kind: "vfx",
      pos: [4, 0, -8],
      vfxStart: 2,
      vfxDur: 9,
    });
    vfxIds.push("vfx_lightning");
  }

  // 5. Build Camera Sequence based on prompt camera cues
  let firstCam: CameraShotPreset = "establishing";
  let secondCam: CameraShotPreset = "tracking";
  let thirdCam: CameraShotPreset = "closeup";

  if (/خريطة|عمودية|top/i.test(text)) firstCam = "top_view";
  else if (/جوية|واسعة|تأسيسية|wide|aerial/i.test(text)) firstCam = "establishing";

  if (/مدار|دوران|orbit/i.test(text)) secondCam = "orbit";
  else if (/كرين|رافعة|crane/i.test(text)) secondCam = "crane";
  else if (/اقتراب|dolly/i.test(text)) secondCam = "dolly_in";

  if (/قريبة|مقربة|close/i.test(text)) thirdCam = "dolly_in";
  else if (/متوسطة|medium/i.test(text)) thirdCam = "medium";

  // Select appropriate Audio
  const musicId =
    studioMode === "documentary"
      ? "aud_doc_ambient"
      : studioMode === "geopolitical"
        ? "aud_military_march"
        : /مطاردة|انفجار|عاصفة/.test(text)
          ? "aud_tense_thriller"
          : "aud_cinematic_epic";

  const sfxId = /انفجار/.test(text)
    ? "sfx_explosion_boom"
    : /سفينة|ميناء|بحر/.test(text)
      ? "sfx_harbor_horn"
      : /مطر|عاصفة|برق/.test(text)
        ? "sfx_rain_thunder"
        : /طائرة|مروحية|مقاتلة/.test(text)
          ? "sfx_jet_heli"
          : /سيارة|مدرعة|دبابة|قافلة/.test(text)
            ? "sfx_engine_roar"
            : undefined;

  const blueprint: ScenarioBlueprint = {
    id: `ai_${Date.now().toString(36)}`,
    titleAr: text.slice(0, 48) + (text.length > 48 ? "..." : ""),
    descriptionAr: text,
    category: studioMode === "documentary" ? "documentary" : studioMode === "geopolitical" ? "military_historical" : "cinematic",
    studioMode,
    duration: 12,
    environmentId,
    timeOfDay,
    weather,
    characterCount: entitiesSpec.filter((e) => e.kind === "character").length,
    tags: ["توليد ذكي"],
    shotsSpec: [
      {
        name: "اللقطة 1: لقطة جوية واسعة تأسيسية",
        duration: 4,
        camera: firstCam,
        lighting,
        lut,
        transition: "dissolve",
        overlayTitle: studioMode === "documentary" || studioMode === "geopolitical" ? text.slice(0, 42) : undefined,
        overlayStyle: studioMode === "geopolitical" ? "geo_callout" : "doc_lower_third",
      },
      {
        name: "اللقطة 2: متابعة الحركة الرئيسية",
        duration: 4,
        camera: secondCam,
        lighting,
        lut,
        transition: "dissolve",
      },
      {
        name: "اللقطة 3: لقطة قريبة سينمائية",
        duration: 4,
        camera: thirdCam,
        lighting,
        lut,
        dof: true,
      },
    ],
    entitiesSpec,
    musicId,
    sfxId,
    subtitleText: text.slice(0, 75),
  };

  const rawProject = buildProjectFromScenarioBlueprint(blueprint);
  const validation = validateAndMigrateProjectJson(rawProject);

  return {
    success: validation.valid,
    validation,
    resolvedSummary: {
      environmentId,
      lighting,
      shotsCount: rawProject.shots.length,
      entitiesIds: entitiesSpec.map((e) => e.assetId),
      vfxIds,
      audioIds: sfxId ? [musicId, sfxId] : [musicId],
    },
  };
}
