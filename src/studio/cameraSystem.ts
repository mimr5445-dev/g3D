import {
  CameraShotPreset,
  EasingType,
  SceneEntity,
  ShotCameraConfig,
  Vec3,
} from "./types";

const SENSOR_HEIGHT_MM = 24; // Full-frame 35mm sensor vertical height

export function focalLengthToFov(focalLengthMm: number): number {
  const clamped = Math.max(12, Math.min(200, focalLengthMm));
  const rad = 2 * Math.atan(SENSOR_HEIGHT_MM / (2 * clamped));
  return Math.round(((rad * 180) / Math.PI) * 10) / 10;
}

export function fovToFocalLength(fovDeg: number): number {
  const clamped = Math.max(10, Math.min(110, fovDeg));
  const rad = (clamped * Math.PI) / 180;
  return Math.round(SENSOR_HEIGHT_MM / (2 * Math.tan(rad / 2)));
}

export function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case "linear":
      return x;
    case "easeIn":
      return x * x * x;
    case "easeOut":
      return 1 - Math.pow(1 - x, 3);
    case "easeInOut":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "cinematic":
      return x * x * (3 - 2 * x);
  }
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function getPresetCameraDefaults(
  preset: CameraShotPreset,
  focusPoint: Vec3 = { x: 0, y: 1.4, z: 0 }
): Pick<ShotCameraConfig, "position" | "target" | "focalLength" | "fov" | "aperture" | "focusDistance" | "dofEnabled" | "shakeIntensity"> {
  const fx = focusPoint.x;
  const fy = focusPoint.y;
  const fz = focusPoint.z;

  const make = (
    pos: Vec3,
    tgt: Vec3,
    focalLength: number,
    aperture = 2.8,
    dofEnabled = false,
    shakeIntensity = 0
  ) => {
    const dist = Math.hypot(pos.x - tgt.x, pos.y - tgt.y, pos.z - tgt.z);
    return {
      position: pos,
      target: tgt,
      focalLength,
      fov: focalLengthToFov(focalLength),
      aperture,
      focusDistance: Math.max(1, Math.round(dist * 10) / 10),
      dofEnabled,
      shakeIntensity,
    };
  };

  switch (preset) {
    case "establishing":
      return make({ x: fx + 18, y: fy + 12, z: fz + 22 }, { x: fx, y: fy, z: fz }, 22, 8, false, 0);
    case "wide":
      return make({ x: fx + 9, y: fy + 3.5, z: fz + 13 }, { x: fx, y: fy, z: fz }, 28, 5.6, false, 0);
    case "medium":
      return make({ x: fx + 2.2, y: fy + 0.4, z: fz + 5.2 }, { x: fx, y: fy + 0.1, z: fz }, 50, 2.8, true, 0);
    case "closeup":
      return make({ x: fx + 0.7, y: fy + 0.35, z: fz + 2.4 }, { x: fx, y: fy + 0.3, z: fz }, 85, 1.8, true, 0);
    case "extreme_closeup":
      return make({ x: fx + 0.35, y: fy + 0.42, z: fz + 1.45 }, { x: fx, y: fy + 0.4, z: fz }, 120, 1.4, true, 0);
    case "over_shoulder":
      return make({ x: fx - 1.4, y: fy + 0.45, z: fz + 3.1 }, { x: fx + 1.2, y: fy + 0.2, z: fz - 1.5 }, 55, 2.2, true, 0.04);
    case "low_angle":
      return make({ x: fx + 2.8, y: 0.45, z: fz + 5.4 }, { x: fx, y: fy + 0.8, z: fz }, 32, 4, false, 0);
    case "high_angle":
      return make({ x: fx + 5.5, y: fy + 8.5, z: fz + 7.5 }, { x: fx, y: fy - 0.3, z: fz }, 35, 5.6, false, 0);
    case "top_view":
      return make({ x: fx, y: 24, z: fz + 2.5 }, { x: fx, y: 0, z: fz }, 24, 8, false, 0);
    case "tracking":
      return make({ x: fx + 5, y: fy + 1.8, z: fz + 8 }, { x: fx, y: fy, z: fz }, 35, 2.8, false, 0.06);
    case "dolly_in":
      return make({ x: fx + 3, y: fy + 1.1, z: fz + 10 }, { x: fx, y: fy + 0.2, z: fz }, 50, 2.4, true, 0);
    case "dolly_out":
      return make({ x: fx + 1.6, y: fy + 0.6, z: fz + 3.6 }, { x: fx, y: fy + 0.2, z: fz }, 35, 4, false, 0);
    case "crane":
      return make({ x: fx + 8, y: fy + 1.2, z: fz + 12 }, { x: fx, y: fy + 0.5, z: fz }, 28, 4, false, 0);
    case "orbit":
      return make({ x: fx + 8, y: fy + 3.2, z: fz + 8 }, { x: fx, y: fy + 0.2, z: fz }, 45, 2.8, false, 0);
    case "handheld":
      return make({ x: fx + 2.4, y: fy + 0.35, z: fz + 4.8 }, { x: fx, y: fy + 0.15, z: fz }, 40, 2.8, true, 0.32);
    case "pan":
      return make({ x: fx, y: fy + 2.2, z: fz + 11 }, { x: fx - 5, y: fy + 0.4, z: fz }, 50, 4, false, 0);
    case "tilt":
      return make({ x: fx + 2, y: fy + 1.4, z: fz + 9 }, { x: fx, y: 0.2, z: fz }, 50, 4, false, 0);
  }
}

export function createDefaultShotCamera(
  preset: CameraShotPreset = "wide"
): ShotCameraConfig {
  const base = getPresetCameraDefaults(preset);
  return {
    preset,
    ...base,
    rotation: { x: 0, y: 0, z: 0 },
    keyframes: [],
    transitionToNext: "cut",
    transitionDuration: 0.6,
  };
}

export interface EvaluatedCameraFrame {
  position: Vec3;
  target: Vec3;
  fov: number;
  focalLength: number;
  roll: number;
}

export function evaluateShotCamera(
  cam: ShotCameraConfig,
  shotLocalTime: number,
  shotDuration: number,
  entities: SceneEntity[],
  entityPosLookup?: Map<string, Vec3>
): EvaluatedCameraFrame {
  const progress = shotDuration > 0 ? Math.max(0, Math.min(1, shotLocalTime / shotDuration)) : 0;
  let pos: Vec3 = { ...cam.position };
  let tgt: Vec3 = { ...cam.target };
  let focalLength = cam.focalLength;
  let roll = cam.rotation.z || 0;

  // 1. Keyframe path overrides if >= 2 keyframes exist
  if (cam.keyframes && cam.keyframes.length >= 2) {
    const sorted = [...cam.keyframes].sort((a, b) => a.timeOffset - b.timeOffset);
    if (shotLocalTime <= sorted[0].timeOffset) {
      pos = { ...sorted[0].position };
      tgt = { ...sorted[0].target };
      focalLength = sorted[0].focalLength;
      roll = sorted[0].roll;
    } else if (shotLocalTime >= sorted[sorted.length - 1].timeOffset) {
      const last = sorted[sorted.length - 1];
      pos = { ...last.position };
      tgt = { ...last.target };
      focalLength = last.focalLength;
      roll = last.roll;
    } else {
      for (let i = 0; i < sorted.length - 1; i++) {
        const k0 = sorted[i];
        const k1 = sorted[i + 1];
        if (shotLocalTime >= k0.timeOffset && shotLocalTime <= k1.timeOffset) {
          const span = Math.max(0.001, k1.timeOffset - k0.timeOffset);
          const rawT = (shotLocalTime - k0.timeOffset) / span;
          const eased = applyEasing(rawT, k1.easing || "cinematic");
          pos = lerpVec3(k0.position, k1.position, eased);
          tgt = lerpVec3(k0.target, k1.target, eased);
          focalLength = k0.focalLength + (k1.focalLength - k0.focalLength) * eased;
          roll = k0.roll + (k1.roll - k0.roll) * eased;
          break;
        }
      }
    }
  } else {
    // 2. Built-in procedural cinematic camera rig motions
    const smoothP = applyEasing(progress, "cinematic");
    switch (cam.preset) {
      case "dolly_in": {
        const dir = {
          x: tgt.x - pos.x,
          y: tgt.y - pos.y,
          z: tgt.z - pos.z,
        };
        pos = {
          x: pos.x + dir.x * 0.45 * smoothP,
          y: pos.y + dir.y * 0.35 * smoothP,
          z: pos.z + dir.z * 0.45 * smoothP,
        };
        break;
      }
      case "dolly_out": {
        const dir = {
          x: pos.x - tgt.x,
          y: pos.y - tgt.y,
          z: pos.z - tgt.z,
        };
        pos = {
          x: pos.x + dir.x * 0.85 * smoothP,
          y: pos.y + dir.y * 0.55 * smoothP,
          z: pos.z + dir.z * 0.85 * smoothP,
        };
        break;
      }
      case "crane": {
        pos = {
          x: pos.x - 3.5 * smoothP,
          y: pos.y + 7.5 * smoothP,
          z: pos.z + 2.0 * smoothP,
        };
        break;
      }
      case "orbit": {
        const dx = pos.x - tgt.x;
        const dz = pos.z - tgt.z;
        const radius = Math.max(2, Math.hypot(dx, dz));
        const baseAngle = Math.atan2(dz, dx);
        const angle = baseAngle + progress * Math.PI * 0.65;
        pos = {
          x: tgt.x + Math.cos(angle) * radius,
          y: pos.y,
          z: tgt.z + Math.sin(angle) * radius,
        };
        break;
      }
      case "pan": {
        tgt = {
          x: tgt.x + (progress - 0.5) * 9,
          y: tgt.y,
          z: tgt.z,
        };
        break;
      }
      case "tilt": {
        tgt = {
          x: tgt.x,
          y: Math.max(0.2, tgt.y + progress * 5.5),
          z: tgt.z,
        };
        break;
      }
      case "tracking": {
        if (cam.followEntityId) {
          const livePos =
            entityPosLookup?.get(cam.followEntityId) ||
            entities.find((e) => e.id === cam.followEntityId)?.position;
          if (livePos) {
            const offset = {
              x: cam.position.x - cam.target.x,
              y: cam.position.y - cam.target.y,
              z: cam.position.z - cam.target.z,
            };
            tgt = { x: livePos.x, y: livePos.y + 1.1, z: livePos.z };
            pos = {
              x: livePos.x + offset.x,
              y: livePos.y + offset.y,
              z: livePos.z + offset.z,
            };
          }
        } else {
          pos = { x: pos.x + progress * 4.5, y: pos.y, z: pos.z - progress * 2.5 };
          tgt = { x: tgt.x + progress * 4.5, y: tgt.y, z: tgt.z - progress * 2.5 };
        }
        break;
      }
      default:
        break;
    }
  }

  // Follow target override if set on non-tracking shot
  if (cam.followEntityId && cam.preset !== "tracking") {
    const livePos =
      entityPosLookup?.get(cam.followEntityId) ||
      entities.find((e) => e.id === cam.followEntityId)?.position;
    if (livePos) {
      tgt = { x: livePos.x, y: livePos.y + 1.2, z: livePos.z };
    }
  }

  // 3. Handheld / Shake procedural noise
  const shake = cam.shakeIntensity || 0;
  if (shake > 0.001) {
    const t = shotLocalTime * 7.5;
    pos = {
      x: pos.x + Math.sin(t * 1.7) * 0.14 * shake + Math.cos(t * 3.9) * 0.05 * shake,
      y: pos.y + Math.cos(t * 2.3) * 0.11 * shake + Math.sin(t * 5.1) * 0.04 * shake,
      z: pos.z + Math.sin(t * 1.3) * 0.08 * shake,
    };
    roll += Math.sin(t * 2.1) * 1.8 * shake;
  }

  return {
    position: pos,
    target: tgt,
    focalLength,
    fov: focalLengthToFov(focalLength),
    roll,
  };
}
