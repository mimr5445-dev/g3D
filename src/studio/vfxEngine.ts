import * as THREE from "three";
import { SceneEntity } from "./types";

export interface VfxInstanceHandle {
  group: THREE.Group;
  assetId: string;
  particles: THREE.Points;
  coreMesh?: THREE.Mesh;
  flashLight?: THREE.PointLight;
  seeds: Float32Array;
}

export function buildVfxEntity(entity: SceneEntity, particleBudget = 180): VfxInstanceHandle {
  const group = new THREE.Group();
  group.name = entity.id;
  const id = entity.assetId;

  const count = id === "vfx_rain" ? particleBudget * 3 : particleBudget;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (Math.random() - 0.5) * 2;
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = (Math.random() - 0.5) * 2;
    positions[i * 3] = seeds[i * 3];
    positions[i * 3 + 1] = seeds[i * 3 + 1];
    positions[i * 3 + 2] = seeds[i * 3 + 2];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const defaultColors: Record<string, string> = {
    vfx_explosion: "#fb923c",
    vfx_smoke_plume: "#94a3b8",
    vfx_fire_blaze: "#ef4444",
    vfx_dust_cloud: "#d6b37c",
    vfx_sparks: "#fde047",
    vfx_rain: "#bae6fd",
    vfx_fog_bank: "#cbd5e1",
    vfx_lightning: "#e0f2fe",
    vfx_impact_debris: "#a8a29e",
    vfx_shatter_burst: "#f87171",
    vfx_shockwave: "#67e8f9",
    vfx_vehicle_trail: "#e2e8f0",
  };

  const pSize =
    id === "vfx_fog_bank"
      ? 1.9
      : id === "vfx_smoke_plume" || id === "vfx_dust_cloud"
        ? 0.95
        : id === "vfx_rain" || id === "vfx_sparks"
          ? 0.18
          : 0.55;

  const mat = new THREE.PointsMaterial({
    color: entity.colorTint || defaultColors[id] || "#fb923c",
    size: pSize,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending:
      id === "vfx_explosion" || id === "vfx_fire_blaze" || id === "vfx_sparks" || id === "vfx_lightning"
        ? THREE.AdditiveBlending
        : THREE.NormalBlending,
  });

  const particles = new THREE.Points(geo, mat);
  group.add(particles);

  let coreMesh: THREE.Mesh | undefined;
  let flashLight: THREE.PointLight | undefined;

  if (id === "vfx_explosion") {
    coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 16, 14),
      new THREE.MeshBasicMaterial({ color: "#fef08a", transparent: true, opacity: 0.9 })
    );
    coreMesh.position.y = 1.0;
    group.add(coreMesh);
    flashLight = new THREE.PointLight("#fb923c", 0, 28);
    flashLight.position.set(0, 2, 0);
    group.add(flashLight);
  } else if (id === "vfx_shockwave") {
    coreMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.1, 32),
      new THREE.MeshBasicMaterial({
        color: entity.colorTint || "#67e8f9",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    coreMesh.rotation.x = -Math.PI / 2;
    coreMesh.position.y = 0.15;
    group.add(coreMesh);
  } else if (id === "vfx_lightning") {
    const boltPts = [
      new THREE.Vector3(0, 16, 0),
      new THREE.Vector3(0.8, 12, -0.4),
      new THREE.Vector3(-0.9, 8.5, 0.3),
      new THREE.Vector3(0.6, 4.5, -0.2),
      new THREE.Vector3(0, 0, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(boltPts);
    coreMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.12, 6, false),
      new THREE.MeshBasicMaterial({ color: "#f0f9ff" })
    );
    group.add(coreMesh);
    flashLight = new THREE.PointLight("#bae6fd", 0, 55);
    flashLight.position.set(0, 10, 0);
    group.add(flashLight);
  }

  return { group, assetId: id, particles, coreMesh, flashLight, seeds };
}

export function updateVfxInstance(
  handle: VfxInstanceHandle,
  entity: SceneEntity,
  currentTime: number
) {
  const start = entity.vfxStartTime ?? 0;
  const dur = entity.vfxDuration ?? 999;
  const active = entity.visible && currentTime >= start && currentTime <= start + dur;

  handle.group.visible = active;
  if (!active) {
    if (handle.flashLight) handle.flashLight.intensity = 0;
    return;
  }

  const localT = Math.max(0, currentTime - start);
  const intensity = entity.vfxIntensity ?? 1.0;
  const radius = entity.vfxRadius ?? 1.0;
  const posAttr = handle.particles.geometry.getAttribute("position") as THREE.BufferAttribute;
  const count = posAttr.count;
  const seeds = handle.seeds;
  const id = handle.assetId;

  const mat = handle.particles.material as THREE.PointsMaterial;
  mat.opacity = Math.min(1, 0.8 * intensity);

  for (let i = 0; i < count; i++) {
    const sx = seeds[i * 3];
    const sy = seeds[i * 3 + 1];
    const sz = seeds[i * 3 + 2];

    if (id === "vfx_rain") {
      const fall = ((sy * 18 - localT * 22) % 18 + 18) % 18;
      posAttr.setXYZ(i, sx * 22 * radius, fall, sz * 22 * radius);
    } else if (id === "vfx_fog_bank") {
      const drift = Math.sin(localT * 0.4 + sy * 6) * 1.5;
      posAttr.setXYZ(i, sx * 16 * radius + drift, 0.35 + sy * 1.8, sz * 14 * radius);
    } else if (id === "vfx_smoke_plume" || id === "vfx_fire_blaze") {
      const maxH = id === "vfx_smoke_plume" ? 9.5 : 3.2;
      const speed = id === "vfx_smoke_plume" ? 1.8 : 3.6;
      const cycle = (sy + localT * (speed / maxH)) % 1;
      const spread = (0.3 + cycle * 1.8) * radius;
      posAttr.setXYZ(
        i,
        sx * spread + Math.sin(localT * 2 + sy * 5) * 0.35,
        cycle * maxH,
        sz * spread
      );
    } else if (id === "vfx_explosion" || id === "vfx_impact_debris" || id === "vfx_shatter_burst") {
      const burstT = Math.min(3.2, localT);
      const expR = burstT * 4.5 * radius;
      const py = Math.max(0.1, sy * 4.8 * burstT - 1.9 * burstT * burstT);
      posAttr.setXYZ(i, sx * expR, py, sz * expR);
    } else if (id === "vfx_sparks") {
      const c = (sy + localT * 2.4) % 1;
      posAttr.setXYZ(i, sx * c * 2.8 * radius, Math.sin(c * Math.PI) * 2.5 * radius, sz * c * 2.8 * radius);
    } else {
      // Dust cloud / Vehicle trail / Shockwave particles
      const c = (sy + localT * 0.9) % 1;
      posAttr.setXYZ(i, sx * (1.2 + c * 3.0) * radius, 0.2 + c * 1.3, sz * (1.2 + c * 3.0) * radius);
    }
  }
  posAttr.needsUpdate = true;

  if (id === "vfx_explosion" && handle.coreMesh) {
    const p = Math.min(1, localT / 1.4);
    const s = (0.4 + Math.sin(p * Math.PI) * 2.8) * radius;
    handle.coreMesh.scale.setScalar(Math.max(0.01, s));
    (handle.coreMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * intensity);
    if (handle.flashLight) {
      handle.flashLight.intensity = Math.max(0, (1 - p * 1.2) * 8 * intensity);
    }
  } else if (id === "vfx_shockwave" && handle.coreMesh) {
    const p = (localT % 1.8) / 1.8;
    handle.coreMesh.scale.setScalar(0.5 + p * 8.5 * radius);
    (handle.coreMesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85 * intensity;
  } else if (id === "vfx_lightning" && handle.coreMesh) {
    const flicker = Math.sin(localT * 38) > 0.35 && (localT % 2.4) < 0.45;
    handle.coreMesh.visible = flicker;
    if (handle.flashLight) {
      handle.flashLight.intensity = flicker ? 9 * intensity : 0;
    }
  }
}
