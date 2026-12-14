/**
 * Values the UI needs without touching WebGL. Kept apart from scene.ts so a server render can
 * import them; scene.ts pulls in three and must stay client-only.
 *
 * Every number here is measured, not authored — see scripts/character-audit.mjs.
 */
export type StageId = "harbour" | "desert" | "market";

export const STAGES: { id: StageId; name: string; note: string }[] = [
  { id: "harbour", name: "المرفأ عند الغروب", note: "بحر وضباب ورقصة ضوء على الماء" },
  { id: "desert", name: "طريق القوافل", note: "كثبان وأعمدة صخرية وظل طويل" },
  { id: "market", name: "سوق المدينة", note: "أقمشة وحبال وعتمة بين المشاعل" },
];

export const CLIP = {
  walk: { name: "march-in-place", seconds: 2.7, loop: true },
  idle: { name: "idle", seconds: 7.967, loop: true },
} as const;

/** Metres per second carried by the source's own baked walk. */
export const MEASURED_WALK_SPEED = 4.55;
/** The speed the traveller moves on stage; the clip is time-scaled to match. */
export const STAGE_WALK_SPEED = 1.55;

export type SceneStats = {
  status: "loading" | "ready" | "failed";
  error: string | null;
  characters: number;
  /** every triangle the stage draws for the figure, including the rebuilt face */
  triangles: number;
  /** triangles that came from the source export — the number the manifest quotes */
  sourceTriangles: number;
  /** triangles in the face/hair layer that stands in for the missing sculpt */
  faceTriangles: number;
  clips: string[];
  fps: number;
  walking: boolean;
  speed: number;
  clipTime: number;
  footPlantCount: number;
  stage: StageId;
};
