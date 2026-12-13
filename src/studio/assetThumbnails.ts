import * as THREE from "three";
import { AssetDefinition } from "./types";
import {
  buildArticulatedVehicle,
  buildEnvironmentScene,
  buildPropEntity,
  buildRiggedCharacter,
  resolveMaterialPreset,
} from "./proceduralModels";

const previewCache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;

function getSharedThumbnailRenderer(): THREE.WebGLRenderer | null {
  if (typeof document === "undefined") return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 100;
    sharedRenderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    sharedRenderer.setSize(160, 100, false);
    sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    return sharedRenderer;
  } catch {
    return null;
  }
}

export function getAssetVisualPreviewUrl(asset: AssetDefinition): string {
  if (previewCache.has(asset.id)) {
    return previewCache.get(asset.id)!;
  }

  const renderer = getSharedThumbnailRenderer();
  if (!renderer || asset.category === "audio" || asset.category === "cameras" || asset.category === "lights" || asset.category === "vfx") {
    const fallback = renderCanvasSchematicPreview(asset);
    previewCache.set(asset.id, fallback);
    return fallback;
  }

  try {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#111722");
    const cam = new THREE.PerspectiveCamera(40, 160 / 100, 0.1, 160);
    scene.add(new THREE.AmbientLight("#cbd5e1", 0.9));
    const dir = new THREE.DirectionalLight("#fff7ed", 2.2);
    dir.position.set(6, 10, 8);
    scene.add(dir);

    let rootObj: THREE.Object3D | null = null;

    if (asset.category === "characters") {
      const built = buildRiggedCharacter({
        id: "thumb",
        name: asset.nameAr,
        assetId: asset.id,
        kind: "character",
        visible: true,
        locked: false,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        colorTint: asset.accentColor,
        castShadow: false,
        receiveShadow: false,
        keyframes: [],
      });
      rootObj = built.root;
      scene.add(rootObj);
      cam.position.set(1.1, 1.45, 2.5);
      cam.lookAt(0, 1.05, 0);
    } else if (asset.category === "vehicles" || asset.category === "aircraft") {
      const built = buildArticulatedVehicle({
        id: "thumb_v",
        name: asset.nameAr,
        assetId: asset.id,
        kind: asset.category === "aircraft" ? "aircraft" : "vehicle",
        visible: true,
        locked: false,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        colorTint: asset.accentColor,
        castShadow: false,
        receiveShadow: false,
        keyframes: [],
      });
      rootObj = built.root;
      scene.add(rootObj);
      const dist = asset.subType === "ship" ? 12 : asset.subType === "cargo_plane" ? 11 : 6.8;
      cam.position.set(dist * 0.85, dist * 0.45, dist);
      cam.lookAt(0, 1.1, 0);
    } else if (asset.category === "props") {
      const built = buildPropEntity({
        id: "thumb_p",
        name: asset.nameAr,
        assetId: asset.id,
        kind: "prop",
        visible: true,
        locked: false,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        colorTint: asset.accentColor,
        castShadow: false,
        receiveShadow: false,
        keyframes: [],
      });
      rootObj = built.root;
      scene.add(rootObj);
      const d = asset.subType === "building" ? 16 : 5.2;
      cam.position.set(d * 0.8, d * 0.65, d);
      cam.lookAt(0, d * 0.28, 0);
    } else if (asset.category === "environments") {
      const built = buildEnvironmentScene({
        assetId: asset.id,
        timeOfDay: "sunset",
        weather: "clear",
        groundColor: "",
        skyColor: asset.secondaryColor,
        fogDensity: 0.01,
        waterLevel: 0,
        windStrength: 0.2,
      });
      rootObj = built.group;
      scene.add(rootObj);
      cam.position.set(22, 14, 26);
      cam.lookAt(0, 2, 0);
    } else if (asset.category === "materials") {
      const mat = resolveMaterialPreset(asset.id, asset.accentColor);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 20), mat);
      rootObj = sphere;
      scene.add(sphere);
      cam.position.set(0, 0.4, 3.0);
      cam.lookAt(0, 0, 0);
    }

    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL("image/jpeg", 0.84);

    if (rootObj) {
      rootObj.traverse((ch) => {
        const m = ch as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) {
          const arr = Array.isArray(m.material) ? m.material : [m.material];
          arr.forEach((mt) => mt.dispose());
        }
      });
    }

    previewCache.set(asset.id, url);
    return url;
  } catch {
    const fallback = renderCanvasSchematicPreview(asset);
    previewCache.set(asset.id, fallback);
    return fallback;
  }
}

function renderCanvasSchematicPreview(asset: AssetDefinition): string {
  if (typeof document === "undefined") return "";
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 100;
  const ctx = c.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 160, 100);
  grad.addColorStop(0, "#0f172a");
  grad.addColorStop(1, asset.secondaryColor || "#1e293b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 160, 100);

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  for (let x = 0; x < 160; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 100);
    ctx.stroke();
  }

  if (asset.category === "audio") {
    // Draw live audio waveform bars
    ctx.fillStyle = asset.accentColor;
    for (let i = 0; i < 24; i++) {
      const h = 12 + Math.abs(Math.sin(i * 0.85 + asset.id.length)) * 52;
      ctx.fillRect(18 + i * 5.2, 50 - h / 2, 3.4, h);
    }
  } else if (asset.category === "vfx") {
    const rad = ctx.createRadialGradient(80, 52, 4, 80, 52, 44);
    rad.addColorStop(0, "#ffffff");
    rad.addColorStop(0.35, asset.accentColor);
    rad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(80, 52, 44, 0, Math.PI * 2);
    ctx.fill();
  } else if (asset.category === "cameras") {
    ctx.strokeStyle = asset.accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 32, 44, 34);
    ctx.beginPath();
    ctx.moveTo(86, 42);
    ctx.lineTo(116, 26);
    ctx.lineTo(116, 72);
    ctx.lineTo(86, 56);
    ctx.closePath();
    ctx.stroke();
  } else {
    const rad = ctx.createRadialGradient(80, 40, 2, 80, 55, 42);
    rad.addColorStop(0, asset.accentColor);
    rad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 160, 100);
  }

  return c.toDataURL("image/png");
}
