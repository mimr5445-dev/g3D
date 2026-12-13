import { PreviewQuality, ShotColorGrading, StudioProject, StudioShot } from "./types";
import { validateAndMigrateProjectJson } from "./validation";

const IDB_NAME = "RakanMotionStudioDB";
const IDB_VERSION = 2;
const STORE_PROJECTS = "projects";
const STORE_AUDIO = "audio_files";
const STORE_PRESETS = "custom_presets";

const UI_PREFS_KEY = "rakan_studio_ui_prefs_v3";

export interface StudioUiPreferences {
  lastActiveProjectId: string | null;
  previewQuality: PreviewQuality;
  timelineHeight: number;
  leftTab: string;
  showAxesAndGrid: boolean;
  showHudGuides: boolean;
  autoSaveEnabled: boolean;
}

export interface CustomSavedPreset {
  id: string;
  name: string;
  presetType: "color_grading" | "shot_look";
  colorGrading?: ShotColorGrading;
  shotSnapshot?: Pick<
    StudioShot,
    "lightingPreset" | "lights" | "shadows" | "colorGrading" | "postProcessing" | "layers"
  >;
  createdAt: string;
}

const DEFAULT_UI_PREFS: StudioUiPreferences = {
  lastActiveProjectId: null,
  previewQuality: "balanced",
  timelineHeight: 245,
  leftTab: "characters",
  showAxesAndGrid: true,
  showHudGuides: true,
  autoSaveEnabled: true,
};

export function loadUiPreferences(): StudioUiPreferences {
  if (typeof window === "undefined") return DEFAULT_UI_PREFS;
  try {
    const raw = window.localStorage.getItem(UI_PREFS_KEY);
    if (!raw) return DEFAULT_UI_PREFS;
    return { ...DEFAULT_UI_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function saveUiPreferences(partial: Partial<StudioUiPreferences>) {
  if (typeof window === "undefined") return;
  try {
    const current = loadUiPreferences();
    window.localStorage.setItem(
      UI_PREFS_KEY,
      JSON.stringify({ ...current, ...partial })
    );
  } catch {}
}

function openStudioIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PRESETS)) {
        db.createObjectStore(STORE_PRESETS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToStorage(
  project: StudioProject,
  syncServer = true
): Promise<StudioProject> {
  const stamped: StudioProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };

  try {
    const db = await openStudioIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readwrite");
      tx.objectStore(STORE_PROJECTS).put(stamped);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {}

  saveUiPreferences({ lastActiveProjectId: stamped.id });

  if (syncServer && typeof fetch !== "undefined") {
    fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project: stamped }),
    }).catch(() => {});
  }

  return stamped;
}

export async function listSavedProjects(): Promise<StudioProject[]> {
  const map = new Map<string, StudioProject>();

  // 1. Read from IndexedDB
  try {
    const db = await openStudioIdb();
    const localItems = await new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    for (const raw of localItems) {
      const res = validateAndMigrateProjectJson(raw);
      if (res.valid && res.project) {
        map.set(res.project.id, res.project);
      }
    }
  } catch {}

  // 2. Merge with PostgreSQL server projects
  try {
    const resp = await fetch("/api/projects", { cache: "no-store" });
    if (resp.ok) {
      const json = (await resp.json()) as { projects?: unknown[] };
      if (Array.isArray(json.projects)) {
        for (const raw of json.projects) {
          const res = validateAndMigrateProjectJson(raw);
          if (res.valid && res.project) {
            const existing = map.get(res.project.id);
            if (!existing || res.project.updatedAt > existing.updatedAt) {
              map.set(res.project.id, res.project);
            }
          }
        }
      }
    }
  } catch {}

  return Array.from(map.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export async function loadProjectById(id: string): Promise<StudioProject | null> {
  try {
    const db = await openStudioIdb();
    const raw = await new Promise<unknown>((resolve) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (raw) {
      const res = validateAndMigrateProjectJson(raw);
      if (res.valid && res.project) return res.project;
    }
  } catch {}

  try {
    const resp = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (resp.ok) {
      const json = (await resp.json()) as { project?: unknown };
      if (json.project) {
        const res = validateAndMigrateProjectJson(json.project);
        if (res.valid && res.project) return res.project;
      }
    }
  } catch {}

  return null;
}

export async function deleteSavedProject(id: string): Promise<void> {
  try {
    const db = await openStudioIdb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PROJECTS, "readwrite");
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {}

  try {
    await fetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  } catch {}
}

export async function saveCustomAudioBlob(
  id: string,
  name: string,
  buffer: ArrayBuffer
): Promise<void> {
  try {
    const db = await openStudioIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, "readwrite");
      tx.objectStore(STORE_AUDIO).put({ id, name, buffer });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {}
}

export async function loadAllCustomAudioBlobs(): Promise<
  { id: string; name: string; buffer: ArrayBuffer }[]
> {
  try {
    const db = await openStudioIdb();
    const items = await new Promise<{ id: string; name: string; buffer: ArrayBuffer }[]>(
      (resolve) => {
        const tx = db.transaction(STORE_AUDIO, "readonly");
        const req = tx.objectStore(STORE_AUDIO).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      }
    );
    db.close();
    return items;
  } catch {
    return [];
  }
}

export async function saveCustomPreset(preset: CustomSavedPreset): Promise<void> {
  try {
    const db = await openStudioIdb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PRESETS, "readwrite");
      tx.objectStore(STORE_PRESETS).put(preset);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {}

  fetch("/api/presets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(preset),
  }).catch(() => {});
}

export async function listCustomPresets(): Promise<CustomSavedPreset[]> {
  try {
    const db = await openStudioIdb();
    const list = await new Promise<CustomSavedPreset[]>((resolve) => {
      const tx = db.transaction(STORE_PRESETS, "readonly");
      const req = tx.objectStore(STORE_PRESETS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    db.close();
    return list;
  } catch {
    return [];
  }
}

export function triggerJsonDownload(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
