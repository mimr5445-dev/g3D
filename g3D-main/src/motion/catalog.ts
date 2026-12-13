export const MOTION_VERSION = "4.0.0";

export type CharacterAssetId =
  | "rashid"
  | "dania"
  | "fares"
  | "salim"
  | "tariq"
  | "layla"
  | "zaid"
  | "guardian";

export type VehicleAssetId =
  | "tank"
  | "apc"
  | "launcher"
  | "helicopter"
  | "drone"
  | "jeep";

export type PropAssetId = "glass_wall" | "fuel_barrel" | "wooden_crate";

export type EnvironmentId =
  | "aleppo_street"
  | "desert_front"
  | "city_plaza"
  | "harbor_docks"
  | "studio_stage"
  | "war_map";

export type AnimClipId =
  | "idle"
  | "walk"
  | "run"
  | "sneak"
  | "crouch"
  | "aim"
  | "fire"
  | "punch"
  | "kick"
  | "point"
  | "talk"
  | "wave"
  | "salute"
  | "hit"
  | "fall"
  | "celebrate";

export type EmotionId = "neutral" | "angry" | "fear" | "focused" | "happy";

export type CameraModeId =
  | "free_orbit"
  | "establishing"
  | "follow_smooth"
  | "close_up"
  | "over_shoulder"
  | "low_hero"
  | "crane_rise"
  | "orbit_dramatic"
  | "handheld_action"
  | "top_tactical"
  | "dolly_track"
  | "dutch_tension";

export type MusicTrackId =
  | "epic_tension"
  | "war_drums"
  | "emotional_piano"
  | "desert_wind"
  | "city_rain"
  | "silence";

export type WeaponId = "rifle" | "cannon" | "missile" | "rocket_salvo" | "autocannon";

export interface CharacterSpec {
  id: CharacterAssetId;
  name: string;
  en: string;
  role: string;
  sidecar: string;
  height: number;
  build: number;
  jacket: number;
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  accent: number;
  headgear: "scarf" | "beret" | "turban" | "helmet" | "hood" | "none";
  beard: boolean;
  beardWhite?: boolean;
  cloak: boolean;
  scarfTail: boolean;
  prop: "rifle" | "notebook" | "staff" | "tablet" | "none";
  defaultEmotion: EmotionId;
}

export const CHARACTERS: Record<CharacterAssetId, CharacterSpec> = {
  rashid: {
    id: "rashid",
    name: "راشد",
    en: "RASHID · COMMANDER",
    role: "قائد ميداني",
    sidecar:
      "شخصية حازمة غاضبة في معطف تكتيكي فحمي ووشاح نحاسي متطاير بالفيزياء. يناسب المواجهات الحاسمة والقيادة.",
    height: 1.04,
    build: 1.08,
    jacket: 0x25282e,
    shirt: 0x1a1c20,
    pants: 0x191b1f,
    skin: 0xc28f66,
    hair: 0x161210,
    accent: 0xd46a29,
    headgear: "scarf",
    beard: true,
    cloak: false,
    scarfTail: true,
    prop: "rifle",
    defaultEmotion: "angry",
  },
  dania: {
    id: "dania",
    name: "دانيا",
    en: "DANIA · JOURNALIST",
    role: "صحفية مراسلة",
    sidecar:
      "مراسلة في معطف فيروزي داكن وحقيبة ودفتر توثيق. تناسب مشاهد السرد والتحقيق والشهادة وسط الأحداث.",
    height: 0.94,
    build: 0.88,
    jacket: 0x1d4d54,
    shirt: 0x283238,
    pants: 0x1a1d21,
    skin: 0xd4a47e,
    hair: 0x1c1410,
    accent: 0xd99b52,
    headgear: "none",
    beard: false,
    cloak: false,
    scarfTail: true,
    prop: "notebook",
    defaultEmotion: "focused",
  },
  fares: {
    id: "fares",
    name: "النقيب فارس",
    en: "CAPT. FARES",
    role: "ضابط عمليات",
    sidecar:
      "ضابط منضبط بزي زيتوني وبيريه وسترة تكتيكية وبندقية. يناسب التحية العسكرية، التصويب، وتنسيق الآليات.",
    height: 1.05,
    build: 1.1,
    jacket: 0x3b442d,
    shirt: 0x2c3221,
    pants: 0x2f3524,
    skin: 0xb8845c,
    hair: 0x151310,
    accent: 0x1f2618,
    headgear: "beret",
    beard: true,
    cloak: false,
    scarfTail: false,
    prop: "rifle",
    defaultEmotion: "focused",
  },
  salim: {
    id: "salim",
    name: "الشيخ سليم",
    en: "ELDER SALIM",
    role: "راوي الحارة",
    sidecar:
      "رجل مسن بعباءة رملية ولحية بيضاء وعمامة وعصا خشبية. يناسب القصص التاريخية والمشاهد الإنسانية.",
    height: 0.97,
    build: 0.96,
    jacket: 0x6b6052,
    shirt: 0x4c443a,
    pants: 0x3a342c,
    skin: 0xc2936c,
    hair: 0xe2dcd2,
    accent: 0xd9ccb7,
    headgear: "turban",
    beard: true,
    beardWhite: true,
    cloak: true,
    scarfTail: false,
    prop: "staff",
    defaultEmotion: "neutral",
  },
  tariq: {
    id: "tariq",
    name: "طارق",
    en: "TARIQ · BREACHER",
    role: "مقاتل اقتحام",
    sidecar:
      "مقتحم بدرع ثقيل وخوذة قتالية. يناسب القتال القريب، اللكم والركل، التسلل، واقتحام المباني.",
    height: 1.08,
    build: 1.16,
    jacket: 0x22262b,
    shirt: 0x181a1e,
    pants: 0x1e2126,
    skin: 0xb6845e,
    hair: 0x141210,
    accent: 0x9c3d2d,
    headgear: "helmet",
    beard: true,
    cloak: false,
    scarfTail: false,
    prop: "rifle",
    defaultEmotion: "angry",
  },
  layla: {
    id: "layla",
    name: "ليلى",
    en: "LAYLA · ENGINEER",
    role: "مهندسة وتقنية",
    sidecar:
      "شخصية تقنية بسترة كحلية وحاسوب لوحي. تناسب فيديوهات الشرح التقني والكتب والحوارات المعاصرة.",
    height: 0.95,
    build: 0.89,
    jacket: 0x243652,
    shirt: 0xc8c3ba,
    pants: 0x1a1e26,
    skin: 0xd6a884,
    hair: 0x211712,
    accent: 0x4d92a8,
    headgear: "none",
    beard: false,
    cloak: false,
    scarfTail: false,
    prop: "tablet",
    defaultEmotion: "happy",
  },
  zaid: {
    id: "zaid",
    name: "زيد",
    en: "ZAID · SPEAKER",
    role: "مقدّم ومفكر",
    sidecar:
      "متحدث عصري بسترة رسمية داكنة وقميص دافئ. يناسب محتوى التنمية الذاتية والكتب والقصص الوثائقية.",
    height: 1.02,
    build: 1.0,
    jacket: 0x2a2420,
    shirt: 0xd4b68c,
    pants: 0x1b1918,
    skin: 0xc8956e,
    hair: 0x1b1511,
    accent: 0xc47b3a,
    headgear: "none",
    beard: true,
    cloak: false,
    scarfTail: false,
    prop: "none",
    defaultEmotion: "neutral",
  },
  guardian: {
    id: "guardian",
    name: "الحارس الغامض",
    en: "OBSIDIAN GUARDIAN",
    role: "شخصية ملحمية",
    sidecar:
      "شخصية درامية بعباءة طويلة متطايرة وغطاء رأس وتفاصيل نحاسية. يناسب الأفلام الملحمية والغموض.",
    height: 1.1,
    build: 1.06,
    jacket: 0x18161a,
    shirt: 0x29211d,
    pants: 0x121114,
    skin: 0xb88c6a,
    hair: 0x111012,
    accent: 0xd8a657,
    headgear: "hood",
    beard: false,
    cloak: true,
    scarfTail: true,
    prop: "staff",
    defaultEmotion: "focused",
  },
};

export interface VehicleSpec {
  id: VehicleAssetId;
  name: string;
  en: string;
  role: string;
  sidecar: string;
  flying: boolean;
  defaultWeapon: WeaponId;
  speed: number;
}

export const VEHICLES: Record<VehicleAssetId, VehicleSpec> = {
  tank: {
    id: "tank",
    name: "دبابة الكاسر",
    en: "MBT BREAKER",
    role: "دبابة قتال رئيسية",
    sidecar:
      "هيكل مدرع بتعليق نوابض وعجلات دوّارة وبرج يتتبّع الهدف وفوهة ترتد حقيقيًا مع قذيفة وصاروخ وانفجار.",
    flying: false,
    defaultWeapon: "cannon",
    speed: 3.4,
  },
  apc: {
    id: "apc",
    name: "مدرعة العاصفة",
    en: "STORM APC",
    role: "ناقلة جند مدرعة",
    sidecar:
      "مدرعة سداسية العجلات سريعة برشاش آلي دوّار تطلق رشقات مضيئة وغبارًا خلف الإطارات.",
    flying: false,
    defaultWeapon: "autocannon",
    speed: 5.2,
  },
  launcher: {
    id: "launcher",
    name: "راجمة الصواريخ",
    en: "MLRS LAUNCHER",
    role: "منصة إطلاق صواريخ",
    sidecar:
      "شاحنة عسكرية ثقيلة بقاذف سداسي يرتفع بزاوية باليستية ويطلق رشقة صواريخ بذيل دخاني كثيف.",
    flying: false,
    defaultWeapon: "rocket_salvo",
    speed: 3.8,
  },
  helicopter: {
    id: "helicopter",
    name: "مروحية الصقر",
    en: "FALCON GUNSHIP",
    role: "مروحية هجومية",
    sidecar:
      "تحلّق في الجو بمراوح دوّارة، تميل للأمام عند السرعة وتنحني في المنعطفات وتطلق صواريخ جو-أرض.",
    flying: true,
    defaultWeapon: "missile",
    speed: 7.5,
  },
  drone: {
    id: "drone",
    name: "طائرة مسيّرة",
    en: "RECON DRONE",
    role: "مسيّرة استطلاع وضربات",
    sidecar:
      "رباعية المراوح سريعة وخفيفة مع شعاع كشاف مسح أرضي وقدرة إطلاق صاروخ دقيق.",
    flying: true,
    defaultWeapon: "missile",
    speed: 8.5,
  },
  jeep: {
    id: "jeep",
    name: "سيارة تكتيكية 4×4",
    en: "TACTICAL 4X4",
    role: "مركبة نقل ومطاردة",
    sidecar:
      "مركبة دفع رباعي بكشافات أمامية مضيئة وعجلات دوّارة وتعليق مرن للمطاردات والنقل.",
    flying: false,
    defaultWeapon: "autocannon",
    speed: 6.4,
  },
};

export const PROPS: Record<PropAssetId, { id: PropAssetId; name: string; sidecar: string }> = {
  glass_wall: {
    id: "glass_wall",
    name: "جدار زجاجي قابل للتهشّم",
    sidecar: "لوح زجاجي بإطار معدني يتفتت إلى عشرات الشظايا الفيزيائية عند إصابته أو كسره.",
  },
  fuel_barrel: {
    id: "fuel_barrel",
    name: "برميل وقود متفجر",
    sidecar: "برميل أحمر ينفجر بكرة نار وشظايا عند إصابته.",
  },
  wooden_crate: {
    id: "wooden_crate",
    name: "صناديق قابلة للتطاير",
    sidecar: "صناديق شحن خشبية تتحطم وتتناثر أخشابها عند الانفجار.",
  },
};

export const ENVIRONMENTS: Record<
  EnvironmentId,
  { id: EnvironmentId; name: string; en: string; desc: string; mood: string }
> = {
  aleppo_street: {
    id: "aleppo_street",
    name: "حارة الباب القديمة",
    en: "HISTORIC ALLEY",
    desc: "مبانٍ حجرية دافئة وأقواس ونوافذ مضاءة وكوابل معلّقة وغبار غروب سينمائي.",
    mood: "درامي · غروب نحاسي",
  },
  desert_front: {
    id: "desert_front",
    name: "الجبهة الصحراوية",
    en: "DESERT FRONT",
    desc: "كثبان وتلال صخرية وحواجز رملية وأفق مفتوح للمعارك الواسعة والصواريخ.",
    mood: "ملحمي · شمس منخفضة",
  },
  city_plaza: {
    id: "city_plaza",
    name: "ساحة المدينة ليلاً",
    en: "RAIN CITY PLAZA",
    desc: "أسفلت مبلل بالمطر وأعمدة إنارة وواجهات زجاجية وقطرات مطر حية.",
    mood: "غامض · ليل ممطر",
  },
  harbor_docks: {
    id: "harbor_docks",
    name: "ميناء الحاويات",
    en: "HARBOR DOCKS",
    desc: "حاويات شحن ضخمة ورافعة ومياه عاكسة وضباب ليلي للمطاردات والاقتحام.",
    mood: "أكشن · ضباب ساحلي",
  },
  studio_stage: {
    id: "studio_stage",
    name: "استوديو التصوير السينمائي",
    en: "SOUNDSTAGE",
    desc: "خشبة تصوير مظلمة بأضواء كاشفة وسكك كاميرا للقصص والتنمية الذاتية والشروحات.",
    mood: "سردي · إضاءة مسرحية",
  },
  war_map: {
    id: "war_map",
    name: "خريطة العمليات الاستراتيجية",
    en: "TACTICAL WAR MAP",
    desc: "تضاريس طوبوغرافية مضيئة بشبكة إحداثيات تكتيكية لشرح الحروب والخطط.",
    mood: "استراتيجي · خريطة عمليات",
  },
};

export const ANIMATIONS: Record<
  AnimClipId,
  { id: AnimClipId; name: string; category: "move" | "action" | "combat" | "express"; desc: string }
> = {
  idle: { id: "idle", name: "وقوف حيّ", category: "move", desc: "تنفّس الصدر، نقل الوزن، والتفاتة طبيعية." },
  walk: { id: "walk", name: "مشي حقيقي", category: "move", desc: "دورة خطوة ميكانيكية بثني الركبة والكاحل وتأرجح الذراعين وغبار القدم." },
  run: { id: "run", name: "ركض سريع", category: "move", desc: "انحناء الجذع، اندفاع الركبة، ضخ المرفقين بسرعة." },
  sneak: { id: "sneak", name: "تسلّل منخفض", category: "move", desc: "مشي منحنٍ حذر بركبتين مثنيتين والتفات متوتر." },
  crouch: { id: "crouch", name: "انخفاض وساتر", category: "combat", desc: "جاثٍ على ركبة واحدة خلف ساتر." },
  aim: { id: "aim", name: "تصويب تكتيكي", category: "combat", desc: "وقفة ثابتة بكلتا اليدين وتركيز نحو الهدف." },
  fire: { id: "fire", name: "إطلاق نار", category: "combat", desc: "ارتداد حقيقي في الذراعين والكتف مع وميض فوهة وصوت طلقة." },
  punch: { id: "punch", name: "لكمة قتالية", category: "combat", desc: "لفّ الورك والكتف وامتداد الذراع مع ارتداد الجسم." },
  kick: { id: "kick", name: "ركلة أمامية", category: "combat", desc: "رفع الركبة وتوجيه ركلة قوية مع توازن الذراعين." },
  point: { id: "point", name: "أمر وإشارة", category: "express", desc: "التفات حازم ومدّ الذراع نحو الهدف." },
  talk: { id: "talk", name: "حديث وتفاعل", category: "express", desc: "إيماءات يدين إيقاعية وحركة رأس وفك للحوار والسرد." },
  wave: { id: "wave", name: "تلويح باليد", category: "express", desc: "رفع اليد والتلويح بانسيابية." },
  salute: { id: "salute", name: "تحية عسكرية", category: "express", desc: "استقامة الجذع ورفع الكف إلى الجبين بانضباط." },
  hit: { id: "hit", name: "تأثّر بضربة", category: "combat", desc: "تراجع الصدر والرأس للخلف وتعثّر ثم استعادة توازن." },
  fall: { id: "fall", name: "سقوط أرضي", category: "combat", desc: "انهيار كامل على الركبتين ثم الأرض مع غبار ارتطام." },
  celebrate: { id: "celebrate", name: "انتصار وحماس", category: "express", desc: "رفع الذراعين عاليًا بانفتاح الصدر." },
};

export const EMOTIONS: Record<EmotionId, { id: EmotionId; name: string; desc: string }> = {
  neutral: { id: "neutral", name: "هادئ", desc: "ملامح متزنة وحركة طبيعية." },
  angry: { id: "angry", name: "غاضب", desc: "حاجبان مقطّبان وكتفان مشدودتان ومشية حادة." },
  fear: { id: "fear", name: "خائف", desc: "حاجبان مرفوعان وتقوّس دفاعي والتفات سريع." },
  focused: { id: "focused", name: "مركّز", desc: "نظرة ثابتة وانضباط في الوقفة." },
  happy: { id: "happy", name: "سعيد", desc: "استرخاء الكتفين وارتفاع الذقن وخفة الحركة." },
};

export const CAMERA_MODES: Record<CameraModeId, { id: CameraModeId; name: string; desc: string }> = {
  free_orbit: { id: "free_orbit", name: "حرة (لمس)", desc: "تحريك وتدوير وتقريب باليد بحرية." },
  establishing: { id: "establishing", name: "تأسيسية واسعة", desc: "تفتتح المشهد بانجراف بطيء يكشف المكان كله." },
  follow_smooth: { id: "follow_smooth", name: "تتبّع سينمائي", desc: "تتبع الشخصية بنعومة سينمائية أثناء المشي والركض." },
  close_up: { id: "close_up", name: "لقطة قريبة", desc: "تقترب من الوجه لإبراز الغضب أو الخوف أو الحوار." },
  over_shoulder: { id: "over_shoulder", name: "خلف الكتف", desc: "لقطة مواجهات وحوارات من خلف كتف الشخصية." },
  low_hero: { id: "low_hero", name: "زاوية بطولية منخفضة", desc: "تصوّر من الأسفل لتضخيم الهيبة والقوة." },
  crane_rise: { id: "crane_rise", name: "رافعة صاعدة", desc: "ترتفع تدريجيًا لكشف اتساع المعركة أو المدينة." },
  orbit_dramatic: { id: "orbit_dramatic", name: "دوران درامي", desc: "تدور بانسيابية حول الهدف في لحظات الذروة." },
  handheld_action: { id: "handheld_action", name: "محمولة (أكشن)", desc: "اهتزاز مصوّر واقعي يرفع التوتر في القتال." },
  top_tactical: { id: "top_tactical", name: "علوية تكتيكية", desc: "منظور خريطة عمليات يشرف على كل الآليات." },
  dolly_track: { id: "dolly_track", name: "سكة جانبية (دولي)", desc: "تنزلق جانبيًا بمحاذاة الممثل أو الدبابة." },
  dutch_tension: { id: "dutch_tension", name: "مائلة للخطر", desc: "إمالة سينمائية تعكس الفوضى والخطر." },
};

export const MUSIC_TRACKS: Record<
  MusicTrackId,
  { id: MusicTrackId; name: string; sidecar: string }
> = {
  epic_tension: {
    id: "epic_tension",
    name: "توتر سينمائي ملحمي",
    sidecar: "أوتار جهيرة عميقة ونبض متصاعد. تناسب المشاهد الدرامية قبل الانفجار أو القرار الحاسم.",
  },
  war_drums: {
    id: "war_drums",
    name: "طبول المعركة",
    sidecar: "إيقاعات طبول ثقيلة مع نحاسيات مكتومة. تناسب تقدم الدبابات والاقتحام.",
  },
  emotional_piano: {
    id: "emotional_piano",
    name: "بيانو دافئ (قصصي)",
    sidecar: "نغمات بيانو ناعمة متباعدة. تناسب السرد والكتب والتنمية الذاتية والنهايات الإنسانية.",
  },
  desert_wind: {
    id: "desert_wind",
    name: "رياح الصحراء",
    sidecar: "هسيس هواء مفتوح منخفض التردد بلا لحن. يناسب الأجواء القاحلة والصمت المهيب.",
  },
  city_rain: {
    id: "city_rain",
    name: "مطر المدينة الليلي",
    sidecar: "صوت مطر متواصل مع رعد بعيد خافت. يناسب مشاهد الليل والغموض.",
  },
  silence: {
    id: "silence",
    name: "صمت إخراجي مكتوب",
    sidecar: "توقف مقصود للموسيقى لرفع وقع اللحظة أو ترك أصوات الأقدام والانفجارات وحدها.",
  },
};

export function buildMotionDirectorGuide(sampleJson: string): string {
  const charLines = Object.values(CHARACTERS)
    .map((c) => `- \`${c.id}\` (${c.name} — ${c.role}): ${c.sidecar}`)
    .join("\n");
  const vehLines = Object.values(VEHICLES)
    .map((v) => `- \`${v.id}\` (${v.name} — ${v.role}): ${v.sidecar}`)
    .join("\n");
  const envLines = Object.values(ENVIRONMENTS)
    .map((e) => `- \`${e.id}\` (${e.name} — ${e.mood}): ${e.desc}`)
    .join("\n");
  const animLines = Object.values(ANIMATIONS)
    .map((a) => `- \`${a.id}\` (${a.name}): ${a.desc}`)
    .join("\n");
  const camLines = Object.values(CAMERA_MODES)
    .map((c) => `- \`${c.id}\` (${c.name}): ${c.desc}`)
    .join("\n");
  const musicLines = Object.values(MUSIC_TRACKS)
    .map((m) => `- \`${m.id}\` (${m.name}): ${m.sidecar}`)
    .join("\n");

  return `# دليل المخرج الموازي — Rakan Motion Studio v${MOTION_VERSION}

## تعليمات صارمة لنموذج الذكاء الاصطناعي (المخرج)
أنت لا تبرمج محركًا ولا ترسم أشكالًا من الصفر. كل الشخصيات والآليات وحركاتها الفيزيائية والانفجارات والكاميرات والأصوات **مثبّتة مسبقًا** في استوديو Rakan Motion Studio.
مهمتك الوحيدة: تحويل القصة أو الفكرة المطلوبة إلى ملف سيناريو JSON نقي بصيغة \`rakan.motion\` (الإصدار 4) بتوقيتات متسلسلة متقنة، وسيتحرك المشهد كاملًا فور لصقه في التطبيق!

## قواعد التوقيت والإخراج
1. أعد JSON صالحًا فقط (بدون شروحات خارج JSON عند طلب مشهد).
2. الإحداثيات الأرضية: \`x\` من \`-14\` إلى \`14\` (يسار/يمين)، و\`z\` من \`-14\` إلى \`14\` (عمق/أمام).
3. **لا تضع كل الأحداث عند \`t: 0\`!** اجعل الأحداث متتابعة زمنيًا (مشي ← وصول ← أمر ← حركة آلية ← إطلاق صاروخ ← انفجار ← صمت ← ترجمة).
4. يمكنك إضافة عدة ممثلين وآليات في \`cast\` بمعرّفات فريدة (مثل \`rashid_1\`, \`fares_1\`, \`tank_1\`, \`heli_1\`).
5. الأصوات متزامنة تلقائيًا مع الحركات (الخطوات، إطلاق النار، القذائف، الصواريخ، الانفجارات، تحطم الزجاج).

## مكتبة البيئات (\`environment\`)
${envLines}

## مكتبة الشخصيات المفصلية (22 عظمة حقيقية) (\`asset\` في \`cast\`)
${charLines}

## مكتبة الآليات والطائرات الفيزيائية (\`asset\` في \`cast\`)
${vehLines}

## الحركات الحقيقية للشخصيات (\`anim\`)
${animLines}

## المشاعر وتعابير الوجه والوقفة (\`emotion\`)
- \`neutral\` (هادئ) · \`angry\` (غاضب) · \`fear\` (خائف) · \`focused\` (مركّز) · \`happy\` (سعيد)

## أوضاع الكاميرا السينمائية المدمجة (\`mode\`)
${camLines}

## مكتبة الموسيقى والأجواء الصوتية (\`track\`)
${musicLines}

## أنواع الأحداث المتاحة في مصفوفة \`events\`
- تحريك شخصية: \`{ "t": 0.5, "type": "move", "actor": "rashid_1", "toX": 0, "toZ": 1, "speed": "walk" | "run" | "sneak", "dur": 3.0, "emotion": "angry" }\`
- تنفيذ حركة على شخصية: \`{ "t": 3.6, "type": "action", "actor": "rashid_1", "anim": "punch" | "kick" | "aim" | "fire" | "point" | "talk" | "crouch" | "salute" | "hit" | "fall" | "celebrate" | "wave" | "idle", "dur": 1.8, "emotion": "angry", "lookAt": "tariq_1" }\`
- تحريك آلية/طائرة: \`{ "t": 4.0, "type": "vehicle_move", "actor": "tank_1", "toX": 3.5, "toZ": -1.0, "toY": 5.5, "dur": 3.5 }\` (معامل \`toY\` للطائرات فقط)
- إطلاق نار أو صواريخ من الفوهة الحقيقية: \`{ "t": 7.5, "type": "fire", "actor": "tank_1", "weapon": "cannon" | "missile" | "rocket_salvo" | "autocannon" | "rifle", "targetX": -3.0, "targetZ": -1.5, "dur": 1.3 }\`
- انفجار أو تحطم زجاج مباشر: \`{ "t": 9.0, "type": "vfx", "effect": "explosion" | "glass_shatter" | "crate_smash", "x": -2.5, "z": 0.5 }\`
- حركة كاميرا سينمائية: \`{ "t": 0.0, "type": "camera", "mode": "establishing", "target": "rashid_1", "dur": 4.0 }\`
- تبديل موسيقى أو صمت مع تلاشي: \`{ "t": 11.0, "type": "music", "track": "silence", "volume": 0.5, "fade": 1.2 }\`
- ترجمة أو عبارة على الشاشة: \`{ "t": 1.0, "type": "caption", "text": "النص العربي هنا", "dur": 3.0 }\`

## مثال سيناريو كامل جاهز للتشغيل
\`\`\`json
${sampleJson}
\`\`\`
`;
}
