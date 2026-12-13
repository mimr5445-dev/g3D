export const STUDIO_SCHEMA_VERSION = 3;

export type StudioMode =
  | "storyboard"
  | "creator"
  | "cinematic"
  | "documentary"
  | "geopolitical";

export type PreviewQuality = "preview" | "balanced" | "final";

export type AspectRatioPreset = "16:9" | "9:16" | "1:1";

export type ResolutionPreset = "720p" | "1080p" | "1440p" | "4k";

export type EasingType =
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "cinematic";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type AssetCategory =
  | "characters"
  | "vehicles"
  | "aircraft"
  | "environments"
  | "props"
  | "vfx"
  | "cameras"
  | "lights"
  | "materials"
  | "audio";

export type CharacterAction =
  | "idle"
  | "walk"
  | "run"
  | "sneak"
  | "talk"
  | "point"
  | "handshake"
  | "salute"
  | "sit_command"
  | "use_tool"
  | "fall"
  | "get_up";

export type FacialExpression =
  | "neutral"
  | "determined"
  | "alert"
  | "speaking"
  | "happy"
  | "somber";

export interface CharacterRigPose {
  headYaw: number;
  headPitch: number;
  spineLean: number;
  leftArmPitch: number;
  rightArmPitch: number;
  armSpread: number;
  kneeBend: number;
}

export type CameraShotPreset =
  | "establishing"
  | "wide"
  | "medium"
  | "closeup"
  | "extreme_closeup"
  | "over_shoulder"
  | "low_angle"
  | "high_angle"
  | "top_view"
  | "tracking"
  | "dolly_in"
  | "dolly_out"
  | "crane"
  | "orbit"
  | "handheld"
  | "pan"
  | "tilt";

export type ShotTransitionType =
  | "cut"
  | "dissolve"
  | "fade_black"
  | "wipe_horizontal"
  | "flash";

export interface CameraKeyframe {
  id: string;
  timeOffset: number; // relative to shot start (seconds)
  position: Vec3;
  target: Vec3;
  focalLength: number; // mm (e.g. 18mm - 135mm)
  roll: number;
  easing: EasingType;
}

export interface ShotCameraConfig {
  preset: CameraShotPreset;
  position: Vec3;
  target: Vec3;
  rotation: Vec3;
  focalLength: number; // mm
  fov: number; // degrees
  aperture: number; // f-stop e.g. 1.4 - 16
  focusDistance: number; // meters
  dofEnabled: boolean;
  shakeIntensity: number; // 0..1
  followEntityId?: string;
  keyframes: CameraKeyframe[];
  transitionToNext: ShotTransitionType;
  transitionDuration: number;
}

export type LightType =
  | "ambient"
  | "directional"
  | "point"
  | "spot"
  | "area";

export type LightingPresetId =
  | "daylight"
  | "sunset"
  | "night"
  | "studio"
  | "dramatic"
  | "backlight"
  | "rainy";

export interface SceneLightSource {
  id: string;
  name: string;
  type: LightType;
  enabled: boolean;
  position: Vec3;
  target: Vec3;
  color: string;
  temperature: number; // Kelvin 2000..10000
  intensity: number;
  distance: number;
  angle: number; // degrees for spot
  castShadow: boolean;
}

export interface ShotShadowSettings {
  enabled: boolean;
  softShadows: boolean;
  resolution: 512 | 1024 | 2048;
  bias: number;
  intensity: number; // 0..1
  contactShadows: boolean;
}

export type ColorLUTId =
  | "none"
  | "cinematic"
  | "filmic"
  | "warm"
  | "cold"
  | "documentary"
  | "night"
  | "high_contrast"
  | "desaturated";

export interface ColorWheelValue {
  r: number; // -1..1
  g: number; // -1..1
  b: number; // -1..1
}

export interface CurveControlPoints {
  shadows: number; // -0.5..0.5
  midtones: number; // -0.5..0.5
  highlights: number; // -0.5..0.5
}

export interface ShotColorGrading {
  exposure: number; // -2..2
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  saturation: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  vibrance: number; // -100..100
  gamma: number; // 0.4..2.2
  hueShift: number; // -180..180
  lut: ColorLUTId;
  curves: CurveControlPoints;
  liftWheel: ColorWheelValue;
  gammaWheel: ColorWheelValue;
  gainWheel: ColorWheelValue;
}

export interface PostEffectToggle {
  enabled: boolean;
  intensity: number; // 0..1
}

export interface ShotPostProcessing {
  bloom: PostEffectToggle & { threshold: number; radius: number };
  vignette: PostEffectToggle;
  depthOfField: PostEffectToggle;
  motionBlur: PostEffectToggle;
  ambientOcclusion: PostEffectToggle;
  filmGrain: PostEffectToggle;
  chromaticAberration: PostEffectToggle;
  sharpen: PostEffectToggle;
  toneMapping: {
    enabled: boolean;
    mode: "aces" | "reinhard" | "cinematic" | "linear";
    exposure: number;
  };
  fog: PostEffectToggle & { color: string; density: number };
  colorCorrection: PostEffectToggle;
}

export type CompositingLayerType =
  | "scene_3d"
  | "characters"
  | "props"
  | "lighting"
  | "vfx"
  | "backdrop_image"
  | "text_title"
  | "adjustment_color"
  | "post_processing";

export type LayerBlendMode =
  | "source-over"
  | "screen"
  | "multiply"
  | "overlay"
  | "lighten"
  | "soft-light"
  | "color-dodge";

export interface LayerCrop {
  top: number; // 0..0.45
  right: number;
  bottom: number;
  left: number;
}

export interface LayerMask {
  enabled: boolean;
  shape: "none" | "circle" | "rectangle" | "linear_bottom" | "vignette_soft";
  feather: number; // 0..1
  invert: boolean;
}

export interface CompositingLayer {
  id: string;
  name: string;
  type: CompositingLayerType;
  groupId?: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  blendMode: LayerBlendMode;
  positionX: number; // -100..100 %
  positionY: number; // -100..100 %
  scale: number; // 0.2..3
  rotation: number; // degrees
  crop: LayerCrop;
  mask: LayerMask;
  // Layer-type specific payload
  backdropColor?: string;
  backdropGradient?: string;
  overlayTitle?: string;
  overlaySubtitle?: string;
  overlayStyle?: "cinematic_sub" | "doc_lower_third" | "geo_callout" | "stat_chart" | "chapter_card" | "comparison_split";
  chartData?: { label: string; value: number; color: string }[];
  tintColor?: string;
}

export interface StudioShot {
  id: string;
  name: string;
  notes: string;
  startTime: number;
  duration: number;
  lightingPreset: LightingPresetId;
  lights: SceneLightSource[];
  shadows: ShotShadowSettings;
  camera: ShotCameraConfig;
  colorGrading: ShotColorGrading;
  postProcessing: ShotPostProcessing;
  layers: CompositingLayer[];
}

export interface EntityKeyframe {
  id: string;
  time: number;
  position: Vec3;
  rotationY: number;
  scale?: number;
  action?: CharacterAction;
  speed?: number;
  easing: EasingType;
}

export type SceneEntityKind = "character" | "vehicle" | "aircraft" | "prop" | "vfx";

export interface SceneEntity {
  id: string;
  name: string;
  assetId: string;
  kind: SceneEntityKind;
  visible: boolean;
  locked: boolean;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  colorTint: string;
  materialId?: string;
  castShadow: boolean;
  receiveShadow: boolean;
  // Character specific
  characterAction?: CharacterAction;
  expression?: FacialExpression;
  equippedProp?: "none" | "rifle" | "tablet" | "sword" | "medkit" | "flag" | "radio";
  rigPose?: CharacterRigPose;
  dialogueLine?: string;
  // Vehicle / Aircraft specific
  speed?: number;
  wheelSpin?: boolean;
  dustTrail?: boolean;
  headlightsOn?: boolean;
  turretYaw?: number;
  // Prop / Map specific
  destructible?: boolean;
  fractureTime?: number; // triggers destruction at timeline second
  labelTag?: string;
  routeTarget?: Vec3;
  // VFX specific
  vfxIntensity?: number;
  vfxRadius?: number;
  vfxStartTime?: number;
  vfxDuration?: number;
  // Motion keyframes
  keyframes: EntityKeyframe[];
}

export interface EnvironmentConfig {
  assetId: string;
  timeOfDay: "day" | "sunset" | "night" | "dawn" | "storm";
  weather: "clear" | "rain" | "fog" | "dust" | "storm";
  groundColor: string;
  skyColor: string;
  fogDensity: number;
  waterLevel: number;
  windStrength: number;
  mapShowBorders?: boolean;
  mapShowGrid?: boolean;
}

export type TimelineTrackType =
  | "shots"
  | "characters"
  | "animations"
  | "vehicles"
  | "cameras"
  | "lighting"
  | "vfx"
  | "layers"
  | "color"
  | "texts"
  | "music"
  | "sfx"
  | "voiceover";

export interface TimelineClipKeyframe {
  id: string;
  offset: number; // seconds from clip start
  value: number;
  easing: EasingType;
}

export interface TimelineClip {
  id: string;
  trackType: TimelineTrackType;
  label: string;
  startTime: number;
  duration: number;
  color: string;
  linkedShotId?: string;
  linkedEntityId?: string;
  linkedLayerId?: string;
  // Payload depending on track
  characterAction?: CharacterAction;
  expression?: FacialExpression;
  cameraPreset?: CameraShotPreset;
  lightingPreset?: LightingPresetId;
  colorLut?: ColorLUTId;
  vfxAssetId?: string;
  textContent?: string;
  textSubContent?: string;
  textStyle?: "subtitle" | "title" | "lower_third" | "map_pin" | "stat_banner";
  // Audio properties
  audioAssetId?: string;
  customAudioId?: string; // IndexedDB stored audio blob ID
  volume?: number; // 0..1
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  keyframes: TimelineClipKeyframe[];
}

export interface TimelineTrack {
  id: string;
  type: TimelineTrackType;
  nameAr: string;
  nameEn: string;
  muted: boolean;
  locked: boolean;
  visible: boolean;
}

export type ScenarioCategory =
  | "cinematic"
  | "military_historical"
  | "documentary"
  | "creative_ads";

export interface StudioProject {
  id: string;
  schemaVersion: number;
  name: string;
  description: string;
  category?: ScenarioCategory;
  studioMode: StudioMode;
  createdAt: string;
  updatedAt: string;
  duration: number;
  fps: 24 | 30 | 60;
  aspectRatio: AspectRatioPreset;
  resolution: ResolutionPreset;
  loopStart: number;
  loopEnd: number;
  loopEnabled: boolean;
  environment: EnvironmentConfig;
  entities: SceneEntity[];
  shots: StudioShot[];
  tracks: TimelineTrack[];
  clips: TimelineClip[];
}

export interface AssetDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  category: AssetCategory;
  subType: string;
  descriptionAr: string;
  accentColor: string;
  secondaryColor: string;
  tags: string[];
  defaultScale?: number;
  rigged?: boolean;
  destructible?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  migratedFromVersion?: number;
  project?: StudioProject;
}
