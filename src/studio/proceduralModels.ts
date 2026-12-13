import * as THREE from "three";
import { EnvironmentConfig, SceneEntity } from "./types";

export interface RiggedCharacterJoints {
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  rightHandSocket: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  cloak?: THREE.Mesh;
}

export interface VehicleParts {
  wheels: THREE.Object3D[];
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  turret?: THREE.Object3D;
  afterburner?: THREE.Object3D;
  radar?: THREE.Object3D;
  wake?: THREE.Object3D;
}

export interface DestructibleChunk {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  rotSpeed: THREE.Vector3;
}

export function resolveMaterialPreset(
  materialId: string | undefined,
  fallbackColor: string,
  roughness = 0.55,
  metalness = 0.25
): THREE.MeshStandardMaterial {
  switch (materialId) {
    case "mat_brushed_steel":
      return new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.24, metalness: 0.88 });
    case "mat_desert_camo":
      return new THREE.MeshStandardMaterial({ color: "#c29b61", roughness: 0.85, metalness: 0.08 });
    case "mat_naval_grey":
      return new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.52, metalness: 0.45 });
    case "mat_carbon_fiber":
      return new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.3, metalness: 0.65 });
    case "mat_gold_accent":
      return new THREE.MeshStandardMaterial({ color: "#fbbf24", roughness: 0.2, metalness: 0.92 });
    case "mat_neon_emissive":
      return new THREE.MeshStandardMaterial({
        color: "#22d3ee",
        emissive: "#06b6d4",
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
    default:
      return new THREE.MeshStandardMaterial({ color: fallbackColor, roughness, metalness });
  }
}

function enableShadowsRecursive(obj: THREE.Object3D, cast: boolean, receive: boolean) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

// ============================================================================
// 1. ARTICULATED RIGGED CHARACTER BUILDER
// ============================================================================
export function buildRiggedCharacter(entity: SceneEntity): {
  root: THREE.Group;
  joints: RiggedCharacterJoints;
} {
  const root = new THREE.Group();
  root.name = entity.id;

  const isCartoon = entity.assetId === "char_cartoon_explorer";
  const isSoldier = entity.assetId === "char_soldier_tactical";
  const isCommander = entity.assetId === "char_commander_officer";
  const isHistorical = entity.assetId === "char_historical_leader";
  const isWarrior = entity.assetId === "char_historical_warrior";
  const isMedic = entity.assetId === "char_civilian_medic";
  const isPilot = entity.assetId === "char_pilot_ace";
  const isEngineer = entity.assetId === "char_engineer_tech";
  const isFemale = entity.assetId === "char_journalist_female";

  const primaryHex =
    entity.colorTint ||
    (isSoldier
      ? "#4d6b3c"
      : isCommander
        ? "#1e3a5f"
        : isHistorical
          ? "#78350f"
          : isWarrior
            ? "#71717a"
            : isMedic
              ? "#dc2626"
              : isPilot
                ? "#115e59"
                : isEngineer
                  ? "#ea580c"
                  : isFemale
                    ? "#0369a1"
                    : "#334155");

  const pantsHex = isHistorical ? "#f5f5f4" : isMedic ? "#1e293b" : "#18181b";
  const skinMat = new THREE.MeshStandardMaterial({ color: "#e0b18c", roughness: 0.65, metalness: 0.04 });
  const clothMat = resolveMaterialPreset(entity.materialId, primaryHex, 0.68, isWarrior ? 0.72 : 0.15);
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.5, metalness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isMedic ? "#f8fafc" : isHistorical || isCommander ? "#eab308" : "#94a3b8",
    roughness: 0.35,
    metalness: 0.55,
  });

  // Pelvis root bone at hip height (~0.92m)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  root.add(pelvis);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.22), pantsMat);
  pelvis.add(pelvisMesh);

  // Spine & Chest
  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.2), clothMat);
  abdomen.position.set(0, 0.12, 0);
  spine.add(abdomen);

  const chest = new THREE.Group();
  chest.position.set(0, 0.24, 0);
  spine.add(chest);

  const torsoW = isFemale ? 0.35 : 0.4;
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.32, 0.23), clothMat);
  torsoMesh.position.set(0, 0.16, 0);
  chest.add(torsoMesh);

  // Vest / Armor / Collar details
  if (isSoldier || isWarrior || isMedic || isEngineer) {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.04, 0.26, 0.26), accentMat);
    vest.position.set(0, 0.16, 0);
    chest.add(vest);
  }

  let cloak: THREE.Mesh | undefined;
  if (isHistorical) {
    cloak = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.92, 0.05),
      new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.8 })
    );
    cloak.position.set(0, -0.14, -0.14);
    chest.add(cloak);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.33, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
  neckMesh.position.set(0, 0.04, 0);
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.1, 0);
  neck.add(head);

  const headScale = isCartoon ? 1.38 : 1.0;
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.23 * headScale, 0.26 * headScale, 0.24 * headScale), skinMat);
  skull.position.set(0, 0.13 * headScale, 0);
  head.add(skull);

  // Facial features (eyes, eyebrows, mouth for live facial expressions!)
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const pupilMat = new THREE.MeshBasicMaterial({ color: "#0f172a" });
  const browMat = new THREE.MeshStandardMaterial({ color: "#1f2937" });
  const mouthMat = new THREE.MeshStandardMaterial({ color: "#7f1d1d" });

  const eyeSize = isCartoon ? 0.048 : 0.028;
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(eyeSize, eyeSize, 0.02), eyeWhiteMat);
    eye.position.set(side * 0.055 * headScale, 0.145 * headScale, 0.122 * headScale);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(eyeSize * 0.55, eyeSize * 0.55, 0.025), pupilMat);
    pupil.position.z = 0.005;
    eye.add(pupil);
    head.add(eye);
  });

  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055 * headScale, 0.014, 0.02), browMat);
  leftBrow.position.set(-0.055 * headScale, 0.185 * headScale, 0.124 * headScale);
  head.add(leftBrow);

  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055 * headScale, 0.014, 0.02), browMat);
  rightBrow.position.set(0.055 * headScale, 0.185 * headScale, 0.124 * headScale);
  head.add(rightBrow);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.07 * headScale, 0.018, 0.02), mouthMat);
  mouth.position.set(0, 0.075 * headScale, 0.124 * headScale);
  head.add(mouth);

  // Headgear / Hair per archetype
  if (isSoldier || isWarrior || isPilot || isEngineer) {
    const helmetColor = isEngineer ? "#facc15" : isPilot ? "#f8fafc" : isWarrior ? "#9ca3af" : "#3f6212";
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.155 * headScale, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.35, metalness: 0.45 })
    );
    helmet.position.set(0, 0.17 * headScale, 0);
    head.add(helmet);
    if (isPilot) {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.09, 0.05),
        new THREE.MeshStandardMaterial({ color: "#0ea5e9", roughness: 0.1, metalness: 0.9 })
      );
      visor.position.set(0, 0.15, 0.12);
      head.add(visor);
    }
  } else if (isHistorical) {
    const ghutra = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.28, 0.27),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.85 })
    );
    ghutra.position.set(0, 0.16, -0.02);
    head.add(ghutra);
    const agal = new THREE.Mesh(
      new THREE.TorusGeometry(0.135, 0.018, 8, 18),
      darkMat
    );
    agal.rotation.x = Math.PI / 2;
    agal.position.set(0, 0.26, -0.01);
    head.add(agal);
  } else if (isCommander) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.07, 14), clothMat);
    cap.position.set(0, 0.27, 0);
    head.add(cap);
  } else {
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.245 * headScale, (isFemale ? 0.24 : 0.1) * headScale, 0.255 * headScale),
      new THREE.MeshStandardMaterial({ color: isCartoon ? "#7c2d12" : "#1e1b18", roughness: 0.8 })
    );
    hair.position.set(0, (isFemale ? 0.17 : 0.24) * headScale, -0.015);
    head.add(hair);
  }

  // Arms (Shoulder -> UpperArm -> Elbow -> ForeArm -> Hand)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (torsoW / 2 + 0.065), 0.28, 0);
    chest.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), clothMat);
    upperArm.position.set(0, -0.13, 0);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const foreArm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.25, 0.095), skinMat);
    foreArm.position.set(0, -0.12, 0);
    elbow.add(foreArm);

    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.25, 0.02);
    elbow.add(handSocket);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), skinMat);
    handSocket.add(hand);

    return { shoulder, elbow, handSocket };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Equipped Hand Prop
  const propType =
    entity.equippedProp ||
    (isSoldier ? "rifle" : isWarrior ? "sword" : isEngineer ? "tablet" : isMedic ? "medkit" : "none");
  if (propType !== "none") {
    const propGroup = buildEquippedItem(propType);
    rightArm.handSocket.add(propGroup);
  }

  // Legs (Hip -> Thigh -> Knee -> Shin -> Boot)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.04, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.42, 0.14), pantsMat);
    thigh.position.set(0, -0.21, 0);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.38, 0.12), pantsMat);
    shin.position.set(0, -0.19, 0);
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.1, 0.22), darkMat);
    boot.position.set(0, -0.41, 0.04);
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  enableShadowsRecursive(root, entity.castShadow, entity.receiveShadow);

  return {
    root,
    joints: {
      pelvis,
      spine,
      chest,
      neck,
      head,
      leftBrow,
      rightBrow,
      mouth,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      rightHandSocket: rightArm.handSocket,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      cloak,
    },
  };
}

function buildEquippedItem(type: NonNullable<SceneEntity["equippedProp"]>): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.8, roughness: 0.3 });
  if (type === "rifle") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.58), metal);
    body.position.set(0, -0.02, 0.22);
    g.add(body);
  } else if (type === "sword") {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.06, 0.75),
      new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.92, roughness: 0.15 })
    );
    blade.position.set(0, 0, 0.36);
    g.add(blade);
  } else if (type === "tablet") {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.02, 0.16),
      new THREE.MeshStandardMaterial({ color: "#0ea5e9", emissive: "#0284c7", emissiveIntensity: 0.8 })
    );
    pad.position.set(0, 0, 0.1);
    g.add(pad);
  } else if (type === "medkit") {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.12),
      new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.4 })
    );
    box.position.set(0.05, -0.08, 0.04);
    g.add(box);
  } else if (type === "radio") {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.05), metal);
    r.position.set(0, 0.02, 0.05);
    g.add(r);
  } else if (type === "flag") {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 8), metal);
    pole.position.set(0, 0.5, 0.05);
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.38, 0.55),
      new THREE.MeshStandardMaterial({ color: "#10b981", roughness: 0.6 })
    );
    cloth.position.set(0, 0.92, -0.22);
    g.add(pole, cloth);
  }
  return g;
}

// ============================================================================
// 2. ARTICULATED VEHICLES, AIRCRAFT & NAVAL VESSELS
// ============================================================================
export function buildArticulatedVehicle(entity: SceneEntity): {
  root: THREE.Group;
  parts: VehicleParts;
} {
  const root = new THREE.Group();
  root.name = entity.id;
  const parts: VehicleParts = { wheels: [] };

  const bodyMat = resolveMaterialPreset(
    entity.materialId,
    entity.colorTint || "#475569",
    0.4,
    0.55
  );
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#38bdf8",
    roughness: 0.12,
    metalness: 0.85,
    transparent: true,
    opacity: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.8, roughness: 0.25 });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: "#fef08a",
    emissive: "#fde047",
    emissiveIntensity: entity.headlightsOn !== false ? 1.8 : 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: "#ef4444",
    emissive: "#dc2626",
    emissiveIntensity: 1.2,
  });

  const makeWheel = (x: number, y: number, z: number, radius = 0.42, width = 0.26) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    root.add(wg);
    parts.wheels.push(wg);
  };

  const id = entity.assetId;

  if (id === "veh_tank_mbt") {
    // Main Battle Tank
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 5.4), bodyMat);
    hull.position.y = 0.85;
    root.add(hull);

    // Side armored tracks
    [-1.45, 1.45].forEach((sx) => {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.82, 5.2), tireMat);
      track.position.set(sx, 0.52, 0);
      root.add(track);
      for (let wz = -2.0; wz <= 2.0; wz += 1.0) {
        makeWheel(sx, 0.44, wz, 0.38, 0.48);
      }
    });

    const turret = new THREE.Group();
    turret.position.set(0, 1.45, -0.2);
    const turretHead = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 2.6), bodyMat);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 3.6, 12),
      new THREE.MeshStandardMaterial({ color: "#27272a", metalness: 0.7, roughness: 0.4 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 2.7);
    turret.add(turretHead, barrel);
    root.add(turret);
    parts.turret = turret;
  } else if (id === "veh_apc_armored") {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.25, 5.2), bodyMat);
    hull.position.y = 1.1;
    root.add(hull);
    for (const wz of [-1.8, -0.6, 0.6, 1.8]) {
      makeWheel(-1.3, 0.5, wz, 0.5, 0.34);
      makeWheel(1.3, 0.5, wz, 0.5, 0.34);
    }
    const turret = new THREE.Group();
    turret.position.set(0, 1.88, 0.3);
    const tBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.3), bodyMat);
    const autocannon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.8, 10), tireMat);
    autocannon.rotation.x = Math.PI / 2;
    autocannon.position.set(0, 0, 1.2);
    turret.add(tBox, autocannon);
    root.add(turret);
    parts.turret = turret;
  } else if (id === "sea_destroyer_ship" || id === "sea_patrol_boat") {
    const isShip = id === "sea_destroyer_ship";
    const scaleL = isShip ? 11.5 : 5.4;
    const scaleW = isShip ? 2.6 : 1.7;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(scaleW, isShip ? 1.4 : 0.8, scaleL), bodyMat);
    hull.position.y = isShip ? 0.65 : 0.38;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(scaleW * 0.7, isShip ? 3.2 : 1.6, 4), bodyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, isShip ? 0.7 : 0.4, scaleL / 2 + (isShip ? 1.2 : 0.6));
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(scaleW * 0.72, isShip ? 1.9 : 0.95, scaleL * 0.28),
      bodyMat
    );
    bridge.position.set(0, isShip ? 2.1 : 1.1, isShip ? 0.8 : 0.2);
    const bridgeGlass = new THREE.Mesh(
      new THREE.BoxGeometry(scaleW * 0.74, 0.35, 0.2),
      glassMat
    );
    bridgeGlass.position.set(0, isShip ? 2.55 : 1.25, (isShip ? 0.8 : 0.2) + scaleL * 0.14);

    const radar = new THREE.Group();
    radar.position.set(0, isShip ? 3.4 : 1.75, isShip ? 0.8 : 0.2);
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.18), rimMat);
    radar.add(radarBar);
    parts.radar = radar;

    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(scaleW * 1.6, scaleL * 1.3),
      new THREE.MeshBasicMaterial({ color: "#e0f2fe", transparent: true, opacity: 0.42 })
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.06, -scaleL * 0.25);
    parts.wake = wake;

    root.add(hull, bow, bridge, bridgeGlass, radar, wake);
  } else if (id === "air_fighter_jet") {
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 5.6, 12), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.y = 1.2;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8, 12), bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.2, 3.7);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), glassMat);
    canopy.scale.set(0.9, 0.75, 2.2);
    canopy.position.set(0, 1.52, 1.3);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.09, 2.1), bodyMat);
    wings.position.set(0, 1.15, -0.3);
    [-0.55, 0.55].forEach((tx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 1.1), bodyMat);
      fin.position.set(tx, 1.65, -2.1);
      fin.rotation.z = tx * -0.22;
      root.add(fin);
    });
    const afterburner = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 1.5, 12),
      new THREE.MeshBasicMaterial({ color: "#fb923c", transparent: true, opacity: 0.88 })
    );
    afterburner.rotation.x = -Math.PI / 2;
    afterburner.position.set(0, 1.2, -3.5);
    parts.afterburner = afterburner;
    root.add(fuselage, nose, canopy, wings, afterburner);
  } else if (id === "air_transport_cargo" || id === "air_drone_recon") {
    const isCargo = id === "air_transport_cargo";
    const s = isCargo ? 1.5 : 0.6;
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * s, 0.62 * s, 6.2 * s, 14), bodyMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.4 * s;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.8 * s, 0.14 * s, 1.3 * s), bodyMat);
    wing.position.set(0, 1.75 * s, 0.3 * s);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 1.6 * s, 1.2 * s), bodyMat);
    vTail.position.set(0, 2.3 * s, -2.6 * s);
    root.add(fuse, wing, vTail);
    makeWheel(-0.6 * s, 0.35 * s, -0.5 * s, 0.32 * s, 0.2 * s);
    makeWheel(0.6 * s, 0.35 * s, -0.5 * s, 0.32 * s, 0.2 * s);
    makeWheel(0, 0.32 * s, 2.2 * s, 0.28 * s, 0.18 * s);
  } else if (id === "air_heli_tactical") {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.35, 3.4), bodyMat);
    cabin.position.set(0, 1.35, 0.3);
    const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 10), glassMat);
    noseGlass.position.set(0, 1.32, 1.85);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 3.4), bodyMat);
    tailBoom.position.set(0, 1.5, -2.8);

    // Landing skids
    [-0.75, 0.75].forEach((sx) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), tireMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.15, 0.3);
      root.add(skid);
    });

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.22, 0.25);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.04, 0.26), tireMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 6.8), tireMat);
    mainRotor.add(blade1, blade2);
    parts.mainRotor = mainRotor;

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.24, 1.65, -4.35);
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.35, 0.14), tireMat);
    tailRotor.add(tBlade);
    parts.tailRotor = tailRotor;

    root.add(cabin, noseGlass, tailBoom, mainRotor, tailRotor);
  } else {
    // Ground Cars / SUV / Truck / Humvee
    const isTruck = id === "veh_truck_logistics";
    const isSuv = id === "veh_suv_chase" || id === "veh_military_humvee";
    const length = isTruck ? 5.8 : 4.2;
    const width = isTruck ? 2.2 : 1.9;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, 0.65, length), bodyMat);
    chassis.position.y = 0.68;

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.9, isTruck ? 1.15 : isSuv ? 0.78 : 0.62, isTruck ? 1.6 : 2.1),
      bodyMat
    );
    cabin.position.set(0, isTruck ? 1.55 : 1.28, isTruck ? 1.8 : -0.1);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.84, 0.48, 0.12),
      glassMat
    );
    windshield.position.set(0, isTruck ? 1.62 : 1.3, isTruck ? 2.61 : 0.96);
    windshield.rotation.x = isTruck ? 0 : -0.25;

    root.add(chassis, cabin, windshield);

    if (isTruck) {
      const cargoBox = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.96, 1.55, 3.6),
        new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.6 })
      );
      cargoBox.position.set(0, 1.75, -0.95);
      root.add(cargoBox);
    }

    // Headlights & Taillights
    [-width * 0.34, width * 0.34].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headLightMat);
      hl.position.set(lx, 0.72, length / 2 + 0.03);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailLightMat);
      tl.position.set(lx, 0.74, -length / 2 - 0.03);
      root.add(hl, tl);
    });

    const wheelX = width / 2 + 0.02;
    if (isTruck) {
      for (const wz of [-2.0, -0.9, 1.8]) {
        makeWheel(-wheelX, 0.44, wz, 0.44, 0.28);
        makeWheel(wheelX, 0.44, wz, 0.44, 0.28);
      }
    } else {
      for (const wz of [-1.25, 1.28]) {
        makeWheel(-wheelX, 0.4, wz, 0.4, 0.26);
        makeWheel(wheelX, 0.4, wz, 0.4, 0.26);
      }
    }
  }

  enableShadowsRecursive(root, entity.castShadow, entity.receiveShadow);
  return { root, parts };
}

// ============================================================================
// 3. PROPS & DESTRUCTIBLE STRUCTURES
// ============================================================================
export function buildPropEntity(entity: SceneEntity): {
  root: THREE.Group;
  destructibleChunks?: DestructibleChunk[];
  animatedPart?: THREE.Object3D;
} {
  const root = new THREE.Group();
  root.name = entity.id;
  const mat = resolveMaterialPreset(entity.materialId, entity.colorTint || "#64748b", 0.65, 0.25);

  let destructibleChunks: DestructibleChunk[] | undefined;
  let animatedPart: THREE.Object3D | undefined;

  switch (entity.assetId) {
    case "prop_destructible_wall":
    case "prop_fuel_depot": {
      destructibleChunks = [];
      const isFuel = entity.assetId === "prop_fuel_depot";
      const rows = 4;
      const cols = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const brickMat = new THREE.MeshStandardMaterial({
            color: isFuel ? (r % 2 === 0 ? "#ea580c" : "#cbd5e1") : "#991b1b",
            roughness: 0.7,
          });
          const geo = isFuel
            ? new THREE.CylinderGeometry(0.28, 0.28, 0.42, 8)
            : new THREE.BoxGeometry(0.62, 0.42, 0.34);
          const mesh = new THREE.Mesh(geo, brickMat);
          const ox = (c - (cols - 1) / 2) * 0.65;
          const oy = 0.22 + r * 0.44;
          const oz = isFuel ? Math.sin(c) * 0.25 : 0;
          mesh.position.set(ox, oy, oz);
          root.add(mesh);

          destructibleChunks.push({
            mesh,
            origin: new THREE.Vector3(ox, oy, oz),
            velocity: new THREE.Vector3(
              ox * 3.5 + (Math.sin(r * 7 + c) * 2.5),
              3.5 + r * 1.4,
              (Math.cos(c * 5 + r) * 4.2) + 1.5
            ),
            rotSpeed: new THREE.Vector3(2.5 + r, 3.1 - c, 1.8),
          });
        }
      }
      break;
    }
    case "prop_skyscraper_block": {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 11, 4.2), mat);
      tower.position.y = 5.5;
      root.add(tower);
      const winMat = new THREE.MeshBasicMaterial({ color: "#fde68a" });
      for (let y = 1.5; y <= 9.5; y += 1.6) {
        for (let x = -1.2; x <= 1.2; x += 1.2) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), winMat);
          win.position.set(x, y, 2.12);
          root.add(win);
        }
      }
      break;
    }
    case "prop_pine_cluster": {
      const trunkMat = new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.8 });
      [
        { x: 0, z: 0, s: 1.1 },
        { x: -1.1, z: 0.7, s: 0.85 },
        { x: 1.0, z: -0.6, s: 0.95 },
      ].forEach((t) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * t.s, 0.2 * t.s, 1.4 * t.s, 8), trunkMat);
        trunk.position.set(t.x, 0.7 * t.s, t.z);
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.0 * t.s, 2.2 * t.s, 9), leafMat);
        c1.position.set(t.x, 2.1 * t.s, t.z);
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.75 * t.s, 1.8 * t.s, 9), leafMat);
        c2.position.set(t.x, 3.2 * t.s, t.z);
        root.add(trunk, c1, c2);
      });
      break;
    }
    case "prop_concrete_barrier": {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.55), mat);
      b.position.y = 0.48;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.16, 0.57),
        new THREE.MeshBasicMaterial({ color: "#eab308" })
      );
      stripe.position.y = 0.82;
      root.add(b, stripe);
      break;
    }
    case "prop_cargo_crates": {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.3), mat);
      c1.position.set(-0.5, 0.55, 0);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 1.0), mat);
      c2.position.set(0.75, 0.45, 0.2);
      const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.8, 0.85), mat);
      c3.position.set(-0.4, 1.5, 0);
      root.add(c1, c2, c3);
      break;
    }
    case "prop_command_desk": {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.0), mat);
      desk.position.y = 0.425;
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.9, 0.08),
        new THREE.MeshStandardMaterial({ color: "#0ea5e9", emissive: "#0284c7", emissiveIntensity: 0.9 })
      );
      screen.position.set(0, 1.35, -0.3);
      root.add(desk, screen);
      break;
    }
    case "prop_radar_dish": {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 1.4, 12), mat);
      base.position.y = 0.7;
      const dishGroup = new THREE.Group();
      dishGroup.position.set(0, 1.65, 0);
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
        new THREE.MeshStandardMaterial({ color: "#e2e8f0", side: THREE.DoubleSide, metalness: 0.7, roughness: 0.3 })
      );
      dish.rotation.x = Math.PI * 0.68;
      dishGroup.add(dish);
      root.add(base, dishGroup);
      animatedPart = dishGroup;
      break;
    }
    case "prop_flag_pole": {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.07, 5.2, 10),
        new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.8 })
      );
      pole.position.y = 2.6;
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 1.1, 10, 4),
        new THREE.MeshStandardMaterial({
          color: entity.colorTint || "#10b981",
          side: THREE.DoubleSide,
          roughness: 0.65,
        })
      );
      cloth.position.set(0.92, 4.55, 0);
      root.add(pole, cloth);
      animatedPart = cloth;
      break;
    }
    case "prop_map_marker": {
      const pin = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.3, 16),
        new THREE.MeshStandardMaterial({
          color: entity.colorTint || "#eab308",
          emissive: entity.colorTint || "#ca8a04",
          emissiveIntensity: 0.75,
        })
      );
      pin.rotation.x = Math.PI;
      pin.position.y = 1.1;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.82, 24),
        new THREE.MeshBasicMaterial({ color: entity.colorTint || "#fde047", side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      root.add(pin, ring);
      animatedPart = ring;

      // Tactical route line if routeTarget exists
      if (entity.routeTarget) {
        const pts = [
          new THREE.Vector3(0, 0.15, 0),
          new THREE.Vector3(
            (entity.routeTarget.x - entity.position.x) * 0.5,
            1.4,
            (entity.routeTarget.z - entity.position.z) * 0.5
          ),
          new THREE.Vector3(
            entity.routeTarget.x - entity.position.x,
            0.15,
            entity.routeTarget.z - entity.position.z
          ),
        ];
        const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.08, 8, false),
          new THREE.MeshBasicMaterial({ color: "#fbbf24" })
        );
        root.add(tube);
      }
      break;
    }
    case "prop_product_pedestal": {
      const stage = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 2.1, 0.35, 32),
        new THREE.MeshStandardMaterial({ color: "#18181b", metalness: 0.7, roughness: 0.2 })
      );
      stage.position.y = 0.18;
      const goldRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.82, 0.05, 12, 48),
        new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#d97706", emissiveIntensity: 0.9 })
      );
      goldRing.rotation.x = Math.PI / 2;
      goldRing.position.y = 0.36;
      const heroGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 1),
        new THREE.MeshStandardMaterial({
          color: entity.colorTint || "#fbbf24",
          metalness: 0.95,
          roughness: 0.12,
        })
      );
      heroGem.position.y = 1.45;
      root.add(stage, goldRing, heroGem);
      animatedPart = heroGem;
      break;
    }
    default: {
      // Road sign / default prop
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), mat);
      post.position.y = 1.6;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.9, 0.1),
        new THREE.MeshStandardMaterial({ color: "#0369a1", roughness: 0.4 })
      );
      board.position.y = 2.85;
      root.add(post, board);
      break;
    }
  }

  enableShadowsRecursive(root, entity.castShadow, entity.receiveShadow);
  return { root, destructibleChunks, animatedPart };
}

// ============================================================================
// 4. RICH 3D PROCEDURAL ENVIRONMENTS (All 12 Environments)
// ============================================================================
export function buildEnvironmentScene(env: EnvironmentConfig): {
  group: THREE.Group;
  waterMesh?: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = "environment_root";
  let waterMesh: THREE.Mesh | undefined;

  const id = env.assetId;
  const isNight = env.timeOfDay === "night";

  // Base Ground Plane
  const defaultGroundColors: Record<string, string> = {
    env_modern_city: "#1e293b",
    env_street_alley: "#27272a",
    env_desert_dunes: "#d97706",
    env_mountain_pass: "#475569",
    env_dense_forest: "#14532d",
    env_coastal_shore: "#d6d3d1",
    env_seaport_harbor: "#0c4a6e",
    env_airbase_runway: "#1f2937",
    env_industrial_zone: "#292524",
    env_battlefield_front: "#44403c",
    env_command_center: "#090d16",
    env_tactical_world_map: "#071326",
  };

  const groundHex = env.groundColor || defaultGroundColors[id] || "#1e293b";
  const groundGeo = new THREE.PlaneGeometry(180, 180, 36, 36);

  // Add subtle terrain relief for natural environments
  if (
    id === "env_desert_dunes" ||
    id === "env_mountain_pass" ||
    id === "env_battlefield_front" ||
    id === "env_dense_forest"
  ) {
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const distCenter = Math.hypot(vx, vy);
      // Keep central stage flat enough for characters/vehicles while sculpting outer horizon
      const centerMask = Math.min(1, Math.max(0, (distCenter - 12) / 24));
      const heightAmp = id === "env_mountain_pass" ? 9.5 : id === "env_desert_dunes" ? 3.8 : 2.2;
      const z =
        (Math.sin(vx * 0.09) * Math.cos(vy * 0.09) + Math.sin(vx * 0.04 + 1.3) * 0.6) *
        heightAmp *
        centerMask;
      pos.setZ(i, Math.max(-0.5, z));
    }
    groundGeo.computeVertexNormals();
  }

  const groundMat = new THREE.MeshStandardMaterial({
    color: groundHex,
    roughness: id === "env_command_center" || id === "env_tactical_world_map" ? 0.3 : 0.88,
    metalness: id === "env_command_center" ? 0.45 : 0.08,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Environment-specific architectural & geographic structures
  if (id === "env_modern_city" || id === "env_street_alley") {
    // Asphalt Main Boulevard
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 140),
      new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.72 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    road.receiveShadow = true;
    group.add(road);

    // Center dashed lane lines
    const dashMat = new THREE.MeshBasicMaterial({ color: "#fbbf24" });
    for (let z = -55; z <= 55; z += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.8), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.035, z);
      group.add(dash);
    }

    // Skyscrapers & Streetlights along both sides
    const bldgMat1 = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.5 });
    const bldgMat2 = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.55, metalness: 0.35 });
    const windowGlow = new THREE.MeshBasicMaterial({
      color: isNight ? "#fde68a" : "#bae6fd",
    });

    const count = id === "env_modern_city" ? 10 : 6;
    for (let i = -count; i <= count; i++) {
      if (Math.abs(i) < 1 && id === "env_modern_city") continue;
      [-1, 1].forEach((side, sIdx) => {
        const h =
          id === "env_modern_city"
            ? 8 + ((Math.abs(i * 7 + sIdx * 3) % 5) * 5.5)
            : 6 + ((Math.abs(i * 3) % 3) * 3);
        const w = 4.6;
        const d = 4.8;
        const bx = side * (9.5 + (Math.abs(i) % 2) * 3.5);
        const bz = i * 8.5;

        const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 === 0 ? bldgMat1 : bldgMat2);
        bldg.position.set(bx, h / 2, bz);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        group.add(bldg);

        // Lit Window Strips
        for (let wy = 2; wy < h - 1; wy += 2.2) {
          const strip = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 0.65), windowGlow);
          strip.position.set(bx - side * (w / 2 + 0.03), wy, bz);
          strip.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          group.add(strip);
        }
      });
    }

    // Streetlamps
    const poleMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.7 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: "#fef08a" });
    for (let z = -36; z <= 36; z += 12) {
      [-6.2, 6.2].forEach((lx) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.8, 8), poleMat);
        pole.position.set(lx, 2.4, z);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bulbMat);
        bulb.position.set(lx * 0.9, 4.8, z);
        group.add(pole, bulb);
      });
    }
  } else if (id === "env_seaport_harbor" || id === "env_coastal_shore") {
    // Animated Ocean Water Plane
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180, 28, 28),
      new THREE.MeshStandardMaterial({
        color: "#0369a1",
        roughness: 0.18,
        metalness: 0.72,
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.08;
    group.add(water);
    waterMesh = water;

    if (id === "env_seaport_harbor") {
      // Concrete Harbor Pier on X < -4
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(36, 1.8, 120),
        new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85 })
      );
      pier.position.set(-23, 0.8, 0);
      pier.receiveShadow = true;
      group.add(pier);

      // Harbor Gantry Cranes & Shipping Containers
      const craneMat = new THREE.MeshStandardMaterial({ color: "#ea580c", metalness: 0.5, roughness: 0.45 });
      for (const cz of [-22, 6, 30]) {
        const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 13, 0.8), craneMat);
        leg1.position.set(-9, 6.5, cz - 2.5);
        const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 13, 0.8), craneMat);
        leg2.position.set(-9, 6.5, cz + 2.5);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(16, 0.9, 1.4), craneMat);
        boom.position.set(-5, 12.8, cz);
        group.add(leg1, leg2, boom);
      }

      const containerColors = ["#0284c7", "#dc2626", "#16a34a", "#d97706"];
      for (let i = 0; i < 14; i++) {
        const cMesh = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 2.5, 6.0),
          new THREE.MeshStandardMaterial({ color: containerColors[i % containerColors.length], roughness: 0.6 })
        );
        cMesh.position.set(-16 - (i % 3) * 3.2, 2.95 + Math.floor(i / 6) * 2.55, -28 + (i % 6) * 10);
        cMesh.castShadow = true;
        group.add(cMesh);
      }
    } else {
      // Coastal Shore Beach & Lighthouse
      const beach = new THREE.Mesh(
        new THREE.BoxGeometry(45, 1.2, 140),
        new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.92 })
      );
      beach.position.set(-22, 0.4, 0);
      beach.receiveShadow = true;
      group.add(beach);

      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.8, 13, 16),
        new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.5 })
      );
      tower.position.set(-16, 7, -18);
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 1.8, 12),
        new THREE.MeshBasicMaterial({ color: "#fef08a" })
      );
      beacon.position.set(-16, 14.2, -18);
      group.add(tower, beacon);
    }
  } else if (id === "env_airbase_runway") {
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 150),
      new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.65 })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.y = 0.03;
    runway.receiveShadow = true;
    group.add(runway);

    // Runway Edge Lights
    const edgeLightMat = new THREE.MeshBasicMaterial({ color: "#38bdf8" });
    for (let z = -60; z <= 60; z += 8) {
      [-7.2, 7.2].forEach((rx) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), edgeLightMat);
        dot.position.set(rx, 0.2, z);
        group.add(dot);
      });
    }

    // Control Tower & Hangars
    const hangarMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.5, roughness: 0.5 });
    for (const hz of [-24, 0, 24]) {
      const hangar = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 14, 16, 1, false, 0, Math.PI), hangarMat);
      hangar.rotation.z = Math.PI / 2;
      hangar.rotation.y = Math.PI / 2;
      hangar.position.set(-20, 0, hz);
      group.add(hangar);
    }
    const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(3.5, 15, 3.5), hangarMat);
    towerShaft.position.set(18, 7.5, -16);
    const towerCab = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 2.6, 2.8, 8),
      new THREE.MeshStandardMaterial({ color: "#38bdf8", metalness: 0.8, roughness: 0.2 })
    );
    towerCab.position.set(18, 16.2, -16);
    group.add(towerShaft, towerCab);
  } else if (id === "env_industrial_zone") {
    const tankMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.6, roughness: 0.35 });
    const pipeMat = new THREE.MeshStandardMaterial({ color: "#ea580c", metalness: 0.5, roughness: 0.4 });
    for (const tz of [-18, -4, 10]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 8.5, 20), tankMat);
      silo.position.set(-14, 4.25, tz);
      silo.castShadow = true;
      group.add(silo);
    }
    for (const sx of [12, 18]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 18, 14), pipeMat);
      stack.position.set(sx, 9, -14);
      group.add(stack);
    }
  } else if (id === "env_command_center") {
    // Strategic Operations Room Interior
    const wallMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5, metalness: 0.4 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(34, 12, 0.8), wallMat);
    backWall.position.set(0, 6, -14);
    group.add(backWall);

    // Giant Illuminated Tactical Wall Screen
    const bigScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 6.5),
      new THREE.MeshStandardMaterial({
        color: "#0c4a6e",
        emissive: "#0284c7",
        emissiveIntensity: 0.85,
      })
    );
    bigScreen.position.set(0, 6.2, -13.5);
    group.add(bigScreen);

    // Central Holographic Map Table
    const holoBase = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.2, 0.9, 24),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.7, roughness: 0.25 })
    );
    holoBase.position.set(0, 0.45, 0);
    const holoTop = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 3.5, 0.08, 24),
      new THREE.MeshStandardMaterial({
        color: "#22d3ee",
        emissive: "#0891b2",
        emissiveIntensity: 1.1,
      })
    );
    holoTop.position.set(0, 0.94, 0);
    group.add(holoBase, holoTop);
  } else if (id === "env_tactical_world_map") {
    // Geopolitical & Historical 3D Relief Map Platform
    const gridHelper = new THREE.GridHelper(90, 45, "#0ea5e9", "#1e3a8a");
    gridHelper.position.y = 0.04;
    group.add(gridHelper);

    const landMat = new THREE.MeshStandardMaterial({
      color: "#1e293b",
      roughness: 0.55,
      metalness: 0.25,
    });
    const borderMat = new THREE.MeshBasicMaterial({ color: "#eab308", wireframe: true });

    const regions = [
      { x: -10, z: -6, w: 14, d: 10, h: 0.45 },
      { x: 4, z: -4, w: 12, d: 9, h: 0.65 },
      { x: 14, z: 6, w: 10, d: 11, h: 0.5 },
      { x: -6, z: 9, w: 13, d: 8, h: 0.4 },
      { x: 0, z: -16, w: 22, d: 7, h: 0.55 },
    ];
    regions.forEach((r) => {
      const geo = new THREE.BoxGeometry(r.w, r.h, r.d);
      const landmass = new THREE.Mesh(geo, landMat);
      landmass.position.set(r.x, r.h / 2, r.z);
      landmass.receiveShadow = true;
      group.add(landmass);
      if (env.mapShowBorders !== false) {
        const border = new THREE.Mesh(geo, borderMat);
        border.position.copy(landmass.position);
        group.add(border);
      }
    });
  } else if (id === "env_dense_forest") {
    const trunkMat = new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.9 });
    const pineMat = new THREE.MeshStandardMaterial({ color: "#166534", roughness: 0.8 });
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * Math.PI * 2;
      const dist = 11 + (i % 5) * 6.5;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      const s = 0.9 + (i % 3) * 0.35;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.26 * s, 2 * s, 7), trunkMat);
      trunk.position.set(tx, s, tz);
      const foliage = new THREE.Mesh(new THREE.ConeGeometry(1.4 * s, 4.2 * s, 8), pineMat);
      foliage.position.set(tx, 3.2 * s, tz);
      foliage.castShadow = true;
      group.add(trunk, foliage);
    }
  } else if (id === "env_desert_dunes" || id === "env_mountain_pass" || id === "env_battlefield_front") {
    const rockMat = new THREE.MeshStandardMaterial({
      color: id === "env_desert_dunes" ? "#b45309" : "#57534e",
      roughness: 0.92,
    });
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 16 + (i % 3) * 8;
      const s = id === "env_mountain_pass" ? 4.5 + (i % 4) * 2.5 : 1.8 + (i % 3) * 1.2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.position.set(Math.cos(angle) * dist, s * 0.55, Math.sin(angle) * dist);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }
  }

  return { group, waterMesh };
}
