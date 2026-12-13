import * as THREE from "three";
import type { EnvironmentId } from "./catalog";
import type { TextureBundle } from "./textures";

export interface BuiltEnvironment {
  group: THREE.Group;
  ground: THREE.Mesh;
  update: (dt: number, timeSec: number) => void;
  dispose: () => void;
}

function makeSky(top: number, mid: number, bottom: number) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(85, 28, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(top) },
        mid: { value: new THREE.Color(mid) },
        bottom: { value: new THREE.Color(bottom) },
      },
      vertexShader: `varying vec3 vPos;
        void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = mix(mid, top, smoothstep(0.02, 0.55, h));
          col = mix(bottom, col, smoothstep(-0.14, 0.16, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
}

export function buildEnvironment(
  env: EnvironmentId,
  tex: TextureBundle,
  scene: THREE.Scene,
): BuiltEnvironment {
  const group = new THREE.Group();
  let particles: THREE.Points | null = null;
  let isRain = false;

  // Lighting + Sky + Fog tuned for rich readable contrast (never pitch-black mud!)
  const palettes: Record<
    EnvironmentId,
    { sky: [number, number, number]; fog: number; fogDensity: number; key: number; keyInt: number; hemi: [number, number, number] }
  > = {
    aleppo_street: {
      sky: [0x1b2336, 0x5c3724, 0xd48342],
      fog: 0x2d2018,
      fogDensity: 0.015,
      key: 0xffd49e,
      keyInt: 2.3,
      hemi: [0x8b86a4, 0x2a1f16, 0.95],
    },
    desert_front: {
      sky: [0x1f3a5c, 0x8f5b33, 0xe8a85c],
      fog: 0x593d28,
      fogDensity: 0.013,
      key: 0xffe0aa,
      keyInt: 2.6,
      hemi: [0xb4a498, 0x45311e, 1.05],
    },
    city_plaza: {
      sky: [0x090f1d, 0x162238, 0x2a3b52],
      fog: 0x101826,
      fogDensity: 0.017,
      key: 0xa4c8ff,
      keyInt: 1.65,
      hemi: [0x6e85b0, 0x141820, 0.85],
    },
    harbor_docks: {
      sky: [0x0c1824, 0x1d3444, 0x3b5868],
      fog: 0x152530,
      fogDensity: 0.016,
      key: 0xffdca8,
      keyInt: 1.9,
      hemi: [0x7c96a8, 0x18222a, 0.9],
    },
    studio_stage: {
      sky: [0x0c0c10, 0x141318, 0x1f1c1a],
      fog: 0x111014,
      fogDensity: 0.012,
      key: 0xffe6c4,
      keyInt: 2.4,
      hemi: [0x787686, 0x1c1816, 0.85],
    },
    war_map: {
      sky: [0x061018, 0x0d202c, 0x183844],
      fog: 0x0a1720,
      fogDensity: 0.012,
      key: 0x9ef0e4,
      keyInt: 2.0,
      hemi: [0x6cc2ba, 0x0f1e26, 0.95],
    },
  };

  const pal = palettes[env];
  scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);
  group.add(makeSky(pal.sky[0], pal.sky[1], pal.sky[2]));

  const hemi = new THREE.HemisphereLight(pal.hemi[0], pal.hemi[1], pal.hemi[2]);
  const key = new THREE.DirectionalLight(pal.key, pal.keyInt);
  key.position.set(10, 14, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -18;
  key.shadow.camera.right = 18;
  key.shadow.camera.top = 18;
  key.shadow.camera.bottom = -18;
  key.shadow.bias = -0.0008;
  const rim = new THREE.DirectionalLight(0x88a8e0, 0.95);
  rim.position.set(-10, 8, -9);
  const fill = new THREE.DirectionalLight(0xffb470, 0.45);
  fill.position.set(0, 4, 12);
  group.add(hemi, key, rim, fill);

  // Ground Plane (raycast target for direct touch movement!)
  const groundTex =
    env === "desert_front"
      ? tex.sand
      : env === "city_plaza" || env === "harbor_docks"
        ? tex.asphalt
        : env === "studio_stage"
          ? tex.stageFloor
          : env === "war_map"
            ? tex.topoMap
            : tex.sand;
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: env === "city_plaza" ? 0.34 : 0.92,
    metalness: env === "city_plaza" ? 0.25 : 0.04,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.isGround = true;
  group.add(ground);

  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: 0.92 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e222a, metalness: 0.65, roughness: 0.4 });
  const warmWin = new THREE.MeshStandardMaterial({
    color: 0x18100a,
    emissive: 0xffb85c,
    emissiveIntensity: 2.0,
  });

  if (env === "aleppo_street") {
    const buildings: [number, number, number, number, number][] = [
      [4.5, 7.2, 4.0, -9.5, -5.5],
      [4.2, 5.6, 3.8, -5.0, -7.8],
      [4.8, 6.4, 4.0, 6.2, -6.5],
      [3.8, 5.0, 3.6, 10.5, -2.0],
      [4.2, 6.0, 3.8, -10.2, 1.5],
      [4.0, 4.8, 3.6, 9.8, 4.2],
    ];
    buildings.forEach(([w, h, d, x, z]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      for (let r = 0; r < 2; r++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.9), warmWin);
        win.position.set(x, 2.2 + r * 2.1, z + d / 2 + 0.04);
        group.add(win);
      }
    });
    // Grand illuminated archway in center background
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 1.1), stoneMat);
    pillarL.position.set(-2.2, 2.4, -10.5);
    const pillarR = pillarL.clone();
    pillarR.position.x = 2.2;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.2, 1.2), stoneMat);
    archTop.position.set(0, 5.2, -10.5);
    const lantern = new THREE.PointLight(0xffb45c, 28, 12, 2);
    lantern.position.set(0, 3.8, -9.8);
    group.add(pillarL, pillarR, archTop, lantern);
  } else if (env === "desert_front") {
    const rockMat = new THREE.MeshStandardMaterial({ map: tex.sand, color: 0x8e6b48, roughness: 1, flatShading: true });
    [
      [-12, -12, 5.2],
      [-3, -15, 6.8],
      [9, -13, 5.8],
      [14, -5, 3.8],
      [-13, -3, 3.4],
    ].forEach(([x, z, h]) => {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.45, h * 0.72, h, 7), rockMat);
      mesa.position.set(x, h / 2, z);
      mesa.castShadow = true;
      group.add(mesa);
    });
    // Tactical sandbag wall
    for (let i = -2; i <= 2; i++) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.6), rockMat);
      bag.position.set(-2.5 + i * 1.05, 0.28, 3.2);
      bag.castShadow = true;
      group.add(bag);
    }
  } else if (env === "city_plaza") {
    isRain = true;
    const facadeMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.7, metalness: 0.2 });
    const cyanWin = new THREE.MeshStandardMaterial({
      color: 0x122634,
      emissive: 0x4ca6d8,
      emissiveIntensity: 1.5,
    });
    [
      [-10, -8, 5, 9, 4],
      [-3, -11, 6, 11, 4],
      [5, -10, 6, 8, 4],
      [11, -4, 4, 10, 5],
    ].forEach(([x, z, w, h, d]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
      b.position.set(x, h / 2, z);
      b.castShadow = true;
      group.add(b);
      for (let i = 0; i < 3; i++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.72, 0.55), i % 2 === 0 ? warmWin : cyanWin);
        win.position.set(x, 2.2 + i * 2.2, z + d / 2 + 0.04);
        group.add(win);
      }
    });
    // Glowing street lamps
    for (const sx of [-6, 6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), darkSteel);
      pole.position.set(sx, 2.6, -5.2);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), warmWin);
      bulb.position.set(sx, 5.2, -5.2);
      const lamp = new THREE.PointLight(0xffc980, 26, 14, 1.8);
      lamp.position.set(sx, 5.0, -5.2);
      group.add(pole, bulb, lamp);
    }
  } else if (env === "harbor_docks") {
    const colors = [0x8c2e24, 0x264c6b, 0x3b6346, 0xb06c28];
    [
      [-9, -6, 0],
      [-9, -2.5, 1],
      [8.5, -7, 2],
      [8.5, -3.5, 3],
      [-2, -10, 1],
    ].forEach(([x, z, ci]) => {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 2.6, 6.2),
        new THREE.MeshStandardMaterial({ color: colors[ci], roughness: 0.72, metalness: 0.25 }),
      );
      c.position.set(x, 1.3, z);
      c.castShadow = true;
      c.receiveShadow = true;
      group.add(c);
    });
    const beacon = new THREE.PointLight(0xffb45c, 28, 16, 1.8);
    beacon.position.set(0, 6.5, -8);
    group.add(beacon);
  } else if (env === "studio_stage") {
    // Overhead cinema truss + spotlights + floor dolly tracks
    const truss = new THREE.Mesh(new THREE.BoxGeometry(16, 0.28, 0.28), darkSteel);
    truss.position.set(0, 6.8, -2);
    group.add(truss);
    for (const sx of [-4.5, 0, 4.5]) {
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.55, 12), darkSteel);
      housing.position.set(sx, 6.3, -2);
      housing.rotation.x = 0.35;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), warmWin);
      lens.position.set(sx, 6.08, -1.85);
      lens.rotation.x = 0.35 + Math.PI / 2;
      const spot = new THREE.SpotLight(0xffe1b8, 55, 18, Math.PI / 4, 0.55, 1.6);
      spot.position.set(sx, 6.2, -2);
      spot.target.position.set(sx * 0.5, 0, 0.5);
      group.add(housing, lens, spot, spot.target);
    }
    // Backdrop cyclorama wall
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(24, 9, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x16171d, roughness: 0.95 }),
    );
    back.position.set(0, 4.5, -7.5);
    back.receiveShadow = true;
    group.add(back);
  } else {
    // Tactical War Map: glowing topographic rings & elevation beacons
    const holoMat = new THREE.MeshBasicMaterial({ color: 0x45d4c0, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    for (const r of [4, 8, 12]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.04, r + 0.04, 64), holoMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.025;
      group.add(ring);
    }
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1b3440, emissive: 0x185866, emissiveIntensity: 0.5, roughness: 0.6 });
    [
      [-7, -6, 1.6],
      [6, -7, 2.2],
      [8, 4, 1.4],
      [-8, 5, 1.8],
    ].forEach(([x, z, h]) => {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(2.4, h, 6), pillarMat);
      ridge.position.set(x, h / 2, z);
      group.add(ridge);
    });
  }

  // Atmospheric particles (live rain or floating dust motes)
  const count = isRain ? 420 : 220;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 28;
    positions[i * 3 + 1] = Math.random() * 9;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: isRain ? 0x9ec8e8 : 0xffd79e,
    size: isRain ? 0.065 : 0.05,
    transparent: true,
    opacity: isRain ? 0.6 : 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  scene.add(group);

  return {
    group,
    ground,
    update: (dt, timeSec) => {
      if (!particles) return;
      const attr = particles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i);
        if (isRain) {
          y -= dt * 13;
          if (y < 0.05) y = 9;
        } else {
          y += dt * 0.16;
          if (y > 8) y = 0.2;
          attr.setX(i, attr.getX(i) + Math.sin(timeSec * 0.4 + i) * dt * 0.08);
        }
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(group);
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material.dispose();
        }
      });
    },
  };
}
