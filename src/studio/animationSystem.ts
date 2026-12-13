import * as THREE from "three";
import { applyEasing, lerpVec3 } from "./cameraSystem";
import {
  DestructibleChunk,
  RiggedCharacterJoints,
  VehicleParts,
} from "./proceduralModels";
import {
  CharacterAction,
  FacialExpression,
  SceneEntity,
  TimelineClip,
  Vec3,
} from "./types";

export interface EvaluatedEntityTransform {
  position: Vec3;
  rotationY: number;
  activeAction: CharacterAction;
  activeExpression: FacialExpression;
  movingSpeed: number;
}

export function evaluateEntityAtTime(
  entity: SceneEntity,
  time: number,
  clips: TimelineClip[]
): EvaluatedEntityTransform {
  let pos: Vec3 = { ...entity.position };
  let rotY = (entity.rotation.y * Math.PI) / 180;
  let activeAction: CharacterAction = entity.characterAction || "idle";
  let activeExpression: FacialExpression = entity.expression || "neutral";
  let movingSpeed = entity.speed || 0;

  // 1. Evaluate Entity Keyframes if present
  if (entity.keyframes && entity.keyframes.length >= 2) {
    const sorted = [...entity.keyframes].sort((a, b) => a.time - b.time);
    if (time <= sorted[0].time) {
      pos = { ...sorted[0].position };
      rotY = (sorted[0].rotationY * Math.PI) / 180;
      if (sorted[0].action) activeAction = sorted[0].action;
      movingSpeed = 0;
    } else if (time >= sorted[sorted.length - 1].time) {
      const last = sorted[sorted.length - 1];
      pos = { ...last.position };
      rotY = (last.rotationY * Math.PI) / 180;
      if (last.action) activeAction = last.action;
      movingSpeed = 0;
    } else {
      for (let i = 0; i < sorted.length - 1; i++) {
        const k0 = sorted[i];
        const k1 = sorted[i + 1];
        if (time >= k0.time && time <= k1.time) {
          const dt = Math.max(0.001, k1.time - k0.time);
          const rawT = (time - k0.time) / dt;
          const eased = applyEasing(rawT, k1.easing || "easeInOut");
          pos = lerpVec3(k0.position, k1.position, eased);

          const dx = k1.position.x - k0.position.x;
          const dz = k1.position.z - k0.position.z;
          const dist = Math.hypot(dx, dz);
          movingSpeed = dist / dt;

          if (dist > 0.15) {
            rotY = Math.atan2(dx, dz);
          } else {
            const r0 = (k0.rotationY * Math.PI) / 180;
            const r1 = (k1.rotationY * Math.PI) / 180;
            rotY = r0 + (r1 - r0) * eased;
          }
          if (k0.action) activeAction = k0.action;
          break;
        }
      }
    }
  } else if (
    (entity.kind === "vehicle" || entity.kind === "aircraft") &&
    entity.speed &&
    Math.abs(entity.speed) > 0.01
  ) {
    // Linear forward kinematic motion along heading when speed is set without keyframes
    const headingRad = (entity.rotation.y * Math.PI) / 180;
    const travel = entity.speed * time;
    pos = {
      x: entity.position.x + Math.sin(headingRad) * travel,
      y: entity.position.y,
      z: entity.position.z + Math.cos(headingRad) * travel,
    };
    movingSpeed = Math.abs(entity.speed);
  }

  // 2. Check Timeline Clips linked to this entity (Animation / Character / Vehicle tracks)
  for (const clip of clips) {
    if (
      clip.linkedEntityId === entity.id &&
      time >= clip.startTime &&
      time <= clip.startTime + clip.duration
    ) {
      if (clip.characterAction) {
        activeAction = clip.characterAction;
      }
      if (clip.expression) {
        activeExpression = clip.expression;
      }
    }
  }

  return {
    position: pos,
    rotationY: rotY,
    activeAction,
    activeExpression,
    movingSpeed,
  };
}

export function applyRiggedCharacterAnimation(
  joints: RiggedCharacterJoints,
  entity: SceneEntity,
  action: CharacterAction,
  expression: FacialExpression,
  time: number
) {
  // Reset baseline bone transforms
  joints.pelvis.position.set(0, 0.92, 0);
  joints.pelvis.rotation.set(0, 0, 0);
  joints.spine.rotation.set(0, 0, 0);
  joints.chest.rotation.set(0, 0, 0);
  joints.neck.rotation.set(0, 0, 0);
  joints.head.rotation.set(0, 0, 0);
  joints.leftShoulder.rotation.set(0, 0, 0.06);
  joints.leftElbow.rotation.set(-0.12, 0, 0);
  joints.rightShoulder.rotation.set(0, 0, -0.06);
  joints.rightElbow.rotation.set(-0.12, 0, 0);
  joints.leftHip.rotation.set(0, 0, 0);
  joints.leftKnee.rotation.set(0, 0, 0);
  joints.rightHip.rotation.set(0, 0, 0);
  joints.rightKnee.rotation.set(0, 0, 0);

  switch (action) {
    case "idle": {
      const breath = Math.sin(time * 2.1);
      joints.chest.rotation.x = breath * 0.03;
      joints.head.rotation.y = Math.sin(time * 0.9) * 0.08;
      joints.leftShoulder.rotation.x = breath * 0.03;
      joints.rightShoulder.rotation.x = -breath * 0.03;
      break;
    }
    case "walk": {
      const w = time * 5.2;
      const swing = Math.sin(w);
      joints.pelvis.position.y = 0.92 + Math.abs(Math.cos(w)) * 0.045;
      joints.pelvis.rotation.y = swing * 0.08;
      joints.spine.rotation.x = 0.06;
      joints.leftHip.rotation.x = swing * 0.55;
      joints.rightHip.rotation.x = -swing * 0.55;
      joints.leftKnee.rotation.x = Math.max(0, -swing) * 0.65;
      joints.rightKnee.rotation.x = Math.max(0, swing) * 0.65;
      joints.leftShoulder.rotation.x = -swing * 0.42;
      joints.rightShoulder.rotation.x = swing * 0.42;
      joints.leftElbow.rotation.x = -0.28;
      joints.rightElbow.rotation.x = -0.28;
      break;
    }
    case "run": {
      const r = time * 9.5;
      const swing = Math.sin(r);
      joints.pelvis.position.y = 0.9 + Math.abs(Math.sin(r)) * 0.09;
      joints.spine.rotation.x = 0.22;
      joints.leftHip.rotation.x = swing * 0.95;
      joints.rightHip.rotation.x = -swing * 0.95;
      joints.leftKnee.rotation.x = Math.max(0.15, -swing * 1.1);
      joints.rightKnee.rotation.x = Math.max(0.15, swing * 1.1);
      joints.leftShoulder.rotation.x = -swing * 0.85;
      joints.rightShoulder.rotation.x = swing * 0.85;
      joints.leftElbow.rotation.x = -0.95;
      joints.rightElbow.rotation.x = -0.95;
      break;
    }
    case "sneak": {
      const s = time * 3.4;
      const swing = Math.sin(s);
      joints.pelvis.position.y = 0.74 + Math.abs(swing) * 0.03;
      joints.spine.rotation.x = 0.36;
      joints.head.rotation.x = -0.22;
      joints.head.rotation.y = Math.sin(time * 1.6) * 0.25;
      joints.leftHip.rotation.x = swing * 0.45 - 0.35;
      joints.rightHip.rotation.x = -swing * 0.45 - 0.35;
      joints.leftKnee.rotation.x = 0.65;
      joints.rightKnee.rotation.x = 0.65;
      joints.leftShoulder.rotation.x = -0.4;
      joints.rightShoulder.rotation.x = -0.5;
      joints.leftElbow.rotation.x = -0.7;
      joints.rightElbow.rotation.x = -0.8;
      break;
    }
    case "talk": {
      const g = time * 4.2;
      joints.head.rotation.y = Math.sin(g * 0.6) * 0.16;
      joints.head.rotation.x = Math.cos(g * 0.8) * 0.07;
      joints.rightShoulder.rotation.x = -0.45 + Math.sin(g) * 0.22;
      joints.rightElbow.rotation.x = -0.85 + Math.cos(g) * 0.2;
      joints.leftShoulder.rotation.x = -0.25 + Math.cos(g * 0.8) * 0.15;
      joints.leftElbow.rotation.x = -0.55;
      break;
    }
    case "point": {
      joints.chest.rotation.y = -0.18;
      joints.head.rotation.y = -0.12;
      joints.rightShoulder.rotation.x = -1.42 + Math.sin(time * 2.5) * 0.05;
      joints.rightElbow.rotation.x = -0.08;
      joints.leftShoulder.rotation.x = 0.12;
      break;
    }
    case "handshake": {
      joints.spine.rotation.x = 0.08;
      joints.rightShoulder.rotation.x = -0.78 + Math.sin(time * 6) * 0.1;
      joints.rightElbow.rotation.x = -0.45;
      joints.head.rotation.x = 0.06;
      break;
    }
    case "salute": {
      joints.rightShoulder.rotation.x = -1.65;
      joints.rightShoulder.rotation.z = -0.35;
      joints.rightElbow.rotation.x = -1.85;
      joints.spine.rotation.x = -0.04;
      break;
    }
    case "sit_command": {
      joints.pelvis.position.y = 0.56;
      joints.leftHip.rotation.x = -1.35;
      joints.rightHip.rotation.x = -1.35;
      joints.leftKnee.rotation.x = 1.35;
      joints.rightKnee.rotation.x = 1.35;
      joints.leftShoulder.rotation.x = -0.55;
      joints.rightShoulder.rotation.x = -0.55 + Math.sin(time * 2.4) * 0.08;
      joints.leftElbow.rotation.x = -0.65;
      joints.rightElbow.rotation.x = -0.65;
      break;
    }
    case "use_tool": {
      joints.spine.rotation.x = 0.18;
      joints.head.rotation.x = 0.24;
      joints.leftShoulder.rotation.x = -0.75;
      joints.rightShoulder.rotation.x = -0.82 + Math.sin(time * 5) * 0.14;
      joints.leftElbow.rotation.x = -0.85;
      joints.rightElbow.rotation.x = -0.9;
      break;
    }
    case "fall": {
      const p = Math.min(1, (time % 4) / 1.2);
      joints.pelvis.position.y = 0.92 - p * 0.72;
      joints.pelvis.rotation.x = p * 1.42;
      joints.leftShoulder.rotation.z = 0.6 * p;
      joints.rightShoulder.rotation.z = -0.6 * p;
      break;
    }
    case "get_up": {
      const p = Math.min(1, (time % 4) / 1.5);
      joints.pelvis.position.y = 0.28 + p * 0.64;
      joints.pelvis.rotation.x = (1 - p) * 1.1;
      joints.leftKnee.rotation.x = (1 - p) * 1.1;
      joints.rightKnee.rotation.x = (1 - p) * 0.8;
      break;
    }
  }

  // Apply manual Inspector Rig Pose overrides if configured
  if (entity.rigPose) {
    joints.head.rotation.y += (entity.rigPose.headYaw * Math.PI) / 180;
    joints.head.rotation.x += (entity.rigPose.headPitch * Math.PI) / 180;
    joints.spine.rotation.x += (entity.rigPose.spineLean * Math.PI) / 180;
    joints.leftShoulder.rotation.x += (entity.rigPose.leftArmPitch * Math.PI) / 180;
    joints.rightShoulder.rotation.x += (entity.rigPose.rightArmPitch * Math.PI) / 180;
    joints.leftShoulder.rotation.z += (entity.rigPose.armSpread * Math.PI) / 180;
    joints.rightShoulder.rotation.z -= (entity.rigPose.armSpread * Math.PI) / 180;
    joints.leftKnee.rotation.x += (entity.rigPose.kneeBend * Math.PI) / 180;
    joints.rightKnee.rotation.x += (entity.rigPose.kneeBend * Math.PI) / 180;
  }

  // Facial Expressions on eyebrows & mouth
  joints.leftBrow.rotation.z = 0;
  joints.rightBrow.rotation.z = 0;
  joints.mouth.scale.set(1, 1, 1);

  if (expression === "determined") {
    joints.leftBrow.rotation.z = -0.25;
    joints.rightBrow.rotation.z = 0.25;
  } else if (expression === "alert") {
    joints.leftBrow.rotation.z = 0.18;
    joints.rightBrow.rotation.z = -0.18;
    joints.mouth.scale.set(0.75, 1.9, 1);
  } else if (expression === "speaking" || action === "talk") {
    joints.mouth.scale.set(1, 0.8 + Math.abs(Math.sin(time * 11)) * 2.2, 1);
  } else if (expression === "happy") {
    joints.mouth.scale.set(1.25, 1.3, 1);
  } else if (expression === "somber") {
    joints.leftBrow.rotation.z = 0.2;
    joints.rightBrow.rotation.z = -0.2;
    joints.head.rotation.x += 0.08;
  }

  if (joints.cloak) {
    joints.cloak.rotation.x = 0.06 + Math.sin(time * 3.2) * 0.05;
  }
}

export function applyVehicleSubAnimations(
  parts: VehicleParts,
  entity: SceneEntity,
  movingSpeed: number,
  time: number
) {
  const wheelActive = entity.wheelSpin !== false && (movingSpeed > 0.05 || (entity.speed || 0) !== 0);
  if (wheelActive) {
    const spinAngle = time * Math.max(3, movingSpeed * 1.6);
    parts.wheels.forEach((w) => {
      w.rotation.x = spinAngle;
    });
  }
  if (parts.mainRotor) {
    parts.mainRotor.rotation.y = time * 24;
  }
  if (parts.tailRotor) {
    parts.tailRotor.rotation.x = time * 28;
  }
  if (parts.turret) {
    const baseYaw = ((entity.turretYaw || 0) * Math.PI) / 180;
    parts.turret.rotation.y = baseYaw + Math.sin(time * 0.5) * 0.08;
  }
  if (parts.afterburner) {
    const pulse = 0.85 + Math.sin(time * 32) * 0.22;
    parts.afterburner.scale.set(1, pulse, 1);
  }
  if (parts.radar) {
    parts.radar.rotation.y = time * 2.8;
  }
  if (parts.wake) {
    parts.wake.scale.y = 0.9 + Math.sin(time * 4) * 0.12;
  }
}

export function applyDestructiblePhysics(
  chunks: DestructibleChunk[],
  fractureTime: number | undefined,
  time: number
) {
  const trigger = fractureTime ?? 9999;
  if (time < trigger) {
    chunks.forEach((c) => {
      c.mesh.position.copy(c.origin);
      c.mesh.rotation.set(0, 0, 0);
    });
    return;
  }

  const dt = Math.min(4, time - trigger);
  const gravity = 9.8;
  chunks.forEach((c) => {
    const nx = c.origin.x + c.velocity.x * dt;
    const ny = Math.max(0.18, c.origin.y + c.velocity.y * dt - 0.5 * gravity * dt * dt);
    const nz = c.origin.z + c.velocity.z * dt;
    c.mesh.position.set(nx, ny, nz);
    if (ny > 0.2) {
      c.mesh.rotation.set(
        c.rotSpeed.x * dt,
        c.rotSpeed.y * dt,
        c.rotSpeed.z * dt
      );
    }
  });
}
