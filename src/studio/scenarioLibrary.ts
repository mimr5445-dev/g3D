import { DEFAULT_TIMELINE_TRACKS } from "./assetCatalog";
import { createDefaultShotCamera } from "./cameraSystem";
import {
  createDefaultColorGrading,
  createDefaultLayerStack,
  createDefaultPostProcessing,
} from "./colorGrading";
import { buildLightsForPreset, createDefaultShadows } from "./lightingSystem";
import { syncShotTrackClips } from "./timelineEngine";
import {
  CameraShotPreset,
  CharacterAction,
  ColorLUTId,
  LightingPresetId,
  ScenarioCategory,
  SceneEntity,
  STUDIO_SCHEMA_VERSION,
  StudioMode,
  StudioProject,
  StudioShot,
  TimelineClip,
} from "./types";

export interface ScenarioBlueprint {
  id: string;
  titleAr: string;
  descriptionAr: string;
  category: ScenarioCategory;
  studioMode: StudioMode;
  duration: number;
  environmentId: string;
  timeOfDay: "day" | "sunset" | "night" | "dawn" | "storm";
  weather: "clear" | "rain" | "fog" | "dust" | "storm";
  characterCount: number;
  tags: string[];
  shotsSpec: {
    name: string;
    duration: number;
    camera: CameraShotPreset;
    lighting: LightingPresetId;
    lut: ColorLUTId;
    dof?: boolean;
    shake?: number;
    transition?: "cut" | "dissolve" | "fade_black" | "wipe_horizontal" | "flash";
    overlayTitle?: string;
    overlaySubtitle?: string;
    overlayStyle?: "cinematic_sub" | "doc_lower_third" | "geo_callout" | "stat_chart" | "chapter_card" | "comparison_split";
    chartData?: { label: string; value: number; color: string }[];
  }[];
  entitiesSpec: {
    name: string;
    assetId: string;
    kind: SceneEntity["kind"];
    pos: [number, number, number];
    endPos?: [number, number, number];
    rotY?: number;
    color?: string;
    action?: CharacterAction;
    secondAction?: CharacterAction;
    expression?: SceneEntity["expression"];
    speed?: number;
    vfxStart?: number;
    vfxDur?: number;
    vfxRadius?: number;
    fractureTime?: number;
    routeTarget?: [number, number, number];
  }[];
  musicId: string;
  sfxId?: string;
  voiceoverText?: string;
  subtitleText?: string;
}

export const SCENARIO_BLUEPRINTS: ScenarioBlueprint[] = [
  // ================= 1..10 CINEMATIC SCENARIOS =================
  {
    id: "scn_01_city_night_arrival",
    titleAr: "1. وصول شخصية إلى مدينة ليلًا",
    descriptionAr: "وصول درامي لبطل المشهد إلى جادة مدينة مضاءة ليلاً مع انتقال من لقطة تأسيسية واسعة إلى لقطة تتبع قريبة.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 12,
    environmentId: "env_modern_city",
    timeOfDay: "night",
    weather: "fog",
    characterCount: 1,
    tags: ["مدينة", "ليل", "وصول", "سينمائي"],
    shotsSpec: [
      { name: "لقطة أفق المدينة ليلاً", duration: 4, camera: "establishing", lighting: "night", lut: "night", transition: "dissolve", overlayTitle: "العاصمة - منتصف الليل", overlayStyle: "chapter_card" },
      { name: "تتبع خطوات راكان", duration: 4, camera: "tracking", lighting: "dramatic", lut: "cinematic", dof: true },
      { name: "لقطة قريبة لملامح الوجه", duration: 4, camera: "closeup", lighting: "backlight", lut: "cinematic", dof: true },
    ],
    entitiesSpec: [
      { name: "راكان", assetId: "char_hero_male", kind: "character", pos: [0, 0, -10], endPos: [0, 0, 4], action: "walk", secondAction: "idle", expression: "determined", color: "#1e293b" },
      { name: "سيارة متوقفة", assetId: "veh_sedan_civil", kind: "vehicle", pos: [-3.5, 0, 2], rotY: 12, color: "#0f172a" },
      { name: "ضباب الشارع", assetId: "vfx_fog_bank", kind: "vfx", pos: [0, 0, 0], vfxStart: 0, vfxDur: 12, vfxRadius: 1.3 },
    ],
    musicId: "aud_cinematic_epic",
    subtitleText: "بعد غياب طويل.. عادت الأضواء لتكشف أسرار المدينة.",
  },
  {
    id: "scn_02_two_char_standoff",
    titleAr: "2. مواجهة بين شخصيتين",
    descriptionAr: "مواجهة مشحونة بالتوتر في حي حضري وقت الغروب مع تقطيع كاميرا احترافي من فوق الكتف ولقطات قريبة.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 12,
    environmentId: "env_street_alley",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 2,
    tags: ["مواجهة", "شخصيتين", "حوار", "دراما"],
    shotsSpec: [
      { name: "لقطة عامة للمواجهة", duration: 4, camera: "wide", lighting: "sunset", lut: "warm", transition: "cut" },
      { name: "من فوق الكتف - المتحدث الأول", duration: 4, camera: "over_shoulder", lighting: "dramatic", lut: "cinematic", dof: true },
      { name: "لقطة منخفضة حاسمة", duration: 4, camera: "low_angle", lighting: "dramatic", lut: "high_contrast", dof: true },
    ],
    entitiesSpec: [
      { name: "راكان", assetId: "char_hero_male", kind: "character", pos: [-1.2, 0, 1.5], rotY: 115, action: "talk", expression: "determined" },
      { name: "الخصم الرسمي", assetId: "char_civilian_exec", kind: "character", pos: [1.4, 0, 0.2], rotY: -65, action: "point", expression: "alert" },
      { name: "حاجز طريق", assetId: "prop_concrete_barrier", kind: "prop", pos: [0, 0, -4] },
    ],
    musicId: "aud_tense_thriller",
    subtitleText: "هذه هي الفرصة الأخيرة قبل أن تتغير قواعد اللعبة.",
  },
  {
    id: "scn_03_street_car_chase",
    titleAr: "3. مطاردة داخل شارع",
    descriptionAr: "مطاردة سيارات عالية السرعة وسط المدينة مع اهتزاز كاميرا محمولة وآثار غبار وشرر.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 10,
    environmentId: "env_street_alley",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["مطاردة", "سيارات", "أكشن", "شارع"],
    shotsSpec: [
      { name: "انطلاق المركبتين", duration: 3.5, camera: "low_angle", lighting: "night", lut: "cinematic", shake: 0.25 },
      { name: "كاميرا تتبع جانبية", duration: 3.5, camera: "tracking", lighting: "dramatic", lut: "high_contrast", shake: 0.35 },
      { name: "تجاوز الحاجز والشرر", duration: 3, camera: "crane", lighting: "night", lut: "cinematic", shake: 0.2 },
    ],
    entitiesSpec: [
      { name: "سيارة الطليعة", assetId: "veh_sedan_civil", kind: "vehicle", pos: [-1.6, 0, -18], endPos: [-1.2, 0, 22], color: "#0ea5e9" },
      { name: "مركبة الملاحقة", assetId: "veh_suv_chase", kind: "vehicle", pos: [1.5, 0, -25], endPos: [1.3, 0, 16], color: "#111827" },
      { name: "شرر احتكاك", assetId: "vfx_sparks", kind: "vfx", pos: [0, 0.5, 2], vfxStart: 4, vfxDur: 4, vfxRadius: 1.2 },
    ],
    musicId: "aud_tense_thriller",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_04_escape_pursuit",
    titleAr: "4. مشهد هروب وملاحقة",
    descriptionAr: "ركض وهروب درامي في منطقة صناعية تتبعه مركبة تكتيكية وكشافات بحث.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 11,
    environmentId: "env_industrial_zone",
    timeOfDay: "night",
    weather: "fog",
    characterCount: 2,
    tags: ["هروب", "ملاحقة", "صناعي"],
    shotsSpec: [
      { name: "ركض بين المنشآت", duration: 4, camera: "handheld", lighting: "dramatic", lut: "cold", shake: 0.32 },
      { name: "دخول مركبة الملاحقة", duration: 4, camera: "wide", lighting: "night", lut: "night" },
      { name: "تسلل واختباء خلف الصناديق", duration: 3, camera: "closeup", lighting: "backlight", lut: "cinematic", dof: true },
    ],
    entitiesSpec: [
      { name: "الشخصية الهاربة", assetId: "char_hero_male", kind: "character", pos: [0, 0, -8], endPos: [2.5, 0, 7], action: "run", secondAction: "sneak", expression: "alert" },
      { name: "حارس المجمع", assetId: "char_soldier_tactical", kind: "character", pos: [-2, 0, -14], endPos: [-1, 0, 1], action: "run" },
      { name: "مركبة الدورية", assetId: "veh_suv_chase", kind: "vehicle", pos: [-4, 0, -18], endPos: [-3, 0, -2] },
      { name: "صناديق شحن", assetId: "prop_cargo_crates", kind: "prop", pos: [3.2, 0, 8] },
    ],
    musicId: "aud_tense_thriller",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_05_vehicle_arrival",
    titleAr: "5. وصول مركبة إلى موقع محدد",
    descriptionAr: "وصول موكب رسمي وتوقفه بدقة أمام مقر العمليات واستقبال القائد.",
    category: "cinematic",
    studioMode: "creator",
    duration: 10,
    environmentId: "env_modern_city",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 2,
    tags: ["مركبة", "وصول", "رسمي"],
    shotsSpec: [
      { name: "اقتراب المركبة", duration: 5, camera: "dolly_in", lighting: "sunset", lut: "warm" },
      { name: "استقبال ومصافحة", duration: 5, camera: "medium", lighting: "sunset", lut: "filmic", dof: true },
    ],
    entitiesSpec: [
      { name: "مركبة الوفد", assetId: "veh_suv_chase", kind: "vehicle", pos: [0, 0, -16], endPos: [0, 0, -1.5], color: "#1e293b" },
      { name: "المستقبل الرسمي", assetId: "char_symbolic_statesman", kind: "character", pos: [2.4, 0, 1], rotY: -90, action: "handshake", expression: "happy" },
      { name: "ضابط المراسم", assetId: "char_commander_officer", kind: "character", pos: [2.4, 0, 2.6], rotY: -90, action: "salute" },
    ],
    musicId: "aud_cinematic_epic",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_06_aircraft_landing",
    titleAr: "6. هبوط طائرة",
    descriptionAr: "هبوط طائرة نقل استراتيجي على مدرج مطار مضاء مع سحابة غبار احتكاك الإطارات.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 12,
    environmentId: "env_airbase_runway",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 1,
    tags: ["طائرة", "هبوط", "مطار"],
    shotsSpec: [
      { name: "اقتراب جوي نحو المدرج", duration: 4.5, camera: "wide", lighting: "sunset", lut: "warm" },
      { name: "ملامسة المدرج والغبار", duration: 4, camera: "low_angle", lighting: "dramatic", lut: "cinematic", shake: 0.18 },
      { name: "توقف الطائرة في الساحة", duration: 3.5, camera: "crane", lighting: "sunset", lut: "filmic" },
    ],
    entitiesSpec: [
      { name: "طائرة النقل الاستراتيجي", assetId: "air_transport_cargo", kind: "aircraft", pos: [0, 9, -32], endPos: [0, 0, 12] },
      { name: "طيار الاستقبال", assetId: "char_pilot_ace", kind: "character", pos: [8.5, 0, 8], rotY: -90, action: "salute" },
      { name: "غبار الهبوط", assetId: "vfx_dust_cloud", kind: "vfx", pos: [0, 0, -2], vfxStart: 4, vfxDur: 5, vfxRadius: 1.8 },
    ],
    musicId: "aud_cinematic_epic",
    sfxId: "sfx_jet_heli",
  },
  {
    id: "scn_07_rescue_mission",
    titleAr: "7. مشهد إنقاذ",
    descriptionAr: "عملية إنقاذ ساحلية بمروحية تكتيكية ومسعف ميداني وسط الدخان والرياح.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 12,
    environmentId: "env_coastal_shore",
    timeOfDay: "day",
    weather: "fog",
    characterCount: 2,
    tags: ["إنقاذ", "مروحية", "مسعف"],
    shotsSpec: [
      { name: "تحليق مروحية الإنقاذ", duration: 4, camera: "establishing", lighting: "daylight", lut: "cinematic" },
      { name: "وصول المسعف للمصاب", duration: 4, camera: "tracking", lighting: "daylight", lut: "filmic", shake: 0.15 },
      { name: "تأمين موقع الإخلاء", duration: 4, camera: "medium", lighting: "backlight", lut: "warm", dof: true },
    ],
    entitiesSpec: [
      { name: "مروحية الإنقاذ", assetId: "air_heli_tactical", kind: "aircraft", pos: [-6, 8, -10], endPos: [-6, 4.2, 0], color: "#ef4444" },
      { name: "المسعف الميداني", assetId: "char_civilian_medic", kind: "character", pos: [-12, 0.9, -4], endPos: [-10, 0.9, 1], action: "run", secondAction: "use_tool" },
      { name: "الناجي", assetId: "char_hero_male", kind: "character", pos: [-10, 0.9, 2.2], action: "get_up", expression: "somber" },
      { name: "دخان إشارة موقع", assetId: "vfx_smoke_plume", kind: "vfx", pos: [-8.5, 0.9, 2], color: "#f97316", vfxStart: 0, vfxDur: 12 },
    ],
    musicId: "aud_cinematic_epic",
    sfxId: "sfx_jet_heli",
  },
  {
    id: "scn_08_cinematic_explosion",
    titleAr: "8. انفجار سينمائي يتبعه تصاعد الدخان",
    descriptionAr: "لحظة انفجار خزان وجدار قابل للتحطم مع موجة صدمة وتصاعد عمود دخان كثيف.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 10,
    environmentId: "env_industrial_zone",
    timeOfDay: "sunset",
    weather: "dust",
    characterCount: 1,
    tags: ["انفجار", "دخان", "تحطم", "مؤثرات"],
    shotsSpec: [
      { name: "هدوء ما قبل الانفجار", duration: 3, camera: "dolly_in", lighting: "dramatic", lut: "cinematic", transition: "flash" },
      { name: "الانفجار وتحطم الجدار", duration: 3.5, camera: "wide", lighting: "dramatic", lut: "high_contrast", shake: 0.45 },
      { name: "تصاعد الدخان والنيران", duration: 3.5, camera: "crane", lighting: "sunset", lut: "warm" },
    ],
    entitiesSpec: [
      { name: "جدار المنشأة القابل للتحطم", assetId: "prop_destructible_wall", kind: "prop", pos: [0, 0, 0], fractureTime: 3.0 },
      { name: "خزان الوقود", assetId: "prop_fuel_depot", kind: "prop", pos: [2.2, 0, -1], fractureTime: 3.1 },
      { name: "انفجار رئيسي", assetId: "vfx_explosion", kind: "vfx", pos: [0.5, 0.5, 0], vfxStart: 2.9, vfxDur: 3.2, vfxRadius: 1.7 },
      { name: "موجة الصدمة", assetId: "vfx_shockwave", kind: "vfx", pos: [0.5, 0.2, 0], vfxStart: 2.95, vfxDur: 2.2, vfxRadius: 1.5 },
      { name: "عمود الدخان الأسود", assetId: "vfx_smoke_plume", kind: "vfx", pos: [0.5, 0.3, 0], vfxStart: 3.2, vfxDur: 6.8, vfxRadius: 1.6 },
      { name: "نيران متبقية", assetId: "vfx_fire_blaze", kind: "vfx", pos: [1.2, 0.2, 0.4], vfxStart: 3.4, vfxDur: 6.6 },
      { name: "مهندس الموقع", assetId: "char_engineer_tech", kind: "character", pos: [-4, 0, 6], rotY: 165, action: "fall" },
    ],
    musicId: "aud_tense_thriller",
    sfxId: "sfx_explosion_boom",
  },
  {
    id: "scn_09_storm_and_rain",
    titleAr: "9. مشهد عاصفة ومطر",
    descriptionAr: "عاصفة ليلية ممطرة في ميناء بحري مع وميض البرق وتلاطم الأمواج والضباب.",
    category: "cinematic",
    studioMode: "cinematic",
    duration: 12,
    environmentId: "env_seaport_harbor",
    timeOfDay: "storm",
    weather: "storm",
    characterCount: 1,
    tags: ["عاصفة", "مطر", "برق", "ميناء"],
    shotsSpec: [
      { name: "العاصفة فوق الميناء", duration: 4, camera: "establishing", lighting: "rainy", lut: "cold" },
      { name: "وميض البرق والسفينة", duration: 4, camera: "low_angle", lighting: "night", lut: "night", shake: 0.16 },
      { name: "المراقب على الرصيف", duration: 4, camera: "medium", lighting: "rainy", lut: "cold", dof: true },
    ],
    entitiesSpec: [
      { name: "سفينة راسية", assetId: "sea_destroyer_ship", kind: "vehicle", pos: [6, 0, -6], endPos: [6, 0, 2] },
      { name: "ضابط الميناء", assetId: "char_commander_officer", kind: "character", pos: [-10, 1.75, 2], rotY: 90, action: "idle", expression: "somber" },
      { name: "أمطار غزيرة", assetId: "vfx_rain", kind: "vfx", pos: [0, 0, 0], vfxStart: 0, vfxDur: 12, vfxRadius: 1.4 },
      { name: "صاعقة برق", assetId: "vfx_lightning", kind: "vfx", pos: [8, 0, -10], vfxStart: 2, vfxDur: 9 },
      { name: "ضباب البحر", assetId: "vfx_fog_bank", kind: "vfx", pos: [2, 0.3, 0], vfxStart: 0, vfxDur: 12 },
    ],
    musicId: "aud_tense_thriller",
    sfxId: "sfx_rain_thunder",
  },
  {
    id: "scn_10_multi_char_dialogue",
    titleAr: "10. مشهد حوار بين عدة شخصيات",
    descriptionAr: "اجتماع وحوار درامي بين ثلاث شخصيات مع تناوب زوايا التصوير وتعبيرات الوجه وحوارات نصية.",
    category: "cinematic",
    studioMode: "creator",
    duration: 12,
    environmentId: "env_command_center",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 3,
    tags: ["حوار", "شخصيات", "قصصي"],
    shotsSpec: [
      { name: "لقطة شاملة للطاولة", duration: 4, camera: "wide", lighting: "studio", lut: "filmic" },
      { name: "تركيز على المتحدثة ليلى", duration: 4, camera: "medium", lighting: "studio", lut: "cinematic", dof: true },
      { name: "رد فعل القائد والمهندس", duration: 4, camera: "over_shoulder", lighting: "dramatic", lut: "cinematic", dof: true },
    ],
    entitiesSpec: [
      { name: "ليلى - الباحثة", assetId: "char_journalist_female", kind: "character", pos: [-2.4, 0, 2.2], rotY: 130, action: "talk", expression: "speaking" },
      { name: "القائد راكان", assetId: "char_commander_officer", kind: "character", pos: [2.4, 0, 2.2], rotY: -130, action: "point", expression: "determined" },
      { name: "المهندس التقني", assetId: "char_engineer_tech", kind: "character", pos: [0, 0, 3.8], rotY: 180, action: "use_tool", expression: "neutral" },
    ],
    musicId: "aud_doc_ambient",
    subtitleText: "البيانات الواردة تؤكد ضرورة التحرك قبل الفجر.",
  },

  // ================= 11..20 MILITARY & HISTORICAL SCENARIOS =================
  {
    id: "scn_11_military_convoy",
    titleAr: "11. تحرك قافلة عسكرية",
    descriptionAr: "تقدم قافلة عربات عسكرية وشاحنة إمداد عبر الكثبان الصحراوية مع آثار غبار ذهبية وقت الغروب.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_desert_dunes",
    timeOfDay: "sunset",
    weather: "dust",
    characterCount: 0,
    tags: ["قافلة", "عسكري", "صحراء", "آليات"],
    shotsSpec: [
      { name: "لقطة جوية للقافلة الصحراوية", duration: 4, camera: "high_angle", lighting: "sunset", lut: "warm", overlayTitle: "القطاع الجنوبي - تحرك القافلة اللوجستية", overlayStyle: "geo_callout" },
      { name: "تتبع منخفض للعربة الأولى", duration: 4, camera: "tracking", lighting: "sunset", lut: "cinematic", shake: 0.14 },
      { name: "عبور القافلة أمام الكاميرا", duration: 4, camera: "low_angle", lighting: "backlight", lut: "warm" },
    ],
    entitiesSpec: [
      { name: "عربة الطليعة", assetId: "veh_military_humvee", kind: "vehicle", pos: [0, 0, -22], endPos: [0, 0, 18], color: "#b45309" },
      { name: "مدرعة الحماية", assetId: "veh_apc_armored", kind: "vehicle", pos: [0, 0, -31], endPos: [0, 0, 9], color: "#a16207" },
      { name: "شاحنة الإمداد", assetId: "veh_truck_logistics", kind: "vehicle", pos: [0, 0, -41], endPos: [0, 0, -1], color: "#92400e" },
      { name: "غبار القافلة", assetId: "vfx_dust_cloud", kind: "vfx", pos: [0, 0, -4], vfxStart: 0, vfxDur: 12, vfxRadius: 2.0 },
    ],
    musicId: "aud_military_march",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_12_armored_entry",
    titleAr: "12. دخول آليات إلى منطقة",
    descriptionAr: "انتشار دبابات ومدرعات وجنود مشاة لتأمين منطقة حدودية متقدمة.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_battlefield_front",
    timeOfDay: "day",
    weather: "dust",
    characterCount: 2,
    tags: ["دبابات", "مدرعات", "انتشار"],
    shotsSpec: [
      { name: "تقدم الدبابات الرئيسي", duration: 4, camera: "low_angle", lighting: "daylight", lut: "desaturated", shake: 0.2 },
      { name: "انتشار المشاة بجانب المدرعة", duration: 4, camera: "tracking", lighting: "dramatic", lut: "filmic" },
      { name: "لقطة شاملة للتموضع", duration: 4, camera: "establishing", lighting: "daylight", lut: "cinematic" },
    ],
    entitiesSpec: [
      { name: "دبابة القتال الرئيسية", assetId: "veh_tank_mbt", kind: "vehicle", pos: [-3, 0, -14], endPos: [-3, 0, 4] },
      { name: "مدرعة الجند 8×8", assetId: "veh_apc_armored", kind: "vehicle", pos: [3.5, 0, -16], endPos: [3.5, 0, 2] },
      { name: "جندي استطلاع 1", assetId: "char_soldier_tactical", kind: "character", pos: [0.5, 0, -8], endPos: [0.5, 0, 5], action: "walk" },
      { name: "جندي استطلاع 2", assetId: "char_soldier_tactical", kind: "character", pos: [-0.8, 0, -10], endPos: [-0.8, 0, 3], action: "walk" },
      { name: "حاجز خرساني", assetId: "prop_concrete_barrier", kind: "prop", pos: [0, 0, 8] },
    ],
    musicId: "aud_military_march",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_13_air_patrol",
    titleAr: "13. مشهد دورية جوية",
    descriptionAr: "تحليق سرب طائرات مقاتلة فوق سلسلة جبلية شاهقة بسرعة فوق صوتية.",
    category: "military_historical",
    studioMode: "cinematic",
    duration: 10,
    environmentId: "env_mountain_pass",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 0,
    tags: ["طائرات", "دورية جوية", "جبال"],
    shotsSpec: [
      { name: "عبور السرب فوق القمم", duration: 5, camera: "wide", lighting: "daylight", lut: "cinematic" },
      { name: "ملاحقة جوية قريبة للمقاتلة", duration: 5, camera: "tracking", lighting: "daylight", lut: "cold", shake: 0.12 },
    ],
    entitiesSpec: [
      { name: "مقاتلة السرب رقم 1", assetId: "air_fighter_jet", kind: "aircraft", pos: [0, 7, -28], endPos: [0, 8.5, 28] },
      { name: "مقاتلة الجناح الأيمن", assetId: "air_fighter_jet", kind: "aircraft", pos: [5.5, 6.4, -34], endPos: [5.5, 8.0, 22] },
      { name: "طائرة رصد مسيرة", assetId: "air_drone_recon", kind: "aircraft", pos: [-6, 5.2, -20], endPos: [-6, 5.5, 14] },
    ],
    musicId: "aud_cinematic_epic",
    sfxId: "sfx_jet_heli",
  },
  {
    id: "scn_14_naval_ship_sea",
    titleAr: "14. مشهد تحرك سفينة في البحر",
    descriptionAr: "إبحار فرقاطة بحرية وزورق مرافقة عبر مضيق بحري استراتيجي مع دوران الرادار وأثر الأمواج.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_seaport_harbor",
    timeOfDay: "day",
    weather: "fog",
    characterCount: 0,
    tags: ["سفينة", "بحر", "أسطول"],
    shotsSpec: [
      { name: "لقطة جوية لدخول الفرقاطة", duration: 4, camera: "establishing", lighting: "daylight", lut: "cold", overlayTitle: "الممر البحري الدولي", overlaySubtitle: "عبور الفرقاطة وزورق الحماية", overlayStyle: "geo_callout" },
      { name: "زاوية منخفضة لمقدمة السفينة", duration: 4, camera: "low_angle", lighting: "dramatic", lut: "cinematic" },
      { name: "اقتراب نحو برج القيادة", duration: 4, camera: "dolly_in", lighting: "daylight", lut: "filmic" },
    ],
    entitiesSpec: [
      { name: "الفرقاطة البحرية", assetId: "sea_destroyer_ship", kind: "vehicle", pos: [5, 0, -20], endPos: [5, 0, 14] },
      { name: "زورق الحراسة السريع", assetId: "sea_patrol_boat", kind: "vehicle", pos: [12, 0, -14], endPos: [12, 0, 20] },
      { name: "أثر أمواج إضافي", assetId: "vfx_vehicle_trail", kind: "vfx", pos: [5, 0.2, -4], vfxStart: 0, vfxDur: 12 },
    ],
    musicId: "aud_military_march",
    sfxId: "sfx_harbor_horn",
  },
  {
    id: "scn_15_zone_evacuation",
    titleAr: "15. مشهد إخلاء منطقة",
    descriptionAr: "إخلاء منظم للمدنيين بإشراف فرق الطوارئ والمروحيات والشاحنات.",
    category: "military_historical",
    studioMode: "documentary",
    duration: 12,
    environmentId: "env_airbase_runway",
    timeOfDay: "sunset",
    weather: "dust",
    characterCount: 3,
    tags: ["إخلاء", "إنساني", "طوارئ"],
    shotsSpec: [
      { name: "نقطة التجمع والإخلاء", duration: 4, camera: "wide", lighting: "sunset", lut: "documentary" },
      { name: "توجيه المدنيين نحو الطائرة", duration: 4, camera: "medium", lighting: "sunset", lut: "warm", dof: true },
      { name: "إقلاع مروحية الإسناد", duration: 4, camera: "crane", lighting: "sunset", lut: "cinematic" },
    ],
    entitiesSpec: [
      { name: "طائرة الإخلاء", assetId: "air_transport_cargo", kind: "aircraft", pos: [0, 0, -8] },
      { name: "مروحية المراقبة", assetId: "air_heli_tactical", kind: "aircraft", pos: [-9, 2.5, 4], endPos: [-9, 9, 10] },
      { name: "منسق الإخلاء", assetId: "char_civilian_medic", kind: "character", pos: [3, 0, 5], rotY: 180, action: "point" },
      { name: "مدني 1", assetId: "char_civilian_exec", kind: "character", pos: [1.5, 0, 9], endPos: [0.8, 0, 1], action: "walk" },
      { name: "مدني 2", assetId: "char_journalist_female", kind: "character", pos: [2.8, 0, 10], endPos: [1.8, 0, 2], action: "walk" },
    ],
    musicId: "aud_doc_ambient",
    sfxId: "sfx_jet_heli",
  },
  {
    id: "scn_16_command_room",
    titleAr: "16. مشهد غرفة قيادة",
    descriptionAr: "إيجاز عمليات استراتيجي حول طاولة الخرائط الهولوغرافية داخل مركز القيادة.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_command_center",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 3,
    tags: ["غرفة قيادة", "عمليات", "إيجاز"],
    shotsSpec: [
      { name: "دوران مداري حول طاولة القيادة", duration: 4, camera: "orbit", lighting: "dramatic", lut: "cold", overlayTitle: "مركز القيادة والسيطرة المشترك", overlayStyle: "geo_callout" },
      { name: "توجيهات قائد العمليات", duration: 4, camera: "medium", lighting: "studio", lut: "cinematic", dof: true },
      { name: "الشاشة التكتيكية الخلفية", duration: 4, camera: "low_angle", lighting: "dramatic", lut: "cold" },
    ],
    entitiesSpec: [
      { name: "القائد الأعلى", assetId: "char_commander_officer", kind: "character", pos: [0, 0, -4.8], rotY: 0, action: "point", expression: "determined" },
      { name: "ضابط الاستطلاع", assetId: "char_soldier_tactical", kind: "character", pos: [-4.5, 0, 0], rotY: 90, action: "salute" },
      { name: "محلل النظم", assetId: "char_engineer_tech", kind: "character", pos: [4.5, 0, 0], rotY: -90, action: "use_tool" },
      { name: "منصة تحكم فرعية", assetId: "prop_command_desk", kind: "prop", pos: [-6, 0, -7] },
    ],
    musicId: "aud_tense_thriller",
  },
  {
    id: "scn_17_historical_evolution",
    titleAr: "17. مشهد توضيحي لتطور تاريخي",
    descriptionAr: "مشهد تاريخي يصور تأسيس حاضرة تاريخية بقيادة شخصية تراثية ورايات مرفوعة.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_desert_dunes",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 3,
    tags: ["تاريخي", "تراث", "تطور"],
    shotsSpec: [
      { name: "آفاق الصحراء والرايات", duration: 4, camera: "establishing", lighting: "sunset", lut: "warm", overlayTitle: "المرحلة التأسيسية الأولى", overlaySubtitle: "توحيد المسارات التجارية والتاريخية", overlayStyle: "doc_lower_third" },
      { name: "القائد التاريخي يشير للأفق", duration: 4, camera: "low_angle", lighting: "sunset", lut: "filmic", dof: true },
      { name: "تقدم الفرسان والحرس", duration: 4, camera: "crane", lighting: "sunset", lut: "warm" },
    ],
    entitiesSpec: [
      { name: "القائد التاريخي", assetId: "char_historical_leader", kind: "character", pos: [0, 0, 2], rotY: 0, action: "point", expression: "determined" },
      { name: "الفارس الأول", assetId: "char_historical_warrior", kind: "character", pos: [-2.5, 0, 0], action: "walk" },
      { name: "الفارس الثاني", assetId: "char_historical_warrior", kind: "character", pos: [2.5, 0, 0], action: "walk" },
      { name: "الراية التاريخية", assetId: "prop_flag_pole", kind: "prop", pos: [-1.8, 0, 3], color: "#15803d" },
    ],
    musicId: "aud_military_march",
  },
  {
    id: "scn_18_forces_comparison",
    titleAr: "18. مشهد مقارنة بين قوتين أو مرحلتين تاريخيتين",
    descriptionAr: "مقارنة بصرية منقسمة بين المحارب التقليدي القديم والجندي والمدرعة الحديثة.",
    category: "military_historical",
    studioMode: "documentary",
    duration: 10,
    environmentId: "env_tactical_world_map",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 2,
    tags: ["مقارنة", "تاريخي", "عسكري"],
    shotsSpec: [
      { name: "شاشة المقارنة المزدوجة", duration: 5, camera: "wide", lighting: "studio", lut: "filmic", overlayTitle: "القوة الحديثة المؤللة", overlaySubtitle: "القوة التقليدية التاريخية", overlayStyle: "comparison_split" },
      { name: "استعراض تفصيلي للجانبين", duration: 5, camera: "pan", lighting: "dramatic", lut: "cinematic" },
    ],
    entitiesSpec: [
      { name: "الفارس التاريخي", assetId: "char_historical_warrior", kind: "character", pos: [4.5, 0.5, 0], rotY: -20, action: "idle" },
      { name: "راية الحقبة القديمة", assetId: "prop_flag_pole", kind: "prop", pos: [6.5, 0.5, -2], color: "#b45309" },
      { name: "جندي العصر الحديث", assetId: "char_soldier_tactical", kind: "character", pos: [-3.5, 0.5, 1], rotY: 20, action: "salute" },
      { name: "دبابة حديثة", assetId: "veh_tank_mbt", kind: "vehicle", pos: [-6.5, 0.5, -2], rotY: 25 },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_19_map_unit_movements",
    titleAr: "19. مشهد توضيحي لحركة وحدات على خريطة",
    descriptionAr: "تحريك وحدات مدرعة وجوية وبحرية على الخريطة الجغرافية ثلاثية الأبعاد مع خطوط المسارات.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_tactical_world_map",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["خريطة", "وحدات", "مسارات", "جيوسياسي"],
    shotsSpec: [
      { name: "منظور الخريطة العلوي الشامل", duration: 6, camera: "top_view", lighting: "dramatic", lut: "cold", overlayTitle: "محاور التحرك الاستراتيجي للوحدات", overlaySubtitle: "تقدم متزامن على المحورين البري والبحري", overlayStyle: "geo_callout" },
      { name: "زاوية مائلة لمسار المدرعات", duration: 6, camera: "high_angle", lighting: "dramatic", lut: "cinematic" },
    ],
    entitiesSpec: [
      { name: "مؤشر نقطة الانطلاق", assetId: "prop_map_marker", kind: "prop", pos: [-10, 0.5, -6], routeTarget: [4, 0.65, -4], color: "#eab308" },
      { name: "مؤشر الهدف الإقليمي", assetId: "prop_map_marker", kind: "prop", pos: [4, 0.65, -4], routeTarget: [14, 0.5, 6], color: "#ef4444" },
      { name: "وحدة مدرعة تكتيكية", assetId: "veh_tank_mbt", kind: "vehicle", pos: [-10, 0.5, -6], endPos: [4, 0.65, -4] },
      { name: "مجموعة بحرية", assetId: "sea_destroyer_ship", kind: "vehicle", pos: [-2, 0.1, 3], endPos: [8, 0.1, 8] },
    ],
    musicId: "aud_military_march",
  },
  {
    id: "scn_20_strategic_location_geo",
    titleAr: "20. مشهد عرض جغرافي لموقع استراتيجي",
    descriptionAr: "عرض تحليلي لمضيق وميناء حيوي مع إبراز المرافق والرادارات وخطوط الملاحة.",
    category: "military_historical",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_seaport_harbor",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 0,
    tags: ["جغرافي", "موقع استراتيجي", "مضيق"],
    shotsSpec: [
      { name: "مسح جوي للميناء الاستراتيجي", duration: 6, camera: "crane", lighting: "sunset", lut: "warm", overlayTitle: "الميناء المحوري - عقدة التجارة والطاقة", overlaySubtitle: "طاقة استيعابية تتجاوز 12 مليون حاوية سنوياً", overlayStyle: "geo_callout" },
      { name: "دوران حول منظومة الرصد الساحلي", duration: 6, camera: "orbit", lighting: "sunset", lut: "cinematic" },
    ],
    entitiesSpec: [
      { name: "منظومة رادار ساحلي", assetId: "prop_radar_dish", kind: "prop", pos: [-11, 1.75, 4] },
      { name: "سفينة شحن وإمداد", assetId: "sea_destroyer_ship", kind: "vehicle", pos: [6, 0, -12], endPos: [6, 0, 8] },
      { name: "شاحنة نقل ميناء", assetId: "veh_truck_logistics", kind: "vehicle", pos: [-13, 1.75, -16], endPos: [-13, 1.75, 10] },
    ],
    musicId: "aud_doc_ambient",
    sfxId: "sfx_harbor_horn",
  },

  // ================= 21..28 DOCUMENTARY & EXPLANATORY SCENARIOS =================
  {
    id: "scn_21_doc_city_opener",
    titleAr: "21. افتتاحية وثائقية لمدينة",
    descriptionAr: "مقدمة فيلم وثائقي تستعرض نهضة المدن الحديثة مع مقدمة برنامج وعناوين توضيحية أنيقة.",
    category: "documentary",
    studioMode: "documentary",
    duration: 12,
    environmentId: "env_modern_city",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 1,
    tags: ["وثائقي", "افتتاحية", "مدينة"],
    shotsSpec: [
      { name: "بانوراما أفق المدينة الحديثة", duration: 5, camera: "establishing", lighting: "daylight", lut: "documentary", overlayTitle: "مدن المستقبل: التحول الحضري الذكي", overlaySubtitle: "سلسلة وثائقية خاصة - الحلقة الأولى", overlayStyle: "chapter_card" },
      { name: "المراسلة ليلى في الجادة الرئيسية", duration: 7, camera: "medium", lighting: "daylight", lut: "documentary", dof: true, overlayTitle: "ليلى المنصور", overlaySubtitle: "مراسلة الشؤون الحضرية والتنموية", overlayStyle: "doc_lower_third" },
    ],
    entitiesSpec: [
      { name: "ليلى - مقدمة البرنامج", assetId: "char_journalist_female", kind: "character", pos: [0, 0, 2], rotY: 15, action: "talk", expression: "speaking" },
      { name: "سيارة مدنية عابرة", assetId: "veh_sedan_civil", kind: "vehicle", pos: [-3, 0, -20], endPos: [-3, 0, 20] },
    ],
    musicId: "aud_doc_ambient",
    voiceoverText: "هنا تتشكل ملامح الجيل القادم من العواصم الذكية المتكاملة.",
  },
  {
    id: "scn_22_globe_to_region_zoom",
    titleAr: "22. انتقال سينمائي من الكرة الأرضية إلى منطقة جغرافية",
    descriptionAr: "هبوط كاميرا سلس من منظور الفضاء الأعلى إلى قلب الإقليم الجغرافي المستهدف.",
    category: "documentary",
    studioMode: "geopolitical",
    duration: 10,
    environmentId: "env_tactical_world_map",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["خريطة", "انتقال جوي", "إقليم"],
    shotsSpec: [
      { name: "هبوط من المدار العلوي", duration: 5, camera: "top_view", lighting: "dramatic", lut: "cold", transition: "dissolve" },
      { name: "اقتراب بؤري نحو الإقليم", duration: 5, camera: "dolly_in", lighting: "dramatic", lut: "documentary", overlayTitle: "الإقليم الأوسط - محور الربط القاري", overlayStyle: "geo_callout" },
    ],
    entitiesSpec: [
      { name: "علامة المركز الإقليمي", assetId: "prop_map_marker", kind: "prop", pos: [4, 0.65, -4], color: "#38bdf8" },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_23_map_location_highlight",
    titleAr: "23. ظهور خريطة مع إبراز موقع",
    descriptionAr: "إظهار الخريطة ثلاثية الأبعاد مع نبض ضوئي حول موقع الحدث وبيانات الإحداثيات.",
    category: "documentary",
    studioMode: "documentary",
    duration: 10,
    environmentId: "env_tactical_world_map",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 0,
    tags: ["خريطة", "موقع", "تفسيري"],
    shotsSpec: [
      { name: "كشف الخريطة والمؤشر", duration: 5, camera: "high_angle", lighting: "studio", lut: "documentary", overlayTitle: "موقع المشروع الجديد - المنطقة الاقتصادية", overlaySubtitle: "مساحة التطوير: 4,200 كيلومتر مربع", overlayStyle: "doc_lower_third" },
      { name: "دوران حول الموقع المبرز", duration: 5, camera: "orbit", lighting: "studio", lut: "warm" },
    ],
    entitiesSpec: [
      { name: "مؤشر الموقع الرئيسي", assetId: "prop_map_marker", kind: "prop", pos: [0, 0.5, 0], color: "#f59e0b" },
      { name: "سارية العلم", assetId: "prop_flag_pole", kind: "prop", pos: [1.8, 0.5, 0], color: "#10b981" },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_24_historical_timeline_seq",
    titleAr: "24. تسلسل زمني لأحداث تاريخية",
    descriptionAr: "سرد بصري متسلسل لثلاث محطات تاريخية متعاقبة مع بطاقات التواريخ والانتقالات.",
    category: "documentary",
    studioMode: "documentary",
    duration: 12,
    environmentId: "env_desert_dunes",
    timeOfDay: "sunset",
    weather: "clear",
    characterCount: 2,
    tags: ["تسلسل زمني", "تاريخ", "وثائقي"],
    shotsSpec: [
      { name: "المحطة الأولى: التأسيس", duration: 4, camera: "wide", lighting: "sunset", lut: "desaturated", transition: "wipe_horizontal", overlayTitle: "المحطة الأولى: العهد التأسيسي", overlayStyle: "doc_lower_third" },
      { name: "المحطة الثانية: البناء والتوسع", duration: 4, camera: "medium", lighting: "sunset", lut: "warm", transition: "wipe_horizontal", overlayTitle: "المحطة الثانية: عصر النهضة العمرانية", overlayStyle: "doc_lower_third" },
      { name: "المحطة الثالثة: الحاضر المزدهر", duration: 4, camera: "crane", lighting: "daylight", lut: "documentary", overlayTitle: "المحطة الثالثة: الريادة المعاصرة", overlayStyle: "doc_lower_third" },
    ],
    entitiesSpec: [
      { name: "الشخصية التاريخية", assetId: "char_historical_leader", kind: "character", pos: [-2, 0, 1], action: "idle" },
      { name: "المهندس المعاصر", assetId: "char_engineer_tech", kind: "character", pos: [2, 0, 1], action: "point" },
      { name: "مبنى النهضة", assetId: "prop_skyscraper_block", kind: "prop", pos: [6, 0, -10] },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_25_animated_statistics",
    titleAr: "25. مشهد توضيح إحصائية باستخدام رسوم متحركة",
    descriptionAr: "دمج المشهد ثلاثي الأبعاد مع لوحة رسوم بيانية متحركة تنمو تدريجيًا لشرح نمو القطاعات.",
    category: "documentary",
    studioMode: "documentary",
    duration: 10,
    environmentId: "env_industrial_zone",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 1,
    tags: ["إحصائية", "رسوم بيانية", "بيانات"],
    shotsSpec: [
      {
        name: "تحليل مؤشرات الطاقة والصناعة",
        duration: 10,
        camera: "orbit",
        lighting: "daylight",
        lut: "documentary",
        overlayTitle: "معدلات النمو القطاعي السنوي",
        overlayStyle: "stat_chart",
        chartData: [
          { label: "الطاقة المتجددة", value: 88, color: "#10b981" },
          { label: "الخدمات اللوجستية", value: 74, color: "#38bdf8" },
          { label: "الصناعات التقنية", value: 92, color: "#f59e0b" },
          { label: "النقل البحري", value: 66, color: "#a855f7" },
        ],
      },
    ],
    entitiesSpec: [
      { name: "المهندس المحلل", assetId: "char_engineer_tech", kind: "character", pos: [3, 0, 2], rotY: -35, action: "use_tool" },
      { name: "شاحنة الإنتاج", assetId: "veh_truck_logistics", kind: "vehicle", pos: [2, 0, -10], endPos: [2, 0, 10] },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_26_machine_mechanism_explainer",
    titleAr: "26. شرح آلية عمل جهاز أو آلة",
    descriptionAr: "شرح هندسي تفصيلي لمنظومة رادار دوارة وطائرة مسيرة مع لقطات مقربة وتسميات تقنية.",
    category: "documentary",
    studioMode: "documentary",
    duration: 12,
    environmentId: "env_command_center",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 1,
    tags: ["آلة", "شرح تقني", "هندسة"],
    shotsSpec: [
      { name: "استعراض المنظومة الكاملة", duration: 6, camera: "orbit", lighting: "studio", lut: "documentary", overlayTitle: "وحدة الاستشعار الكهرومغناطيسي الدوارة", overlaySubtitle: "مسح محيطي بزاوية 360 درجة في الوقت الفعلي", overlayStyle: "doc_lower_third" },
      { name: "لقطة مقربة لآلية الدوران", duration: 6, camera: "closeup", lighting: "dramatic", lut: "cold", dof: true },
    ],
    entitiesSpec: [
      { name: "منظومة الرادار", assetId: "prop_radar_dish", kind: "prop", pos: [0, 0.95, 0] },
      { name: "المهندس الشارح", assetId: "char_engineer_tech", kind: "character", pos: [2.6, 0, 1.5], rotY: -60, action: "point", expression: "speaking" },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_27_before_after_comparison",
    titleAr: "27. مشهد مقارنة قبل وبعد",
    descriptionAr: "مقارنة بصرية لتطوير منطقة من أرض قاحلة إلى منطقة عمرانية خضراء منظمة.",
    category: "documentary",
    studioMode: "documentary",
    duration: 10,
    environmentId: "env_street_alley",
    timeOfDay: "day",
    weather: "clear",
    characterCount: 0,
    tags: ["قبل وبعد", "مقارنة", "تطوير"],
    shotsSpec: [
      { name: "المقارنة البصرية قبل وبعد التأهيل", duration: 10, camera: "wide", lighting: "daylight", lut: "documentary", overlayTitle: "بعد التطوير الحضري", overlaySubtitle: "قبل إعادة التأهيل", overlayStyle: "comparison_split" },
    ],
    entitiesSpec: [
      { name: "تشجير حضري حديث", assetId: "prop_pine_cluster", kind: "prop", pos: [-4, 0, 0] },
      { name: "برج حديث", assetId: "prop_skyscraper_block", kind: "prop", pos: [-5, 0, -8] },
      { name: "حواجز قديمة", assetId: "prop_concrete_barrier", kind: "prop", pos: [4, 0, 1] },
      { name: "صناديق مهجورة", assetId: "prop_cargo_crates", kind: "prop", pos: [5, 0, -3] },
    ],
    musicId: "aud_doc_ambient",
  },
  {
    id: "scn_28_multi_site_labels",
    titleAr: "28. عرض مجموعة مواقع مع تسميات وبيانات",
    descriptionAr: "جولة كاميرا بانورامية على أربعة مواقع استراتيجية مترابطة على الخريطة مع بيانات كل موقع.",
    category: "documentary",
    studioMode: "geopolitical",
    duration: 12,
    environmentId: "env_tactical_world_map",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["مواقع", "تسميات", "بيانات", "خريطة"],
    shotsSpec: [
      { name: "مسح الشبكة الإقليمية للمواقع", duration: 6, camera: "pan", lighting: "dramatic", lut: "documentary", overlayTitle: "شبكة المراكز اللوجستية الأربعة", overlaySubtitle: "ربط الموانئ البحرية بالمناطق الصناعية", overlayStyle: "geo_callout" },
      { name: "رؤية شاملة لخطوط الإمداد", duration: 6, camera: "top_view", lighting: "dramatic", lut: "cold" },
    ],
    entitiesSpec: [
      { name: "الموقع أ - الميناء الغربي", assetId: "prop_map_marker", kind: "prop", pos: [-10, 0.5, -5], routeTarget: [4, 0.65, -4], color: "#38bdf8" },
      { name: "الموقع ب - المركز الأوسط", assetId: "prop_map_marker", kind: "prop", pos: [4, 0.65, -4], routeTarget: [14, 0.5, 6], color: "#f59e0b" },
      { name: "الموقع ج - الميناء الشرقي", assetId: "prop_map_marker", kind: "prop", pos: [14, 0.5, 6], color: "#10b981" },
      { name: "الموقع د - القاعدة الجنوبية", assetId: "prop_map_marker", kind: "prop", pos: [-6, 0.45, 9], routeTarget: [4, 0.65, -4], color: "#a855f7" },
    ],
    musicId: "aud_doc_ambient",
  },

  // ================= 29..32 CREATIVE & COMMERCIAL SCENARIOS =================
  {
    id: "scn_29_product_commercial",
    titleAr: "29. إعلان سينمائي لمنتج",
    descriptionAr: "إعلان فاخر بإضاءة استوديو ثلاثية وكاميرا مدارية ناعمة وتوهج ذهبي حول منصة المنتج.",
    category: "creative_ads",
    studioMode: "cinematic",
    duration: 10,
    environmentId: "env_command_center",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["إعلان", "منتج", "فاخر", "استوديو"],
    shotsSpec: [
      { name: "كشف المنتج بإضاءة خلفية", duration: 5, camera: "orbit", lighting: "studio", lut: "warm", dof: true, overlayTitle: "RAKAN LUXURY EDITION", overlaySubtitle: "تصميم هندسي يتجاوز المألوف", overlayStyle: "chapter_card" },
      { name: "لقطة تفاصيل فائقة القرب", duration: 5, camera: "dolly_in", lighting: "dramatic", lut: "cinematic", dof: true },
    ],
    entitiesSpec: [
      { name: "منصة المنتج الفاخر", assetId: "prop_product_pedestal", kind: "prop", pos: [0, 0.95, 0], color: "#fbbf24" },
      { name: "شرر ضوئي محيطي", assetId: "vfx_sparks", kind: "vfx", pos: [0, 1.2, 0], vfxStart: 0, vfxDur: 10, vfxRadius: 0.9 },
    ],
    musicId: "aud_cinematic_epic",
  },
  {
    id: "scn_30_new_character_reveal",
    titleAr: "30. مشهد تقديم شخصية جديدة",
    descriptionAr: "مشهد تشويقي لتقديم شخصية بطولية أو كرتونية جديدة مع إضاءة حوافية ودخان مسرحي.",
    category: "creative_ads",
    studioMode: "creator",
    duration: 10,
    environmentId: "env_dense_forest",
    timeOfDay: "sunset",
    weather: "fog",
    characterCount: 1,
    tags: ["تقديم شخصية", "إبداعي", "تشويقي"],
    shotsSpec: [
      { name: "ظهور ظلي وسط الضباب", duration: 5, camera: "low_angle", lighting: "backlight", lut: "cinematic", transition: "dissolve" },
      { name: "اقتراب نحو الشخصية الجديدة", duration: 5, camera: "dolly_in", lighting: "sunset", lut: "warm", dof: true, overlayTitle: "المستكشف رادار - شخصية جديدة", overlayStyle: "doc_lower_third" },
    ],
    entitiesSpec: [
      { name: "المستكشف الكرتوني", assetId: "char_cartoon_explorer", kind: "character", pos: [0, 0, -4], endPos: [0, 0, 1.5], action: "walk", secondAction: "point", expression: "happy" },
      { name: "ضباب الغابة السحري", assetId: "vfx_fog_bank", kind: "vfx", pos: [0, 0, 0], vfxStart: 0, vfxDur: 10 },
    ],
    musicId: "aud_cinematic_epic",
  },
  {
    id: "scn_31_automotive_reveal",
    titleAr: "31. إعلان تشويقي لمركبة حديثة",
    descriptionAr: "استعراض سينمائي لسيارة رياضية حديثة ليلاً تحت أضواء الأبراج والانعكاسات.",
    category: "creative_ads",
    studioMode: "cinematic",
    duration: 10,
    environmentId: "env_modern_city",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 0,
    tags: ["إعلان", "سيارة", "ترويجي"],
    shotsSpec: [
      { name: "دوران سينمائي حول المركبة", duration: 5, camera: "orbit", lighting: "dramatic", lut: "cinematic", dof: true },
      { name: "انطلاقة سريعة على الجادة", duration: 5, camera: "tracking", lighting: "night", lut: "high_contrast" },
    ],
    entitiesSpec: [
      { name: "السيارة المستعرضة", assetId: "veh_sedan_civil", kind: "vehicle", pos: [0, 0, -2], endPos: [0, 0, 18], color: "#38bdf8" },
    ],
    musicId: "aud_tense_thriller",
    sfxId: "sfx_engine_roar",
  },
  {
    id: "scn_32_broadcast_news_opener",
    titleAr: "32. هوية افتتاحية لاستوديو تحليلي ووثائقي",
    descriptionAr: "افتتاحية احترافية تجمع الخرائط التفاعلية ومقدمي البرامج وحركة الكاميرا الانسيابية.",
    category: "creative_ads",
    studioMode: "storyboard",
    duration: 10,
    environmentId: "env_command_center",
    timeOfDay: "night",
    weather: "clear",
    characterCount: 2,
    tags: ["استوديو", "إخباري", "هوية"],
    shotsSpec: [
      { name: "حركة كرين افتتاحية للاستوديو", duration: 5, camera: "crane", lighting: "studio", lut: "documentary", overlayTitle: "استوديو راكان للتحليل الاستراتيجي", overlayStyle: "chapter_card" },
      { name: "لقطة المقدمين الرئيسية", duration: 5, camera: "medium", lighting: "studio", lut: "cinematic", dof: true },
    ],
    entitiesSpec: [
      { name: "المقدمة الرئيسية", assetId: "char_journalist_female", kind: "character", pos: [-1.4, 0, 2.2], rotY: 10, action: "talk", expression: "speaking" },
      { name: "المحلل الاستراتيجي", assetId: "char_symbolic_statesman", kind: "character", pos: [1.4, 0, 2.2], rotY: -10, action: "idle", expression: "determined" },
    ],
    musicId: "aud_cinematic_epic",
  },
];

export function buildProjectFromScenarioBlueprint(bp: ScenarioBlueprint): StudioProject {
  const now = new Date().toISOString();
  let runningTime = 0;

  const shots: StudioShot[] = bp.shotsSpec.map((sp, idx) => {
    const shotId = `${bp.id}_shot_${idx + 1}`;
    const cam = createDefaultShotCamera(sp.camera);
    if (sp.dof !== undefined) cam.dofEnabled = sp.dof;
    if (sp.shake !== undefined) cam.shakeIntensity = sp.shake;
    if (sp.transition) cam.transitionToNext = sp.transition;

    const post = createDefaultPostProcessing();
    if (sp.dof) {
      post.depthOfField.enabled = true;
      post.depthOfField.intensity = 0.42;
    }
    if (bp.weather === "fog" || bp.weather === "storm") {
      post.fog.enabled = true;
      post.fog.intensity = 0.48;
    }

    const layers = createDefaultLayerStack(`${shotId}_ly`);
    const txtLayer = layers.find((l) => l.type === "text_title");
    if (txtLayer && (sp.overlayTitle || sp.chartData)) {
      txtLayer.overlayTitle = sp.overlayTitle;
      txtLayer.overlaySubtitle = sp.overlaySubtitle;
      txtLayer.overlayStyle = sp.overlayStyle;
      txtLayer.chartData = sp.chartData;
    }

    const shot: StudioShot = {
      id: shotId,
      name: sp.name,
      notes: bp.descriptionAr,
      startTime: runningTime,
      duration: sp.duration,
      lightingPreset: sp.lighting,
      lights: buildLightsForPreset(sp.lighting, `${shotId}`),
      shadows: createDefaultShadows(),
      camera: cam,
      colorGrading: createDefaultColorGrading(sp.lut),
      postProcessing: post,
      layers,
    };
    runningTime += sp.duration;
    return shot;
  });

  const totalDur = Math.max(bp.duration, runningTime);
  const entities: SceneEntity[] = [];
  const clips: TimelineClip[] = [];

  bp.entitiesSpec.forEach((es, idx) => {
    const entityId = `${bp.id}_ent_${idx + 1}`;
    const rotY = es.rotY ?? 0;

    const keyframes = es.endPos
      ? [
          {
            id: `${entityId}_kf0`,
            time: 0,
            position: { x: es.pos[0], y: es.pos[1], z: es.pos[2] },
            rotationY: rotY,
            action: es.action,
            easing: "cinematic" as const,
          },
          {
            id: `${entityId}_kf1`,
            time: totalDur * 0.88,
            position: { x: es.endPos[0], y: es.endPos[1], z: es.endPos[2] },
            rotationY: rotY,
            action: es.secondAction || es.action,
            easing: "cinematic" as const,
          },
        ]
      : [];

    const entity: SceneEntity = {
      id: entityId,
      name: es.name,
      assetId: es.assetId,
      kind: es.kind,
      visible: true,
      locked: false,
      position: { x: es.pos[0], y: es.pos[1], z: es.pos[2] },
      rotation: { x: 0, y: rotY, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      colorTint: es.color || "",
      castShadow: es.kind !== "vfx",
      receiveShadow: es.kind !== "vfx",
      characterAction: es.action || "idle",
      expression: es.expression || "neutral",
      speed: es.speed || 0,
      wheelSpin: true,
      dustTrail: true,
      headlightsOn: bp.timeOfDay === "night" || bp.timeOfDay === "storm",
      destructible: Boolean(es.fractureTime),
      fractureTime: es.fractureTime,
      routeTarget: es.routeTarget
        ? { x: es.routeTarget[0], y: es.routeTarget[1], z: es.routeTarget[2] }
        : undefined,
      vfxIntensity: 1.0,
      vfxRadius: es.vfxRadius ?? 1.0,
      vfxStartTime: es.vfxStart ?? 0,
      vfxDuration: es.vfxDur ?? totalDur,
      keyframes,
    };
    entities.push(entity);

    // Populate corresponding timeline tracks
    if (es.kind === "character") {
      clips.push({
        id: `${entityId}_cclip`,
        trackType: "characters",
        label: es.name,
        startTime: 0,
        duration: totalDur,
        color: "#f59e0b",
        linkedEntityId: entityId,
        characterAction: es.action || "idle",
        expression: es.expression || "neutral",
        keyframes: [],
      });
      clips.push({
        id: `${entityId}_aclip1`,
        trackType: "animations",
        label: `${es.name}: ${es.action || "idle"}`,
        startTime: 0,
        duration: es.secondAction ? totalDur * 0.65 : totalDur,
        color: "#fb923c",
        linkedEntityId: entityId,
        characterAction: es.action || "idle",
        keyframes: [],
      });
      if (es.secondAction) {
        clips.push({
          id: `${entityId}_aclip2`,
          trackType: "animations",
          label: `${es.name}: ${es.secondAction}`,
          startTime: totalDur * 0.65,
          duration: totalDur * 0.35,
          color: "#ea580c",
          linkedEntityId: entityId,
          characterAction: es.secondAction,
          keyframes: [],
        });
      }
    } else if (es.kind === "vehicle" || es.kind === "aircraft") {
      clips.push({
        id: `${entityId}_vclip`,
        trackType: "vehicles",
        label: es.name,
        startTime: 0,
        duration: totalDur,
        color: "#10b981",
        linkedEntityId: entityId,
        keyframes: [],
      });
      if (shots[0] && !shots[0].camera.followEntityId && shots[0].camera.preset === "tracking") {
        shots[0].camera.followEntityId = entityId;
      }
    } else if (es.kind === "vfx") {
      clips.push({
        id: `${entityId}_fxclip`,
        trackType: "vfx",
        label: es.name,
        startTime: es.vfxStart ?? 0,
        duration: es.vfxDur ?? totalDur,
        color: "#ef4444",
        linkedEntityId: entityId,
        vfxAssetId: es.assetId,
        keyframes: [],
      });
    }
  });

  // Camera, Lighting & Color timeline clips per shot
  shots.forEach((sh) => {
    clips.push({
      id: `cam_${sh.id}`,
      trackType: "cameras",
      label: `كاميرا: ${sh.camera.preset}`,
      startTime: sh.startTime,
      duration: sh.duration,
      color: "#38bdf8",
      linkedShotId: sh.id,
      cameraPreset: sh.camera.preset,
      keyframes: [],
    });
    clips.push({
      id: `lgt_${sh.id}`,
      trackType: "lighting",
      label: `إضاءة: ${sh.lightingPreset}`,
      startTime: sh.startTime,
      duration: sh.duration,
      color: "#fde047",
      linkedShotId: sh.id,
      lightingPreset: sh.lightingPreset,
      keyframes: [],
    });
    clips.push({
      id: `clr_${sh.id}`,
      trackType: "color",
      label: `تلوين: ${sh.colorGrading.lut}`,
      startTime: sh.startTime,
      duration: sh.duration,
      color: "#a855f7",
      linkedShotId: sh.id,
      colorLut: sh.colorGrading.lut,
      keyframes: [],
    });
  });

  // Music, SFX, Subtitle, Voiceover tracks
  clips.push({
    id: `${bp.id}_mus`,
    trackType: "music",
    label: "الموسيقى التصويرية",
    startTime: 0,
    duration: totalDur,
    color: "#ec4899",
    audioAssetId: bp.musicId,
    volume: 0.65,
    fadeIn: 0.6,
    fadeOut: 1.0,
    keyframes: [],
  });

  if (bp.sfxId) {
    clips.push({
      id: `${bp.id}_sfx`,
      trackType: "sfx",
      label: "مؤثرات صوتية وبيئية",
      startTime: bp.sfxId === "sfx_explosion_boom" ? 2.8 : 0,
      duration: bp.sfxId === "sfx_explosion_boom" ? 4.5 : totalDur,
      color: "#14b8a6",
      audioAssetId: bp.sfxId,
      volume: 0.8,
      fadeIn: 0.15,
      fadeOut: 0.5,
      keyframes: [],
    });
  }

  if (bp.subtitleText) {
    clips.push({
      id: `${bp.id}_sub`,
      trackType: "texts",
      label: "حوار / عنوان سفلي",
      startTime: 1.2,
      duration: Math.max(3, totalDur - 2.4),
      color: "#6366f1",
      textContent: bp.subtitleText,
      textStyle: "subtitle",
      keyframes: [],
    });
  }

  if (bp.voiceoverText) {
    clips.push({
      id: `${bp.id}_vo`,
      trackType: "voiceover",
      label: "التعليق الصوتي الوثائقي",
      startTime: 1.0,
      duration: Math.max(4, totalDur - 2.0),
      color: "#c084fc",
      audioAssetId: "vo_narrator_ar",
      textContent: bp.voiceoverText,
      volume: 0.85,
      fadeIn: 0.2,
      fadeOut: 0.4,
      keyframes: [],
    });
  }

  const skyDefaults: Record<string, string> = {
    day: "#38bdf8",
    sunset: "#9a3412",
    night: "#060b19",
    dawn: "#4c1d95",
    storm: "#1e293b",
  };

  const baseProject: StudioProject = {
    id: `proj_${bp.id}`,
    schemaVersion: STUDIO_SCHEMA_VERSION,
    name: bp.titleAr,
    description: bp.descriptionAr,
    category: bp.category,
    studioMode: bp.studioMode,
    createdAt: now,
    updatedAt: now,
    duration: totalDur,
    fps: 30,
    aspectRatio: "16:9",
    resolution: "1080p",
    loopStart: 0,
    loopEnd: totalDur,
    loopEnabled: true,
    environment: {
      assetId: bp.environmentId,
      timeOfDay: bp.timeOfDay,
      weather: bp.weather,
      groundColor: "",
      skyColor: skyDefaults[bp.timeOfDay] || "#090d16",
      fogDensity: bp.weather === "fog" || bp.weather === "storm" ? 0.024 : 0.008,
      waterLevel: 0,
      windStrength: bp.weather === "storm" ? 0.9 : 0.3,
      mapShowBorders: true,
      mapShowGrid: true,
    },
    entities,
    shots,
    tracks: JSON.parse(JSON.stringify(DEFAULT_TIMELINE_TRACKS)),
    clips,
  };

  return syncShotTrackClips(baseProject);
}

export function createBlankProject(mode: StudioMode = "cinematic", name = "مشروع سينمائي جديد"): StudioProject {
  const modeEnvMap: Record<StudioMode, string> = {
    storyboard: "env_street_alley",
    creator: "env_modern_city",
    cinematic: "env_seaport_harbor",
    documentary: "env_modern_city",
    geopolitical: "env_tactical_world_map",
  };
  const bp: ScenarioBlueprint = {
    id: `custom_${Date.now().toString(36)}`,
    titleAr: name,
    descriptionAr: "مشروع استوديو راكان قابل للتخصيص الكامل",
    category: "cinematic",
    studioMode: mode,
    duration: 12,
    environmentId: modeEnvMap[mode],
    timeOfDay: mode === "documentary" ? "day" : "sunset",
    weather: "clear",
    characterCount: 1,
    tags: ["جديد"],
    shotsSpec: [
      { name: "اللقطة الأولى (تأسيسية)", duration: 6, camera: "establishing", lighting: mode === "documentary" ? "daylight" : "dramatic", lut: mode === "cinematic" ? "cinematic" : "none" },
      { name: "اللقطة الثانية (متوسطة)", duration: 6, camera: "medium", lighting: "studio", lut: "filmic", dof: true },
    ],
    entitiesSpec:
      mode === "geopolitical"
        ? [
            { name: "مؤشر موقع استراتيجي", assetId: "prop_map_marker", kind: "prop", pos: [0, 0.5, 0], color: "#eab308" },
            { name: "وحدة مدرعة", assetId: "veh_tank_mbt", kind: "vehicle", pos: [-6, 0.5, -2], endPos: [2, 0.5, 1] },
          ]
        : [
            { name: "راكان", assetId: "char_hero_male", kind: "character", pos: [0, 0, 0], action: "idle", expression: "determined" },
          ],
    musicId: "aud_cinematic_epic",
  };
  return buildProjectFromScenarioBlueprint(bp);
}
