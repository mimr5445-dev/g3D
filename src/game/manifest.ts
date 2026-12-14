import fs from "node:fs";
import path from "node:path";

/** Shape written by scripts/prepare-character.mjs next to the .glb. */
export type CharacterManifest = {
  id: string;
  name: string;
  en: string;
  source: string;
  generator: string;
  file: string;
  bytes: number;
  triangles: number;
  vertices: number;
  bones: number;
  heightMeters: number;
  clips: { name: string; seconds: number; loop: boolean }[];
  measured: { stridePeriodSeconds: number; bakedTravelMeters: number; bakedTravelSpeed: number };
  repairs: string[];
  /** defects the pipeline could not repair, with where the runtime compensates for them */
  gaps: string[];
};

/**
 * Read the sidecar at build time. The page must still render if the model was never
 * prepared (a fresh clone, or a phone build that ships without the source asset), so a
 * missing or malformed manifest is a null, not a crash.
 */
export function readCharacterManifest(): CharacterManifest | null {
  const file = path.join(process.cwd(), "public", "models", "traveller.manifest.json");
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as CharacterManifest;
  } catch {
    return null;
  }
}
