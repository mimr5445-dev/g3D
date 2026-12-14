"use client";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { makeToonMaterial, toonify } from "./toon";
import { dressTraveller } from "./dress";
import { CLIP, MEASURED_WALK_SPEED, STAGE_WALK_SPEED, STAGES, type SceneStats } from "./constants";
import type { StageId } from "./constants";

export { CLIP, MEASURED_WALK_SPEED, STAGE_WALK_SPEED, STAGES };
export type { StageId };

/**
 * The stage, the character and the locomotion, in one place.
 *
 * /game mounts this class; the headless smoke test drives the same public methods the player
 * uses, so what the test sees is what a phone sees.
 *
 * Facts this file depends on, measured by scripts/character-audit.mjs and baked by
 * scripts/prepare-character.mjs into public/models/traveller.manifest.json:
 *   - march-in-place : 2.700 s loop, feet never leave the floor plane by more than 12 cm
 *   - march-travel   : 3.700 s, carries the figure 16.73 m forward at 4.55 m/s
 *   - idle           : 7.967 s loop
 * The walk is driven by root motion measured from the clip, never by guessing a speed.
 */

export const CHARACTER_URL = "/models/traveller.glb";

type Palette = {
  sky: [number, number, number];
  cloud: number;
  ground: number;
  groundEdge: number;
  water: number;
  fog: number;
  sun: THREE.Vector3;
  lantern: number;
};

const PALETTES: Record<StageId, Palette> = {
  harbour: {
    sky: [0x0d1730, 0x2b4a7a, 0xe8a45f],
    cloud: 0xffd9a8,
    ground: 0x6a5a48,
    groundEdge: 0x3a3040,
    water: 0x40607e,
    fog: 0x5d6a86,
    sun: new THREE.Vector3(-0.66, 0.11, -0.74),
    lantern: 0xffb066,
  },
  desert: {
    sky: [0x241a3d, 0x7c4a52, 0xf0b877],
    cloud: 0xffc9a0,
    ground: 0xa87b4c,
    groundEdge: 0x5c3a34,
    water: 0x2f4a5c,
    fog: 0x9c7a72,
    sun: new THREE.Vector3(-0.85, 0.26, -0.44),
    lantern: 0xffa04a,
  },
  market: {
    sky: [0x151229, 0x4a3358, 0xd9895e],
    cloud: 0xf0b898,
    ground: 0x74604c,
    groundEdge: 0x37293a,
    water: 0x3c4a63,
    fog: 0x6b5566,
    sun: new THREE.Vector3(0.72, 0.26, -0.62),
    lantern: 0xffc07a,
  },
};

export class RakanScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);

  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  /** exposed for the smoke test and the on-page error surface */
  lastRenderError: string | null = null;
  private stageGroup = new THREE.Group();
  private character?: THREE.Group;
  private mixer?: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current?: THREE.AnimationAction;
  private footprints: THREE.Mesh[] = [];
  private footprintsGroup = new THREE.Group();
  private feet: { left?: THREE.Object3D; right?: THREE.Object3D } = {};
  private lastPlant = { left: -1, right: -1 };
  private contactShadows: THREE.Mesh[] = [];
  private lanterns: { group: THREE.Object3D; light: THREE.PointLight; base: THREE.Vector3 }[] = [];
  private clouds: { mesh: THREE.Mesh; speed: number; base: THREE.Vector2 }[] = [];
  private water?: THREE.Mesh;
  private raf: number | null = null;
  private disposed = false;
  private elapsed = 0;
  private last = 0;
  private frameTimes: number[] = [];
  private path: THREE.CatmullRomCurve3;
  private pathT = 0;
  private walking = false;
  /**
   * prefers-reduced-motion: the stage keeps its composition and the character still walks, but
   * the ambient drift (clouds, lamp sway, water heave, camera orbit) is frozen. Motion that
   * carries information stays; motion that is decoration does not.
   */
  readonly still: boolean;
  private characterYaw = 0;
  private cameraKick = 0;

  status: SceneStats["status"] = "loading";
  error: string | null = null;
  clipTime = 0;

  constructor(private options: { canvas: HTMLCanvasElement; stage?: StageId; quality?: number; still?: boolean }) {
    this.canvas = options.canvas;
    const quality = options.quality ?? 1;
    this.still = options.still ?? false;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: quality >= 1, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(quality * 2, window.devicePixelRatio || 1));
    this.renderer.setSize(this.canvas.clientWidth || 1, this.canvas.clientHeight || 1, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.stageGroup.add(this.footprintsGroup);
    this.scene.add(this.stageGroup);

    this.path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.5, 0, 2.6),
      new THREE.Vector3(-3.4, 0, 0.9),
      new THREE.Vector3(0.6, 0, -0.4),
      new THREE.Vector3(4.6, 0, -2.2),
      new THREE.Vector3(8.4, 0, -5.0),
    ]);

    this.buildStage();
    this.buildLighting();

    this.camera.position.set(2.6, 1.75, 4.4);
    this.camera.lookAt(0, 1.05, 0);
    window.addEventListener("resize", this.resize);
    this.resize();
    this.last = performance.now();
    this.loop();
    void this.loadCharacter();
  }

  // ============================================================== stage build
  private palette() {
    return PALETTES[this.options.stage ?? "harbour"];
  }

  private buildLighting() {
    const palette = this.palette();
    const sun = new THREE.DirectionalLight(0xffe9cc, 2.0);
    sun.position.copy(palette.sun).multiplyScalar(24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(palette.sky[1], palette.ground, 0.55));
    const bounce = new THREE.DirectionalLight(0x9fc4ff, 0.35);
    bounce.position.set(-palette.sun.x, 0.4, -palette.sun.z).multiplyScalar(12);
    this.scene.add(bounce);
  }

  private buildStage() {
    const palette = this.palette();
    const stage = this.options.stage ?? "harbour";
    this.scene.fog = new THREE.FogExp2(palette.fog, 0.019);

    // --- sky dome: painted bands plus a low sun disc
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(260, 72, 44),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(palette.sky[0]) },
          mid: { value: new THREE.Color(palette.sky[1]) },
          low: { value: new THREE.Color(palette.sky[2]) },
          sunDir: { value: palette.sun.clone().normalize() },
        },
        vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top, mid, low, sunDir;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 colour = mix(mid, top, smoothstep(0.02, 0.72, h));
            colour = mix(low, colour, smoothstep(-0.05, 0.22, h));
            float toward = max(dot(d, normalize(sunDir)), 0.0);
            // hard-edged sun disc, then two soft halos: the flat anime sky
            float disc = smoothstep(0.9982, 0.9996, toward);
            float halo = pow(toward, 6.0) * 0.3 + pow(toward, 28.0) * 0.4;
            // stepped gradient so the sky is not a smooth render
            float steps = 26.0;
            vec3 quant = floor(colour * steps + 0.5) / steps;
            colour = mix(colour, quant, 0.16);
            colour += vec3(1.0, 0.9, 0.72) * halo;
            colour = mix(colour, vec3(1.0, 0.985, 0.93), disc);
            gl_FragColor = vec4(colour, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sky.frustumCulled = false;
    this.scene.add(sky);

    // --- ground: a painted disc with a darker rim, no texture needed
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(17, 60),
      makeToonMaterial(
        { base: palette.ground, shadow: new THREE.Color(palette.groundEdge).multiplyScalar(0.72), rim: new THREE.Color(0xffe0b0) },
        { lightDirection: palette.sun.clone().multiplyScalar(-1).normalize(), fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog), shadeless: true, shadowThreshold: 0.55 },
      ),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // --- worn route markers: stones and dry tufts, so the path reads without a painted stripe
    const stoneMat = makeToonMaterial({ base: 0x7a6e60, shadow: new THREE.Color(0x33304a), rim: new THREE.Color(0xffd9a8) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) });
    const tuftMat = makeToonMaterial({ base: 0x7c6a3e, shadow: new THREE.Color(0x33304a), rim: new THREE.Color(0xffe0a8) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) });
    for (let i = 0; i < 48; i += 1) {
      const t = (i / 48 + 0.01) % 1;
      const point = this.path.getPoint(t);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = 0.95 + ((i * 13) % 7) / 9;
      const isStone = i % 3 === 0;
      const prop = new THREE.Mesh(
        isStone ? new THREE.DodecahedronGeometry(0.075 + ((i * 7) % 5) * 0.017, 0) : new THREE.ConeGeometry(0.06, 0.24 + ((i * 5) % 4) * 0.05, 4),
        isStone ? stoneMat : tuftMat,
      );
      prop.position.set(point.x + side * offset * 0.55, isStone ? 0.05 : 0.12, point.z + side * offset);
      prop.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      prop.castShadow = true;
      this.scene.add(prop);
    }

    // --- sea (harbour/market) or dune ridges (desert), pushed far enough back to read as depth
    if (stage !== "desert") {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 220),
        new THREE.MeshStandardMaterial({ color: palette.water, roughness: 0.22, metalness: 0.4 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, -1.15, -26);
      this.water = water;
      this.scene.add(water);

      const glitter = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 34),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.sky[2]), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      glitter.rotation.x = -Math.PI / 2;
      glitter.position.set(palette.sun.x * 40, -1.1, -30);
      this.scene.add(glitter);

      // a low cliff line between the stage and the sea
      const cliffMat = makeToonMaterial(
        { base: new THREE.Color(palette.groundEdge), shadow: new THREE.Color(0x2a3145), rim: new THREE.Color(0xffd9a8) },
        { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) },
      );
      for (let i = 0; i < 9; i += 1) {
        const cliff = new THREE.Mesh(new THREE.CylinderGeometry(2.4 + (i % 3), 3 + (i % 4), 3.4 + (i % 3) * 0.9, 6), cliffMat);
        const angle = -0.15 + i * 0.28;
        cliff.position.set(Math.cos(angle) * 21 - 3, 0.2, -Math.abs(Math.sin(angle)) * 13 - 12.5);
        cliff.rotation.y = i;
        this.scene.add(cliff);
      }
    } else {
      for (let i = 0; i < 7; i += 1) {
        const ridge = new THREE.Mesh(
          new THREE.ConeGeometry(13 + i * 3, 5 + (i % 3) * 2.4, 5),
          makeToonMaterial(
            { base: new THREE.Color(palette.ground).offsetHSL(0, 0.04, -0.06 - i * 0.012), shadow: new THREE.Color(0x6a4a48), rim: new THREE.Color(0xffd9a8) },
            { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) },
          ),
        );
        ridge.position.set(-40 + i * 13, 0, -30 - (i % 3) * 6);
        ridge.rotation.y = i * 0.7;
        this.scene.add(ridge);
      }
      for (let i = 0; i < 12; i += 1) {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.4 + (i % 4) * 0.28, 0),
          makeToonMaterial({ base: 0x8a6b4c, shadow: new THREE.Color(0x4a3236), rim: new THREE.Color(0xffdcae) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) }),
        );
        rock.position.set(-11 + i * 2.1, 0.22, 6.4 + (i % 4) * 1.6 - (i % 3 === 0 ? 3.2 : 0));
        rock.rotation.set(i, i * 2.1, i * 0.4);
        rock.castShadow = true;
        this.scene.add(rock);
      }
    }

    // --- market stalls, or the harbour's crates and a mast
    if (stage === "market") {
      const wood = makeToonMaterial({ base: 0x6a4531, shadow: new THREE.Color(0x33243a), rim: new THREE.Color(0xffc890) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) });
      const clothColours = [0xb8543a, 0x2f6a72, 0xa88a3c];
      const goodsColours = [0xc8a24a, 0x7a9a4a, 0xa44a3a];
      for (let i = 0; i < 5; i += 1) {
        const stall = new THREE.Group();
        const postA = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), wood);
        postA.position.set(-1.1, 1.15, 0);
        const postB = postA.clone();
        postB.position.x = 1.1;
        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.85), wood);
        counter.position.set(0, 0.95, 0.18);
        counter.castShadow = true;
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(2.5, 0.07, 1.7),
          makeToonMaterial({ base: clothColours[i % 3], shadow: new THREE.Color(0x2a1c2c), rim: new THREE.Color(0xffd0a8) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) }),
        );
        awning.position.set(0, 2.25, 0.3);
        awning.rotation.x = 0.13;
        awning.castShadow = true;
        stall.add(postA, postB, counter, awning);
        for (let g = 0; g < 3; g += 1) {
          const basket = new THREE.Mesh(
            new THREE.SphereGeometry(0.17, 10, 8),
            makeToonMaterial({ base: goodsColours[(i + g) % 3], shadow: new THREE.Color(0x3a2436), rim: new THREE.Color(0xffe0b0) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) }),
          );
          basket.scale.set(1, 0.6, 1);
          basket.position.set(-0.65 + g * 0.65, 1.1, 0.2);
          basket.castShadow = true;
          stall.add(basket);
        }
        const angle = (i / 5) * Math.PI * 2 + 0.55;
        stall.position.set(Math.cos(angle) * 9.2, 0, Math.sin(angle) * 7.6 - 1.4);
        stall.rotation.y = -angle + Math.PI / 2;
        this.scene.add(stall);
      }
    } else if (stage === "desert") {
      const stoneMat = makeToonMaterial({ base: 0x8a6a48, shadow: new THREE.Color(0x4a3240), rim: new THREE.Color(0xffd9a8) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) });
      const heights = [1.5, 2.4, 1.1, 1.9, 1.3];
      for (let i = 0; i < 5; i += 1) {
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.55, heights[i], 0.4), stoneMat);
        stone.position.set(-3.4 + i * 1.7, heights[i] / 2, 4.6 + (i % 2) * 1.1);
        stone.rotation.set(0.04 * i, 0.4 * i, 0.03 * i);
        stone.castShadow = true;
        stone.receiveShadow = true;
        this.scene.add(stone);
      }
    } else {
      const wood = makeToonMaterial({ base: 0x6a4a32, shadow: new THREE.Color(0x332740), rim: new THREE.Color(0xffc890) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) });
      for (let i = 0; i < 5; i += 1) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), wood);
        crate.position.set(-5.6 + (i % 3) * 0.95, 0.33 + Math.floor(i / 3) * 0.66, 5.4 + (i % 2) * 0.8);
        crate.rotation.y = i * 0.5;
        crate.castShadow = true;
        crate.receiveShadow = true;
        this.scene.add(crate);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 9, 10), wood);
      mast.position.set(7.6, 4.5, -6.6);
      mast.castShadow = true;
      this.scene.add(mast);
      const sail = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 3.4),
        makeToonMaterial({ base: 0xe8dcc6, shadow: new THREE.Color(0x8b93ad), rim: new THREE.Color(0xfff0d0) }, { shadeless: true, fogDensity: 0.0145, fogColor: new THREE.Color(palette.fog) }),
      );
      sail.position.set(7.6, 6.4, -6.3);
      sail.rotation.y = -0.5;
      sail.material.side = THREE.DoubleSide;
      this.scene.add(sail);
    }

    // --- clouds: painted billboards on a soft alpha, the way a matte painting would do it.
    // Volumetric puffs sat right over the camera and read as flying boulders; a textured card
    // placed in a band above the horizon keeps its shape at any camera angle.
    const cloudTexture = makeCloudTexture();
    for (let i = 0; i < 11; i += 1) {
      const width = 30 + (i % 4) * 9;
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(width, width * 0.34),
        new THREE.MeshBasicMaterial({
          map: cloudTexture,
          transparent: true,
          depthWrite: false,
          fog: false,
          opacity: 0.72 + (i % 3) * 0.1,
          color: new THREE.Color(palette.cloud).offsetHSL(0, -0.16 + (i % 3) * 0.05, 0.04 * (i % 2)),
        }),
      );
      const angle = -2.2 + i * 0.42;
      const radius = 58 + (i % 4) * 12;
      card.position.set(Math.cos(angle) * radius, 9.5 + (i % 5) * 3.2, Math.sin(angle) * radius - 18);
      card.lookAt(0, card.position.y * 0.9, 0);
      this.clouds.push({ mesh: card, speed: 0.5 + (i % 3) * 0.2, base: new THREE.Vector2(card.position.x, card.position.z) });
      this.scene.add(card);
    }

    // --- lamp posts along the route: self-contained, warm, and they give the stage a lit path
    const paperMat = makeToonMaterial({ base: palette.lantern, shadow: new THREE.Color(0x8a3f2a), rim: new THREE.Color(0xfff0c0) }, { shadeless: true, fogDensity: 0 });
    const woodMat = makeToonMaterial({ base: 0x3a2a24, shadow: new THREE.Color(0x201a22), rim: new THREE.Color(0xffd9a8) }, { shadeless: true, fogDensity: 0 });
    for (let i = 0; i < 5; i += 1) {
      const group = new THREE.Group();
      const point = this.path.getPoint(0.1 + i * 0.21);
      const ahead = this.path.getPoint(Math.min(1, 0.12 + i * 0.21));
      const tangent = ahead.clone().sub(point).setY(0).normalize();
      const side = new THREE.Vector3(tangent.z, 0, -tangent.x);
      // the follow camera rides the opposite side of the path, so the lamps never block the lens
      const base = point.clone().add(side.multiplyScalar(3.4));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.0, 6), woodMat);
      pole.position.y = 1.0;
      pole.castShadow = true;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), woodMat);
      arm.position.set(-0.24, 1.95, 0);
      arm.rotation.z = Math.PI / 2;
      const paper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), paperMat.clone());
      paper.scale.set(1, 0.86, 1);
      paper.position.set(-0.48, 1.74, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), woodMat);
      cap.position.set(-0.48, 1.84, 0);
      const light = new THREE.PointLight(palette.lantern, 1.1, 5, 2);
      light.position.set(-0.48, 1.72, 0);
      group.add(pole, arm, paper, cap, light);
      group.position.copy(base);
      this.scene.add(group);
      this.lanterns.push({ group, light, base });
    }
  }

  // ============================================================== character
  async loadCharacter() {
    try {
      const gltf = await new GLTFLoader().loadAsync(CHARACTER_URL);
      const root = gltf.scene;
      this.character = root;
      root.rotation.y = Math.PI; // the export faces +Z; the path runs away from camera
      this.characterYaw = Math.PI;
      const fog = { density: 0.0145, color: new THREE.Color(this.palette().fog) };
      toonify(root, {
        palette: { base: 0xffffff, shadow: 0x4e4a72, rim: 0x9fd8ff },
        vertexColors: true,
        ink: 0x070810,
        thickness: 0.014,
        fog,
      });
      this.scene.add(root);

      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) {
        const action = this.mixer.clipAction(clip);
        action.clampWhenFinished = true;
        this.actions.set(clip.name, action);
      }
      this.feet.left = root.getObjectByName("leftFootToe") ?? undefined;
      this.feet.right = root.getObjectByName("rightFootToe") ?? undefined;

      for (let i = 0; i < 2; i += 1) {
        const shadow = new THREE.Mesh(
          new THREE.CircleGeometry(0.34, 22),
          new THREE.MeshBasicMaterial({ color: 0x14121c, transparent: true, opacity: 0.38, depthWrite: false }),
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.014;
        this.contactShadows.push(shadow);
        this.scene.add(shadow);
      }

      this.play("idle");
      this.mixer.update(0);
      root.updateMatrixWorld(true);
      dressTraveller(root, { fog });
      this.status = "ready";
    } catch (error) {
      this.status = "failed";
      this.error = error instanceof Error ? error.message : String(error);
    }
  }

  play(name: keyof typeof CLIP) {
    if (!this.mixer) return;
    const spec = CLIP[name];
    const action = this.actions.get(spec.name);
    if (!action || action === this.current) return;
    const previous = this.current;
    action.reset();
    action.setLoop(spec.loop ? THREE.LoopRepeat : THREE.LoopOnce, spec.loop ? Infinity : 1);
    action.setEffectiveWeight(1);
    action.fadeIn(0.35).play();
    if (previous) previous.fadeOut(0.35);
    this.current = action;
  }

  /** 0 → the character stands still; 1 → full stage walk. */
  walk(on: boolean) {
    this.walking = on;
    if (on) this.play("walk");
    else this.play("idle");
  }

  /** Root motion: the clip is time-scaled so its authored 4.55 m/s becomes the stage's 1.55 m/s. */
  private updateLocomotion(dt: number) {
    if (!this.character || !this.mixer) return;
    const clip = CLIP.walk;
    const action = this.actions.get(clip.name);
    const timeScale = STAGE_WALK_SPEED / MEASURED_WALK_SPEED;
    if (action) action.setEffectiveTimeScale(this.walking ? timeScale : 1);
    this.clipTime = this.current?.time ?? 0;

    if (this.walking) {
      const length = this.path.getLength();
      this.pathT = (this.pathT + (STAGE_WALK_SPEED * dt) / length) % 1;
      const point = this.path.getPoint(this.pathT);
      const ahead = this.path.getPoint((this.pathT + 0.02) % 1);
      this.character.position.set(point.x, 0, point.z);
      const targetYaw = Math.atan2(ahead.x - point.x, ahead.z - point.z) + Math.PI;
      this.characterYaw += THREE.MathUtils.clamp(((targetYaw - this.characterYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.15, 0.15);
      this.character.rotation.y = this.characterYaw;
    }

    // footprints: a stamp every time a foot comes back down, drawn from the real bone position
    for (const side of ["left", "right"] as const) {
      const foot = this.feet[side];
      if (!foot) continue;
      const position = new THREE.Vector3();
      foot.getWorldPosition(position);
      if (!this.walking) continue;
      if (position.y < 0.062 && this.elapsed - this.lastPlant[side] > 0.45) {
        this.lastPlant[side] = this.elapsed;
        this.stampFootprint(side, position);
      }
    }
    for (const [index, shadow] of this.contactShadows.entries()) {
      const foot = index === 0 ? this.feet.left : this.feet.right;
      const position = new THREE.Vector3();
      if (foot) {
        foot.getWorldPosition(position);
        shadow.position.set(position.x, 0.014, position.z);
        (shadow.material as THREE.MeshBasicMaterial).opacity = this.walking ? 0.3 : 0.18;
      }
    }
  }

  private stampFootprint(side: "left" | "right", position: THREE.Vector3) {
    if (this.footprints.length > 26) {
      const oldest = this.footprints.shift();
      if (oldest) {
        this.footprintsGroup.remove(oldest);
        oldest.geometry.dispose();
        (oldest.material as THREE.Material).dispose();
      }
    }
    const mark = new THREE.Mesh(
      new THREE.CircleGeometry(0.085, 12),
      new THREE.MeshBasicMaterial({
        color: side === "left" ? 0x2a3d5c : 0x42263a,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(position.x, 0.02, position.z);
    this.footprintsGroup.add(mark);
    this.footprints.push(mark);
  }

  // ============================================================== camera
  /** "none" freezes the rig so a shot can place the camera by hand (stills, tests). */
  cameraMode: "follow" | "cinematic" | "close" | "none" = "follow";

  setCameraMode(mode: "follow" | "cinematic" | "close" | "none") {
    this.cameraMode = mode;
  }

  private updateCamera(dt: number) {
    const target = new THREE.Vector3();
    if (this.character) {
      target.set(this.character.position.x, 1.02, this.character.position.z);
    }
    if (this.cameraMode === "none") {
      // held shot: the caller owns the camera, including where it points
      return;
    }
    if (this.cameraMode === "cinematic") {
      const angle = (this.still ? 0 : this.elapsed * 0.18) + 0.6;
      this.camera.position.lerp(new THREE.Vector3(target.x + Math.cos(angle) * 4.4, 1.6 + Math.sin(this.elapsed * 0.5) * 0.3, target.z + Math.sin(angle) * 4.4), Math.min(1, dt * 2.5));
    } else if (this.cameraMode === "close") {
      this.camera.position.lerp(new THREE.Vector3(target.x + 1.35, 1.55, target.z + 2.1), Math.min(1, dt * 2.5));
      target.y = 1.25;
    } else {
      // over-the-shoulder follow: behind and slightly above, drifting with the walk.
      // A portrait phone has a 40° *vertical* field but a narrow horizontal one, so the same
      // rig would put the boots under the dock. Pull back and aim lower as the frame narrows.
      const portrait = Math.min(1, Math.max(0, (1.15 - this.camera.aspect) / 0.55));
      const forward = new THREE.Vector3(Math.sin(this.characterYaw), 0, Math.cos(this.characterYaw));
      const right = new THREE.Vector3(forward.z, 0, -forward.x);
      const distance = 6.2 + portrait * 1.5;
      const desired = target
        .clone()
        .add(forward.clone().multiplyScalar(-distance))
        .add(right.multiplyScalar(-1.25 + portrait * 0.5))
        .add(new THREE.Vector3(0, 0.5 + portrait * 0.15, 0));
      this.camera.position.lerp(desired, Math.min(1, dt * 2));
      target.y += 0.78 - portrait * 0.42;
    }
    this.cameraKick = Math.max(0, this.cameraKick - dt * 2);
    this.camera.lookAt(target);
    this.camera.rotation.z += this.cameraKick * 0.02;
  }

  // ============================================================== loop
  private lastWidth = 0;
  private lastHeight = 0;
  private resize = () => {
    const width = this.canvas.clientWidth || window.innerWidth || 1;
    const height = this.canvas.clientHeight || window.innerHeight || 1;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  private update(dt: number) {
    this.elapsed += this.still ? 0 : dt;
    this.mixer?.update(dt);
    this.updateLocomotion(dt);
    this.updateCamera(dt);
    for (const [index, lantern] of this.lanterns.entries()) {
      lantern.group.position.y = lantern.base.y + Math.sin(this.elapsed * 1.5 + index) * 0.05;
      lantern.group.rotation.z = Math.sin(this.elapsed * 0.9 + index) * 0.07;
      lantern.light.intensity = 0.75 + Math.sin(this.elapsed * 2.4 + index * 1.7) * 0.18;
    }
    for (const cloud of this.clouds) {
      if (this.still) break;
      cloud.mesh.position.x += dt * cloud.speed;
      if (cloud.mesh.position.x > 170) cloud.mesh.position.x = -170;
    }
    if (this.water && !this.still) {
      (this.water.material as THREE.MeshStandardMaterial).roughness = 0.2 + Math.sin(this.elapsed * 0.9) * 0.05;
      this.water.position.y = -0.55 + Math.sin(this.elapsed * 0.7) * 0.015;
    }
    if (this.character) {
      // keep the shadow-ish contact under the figure while idle
      if (!this.walking) {
        for (const shadow of this.contactShadows) {
          shadow.position.x = this.character.position.x;
          shadow.position.z = this.character.position.z;
        }
      }
    }
  }

  private loop = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.canvas.clientWidth !== this.lastWidth || this.canvas.clientHeight !== this.lastHeight) {
      this.lastWidth = this.canvas.clientWidth;
      this.lastHeight = this.canvas.clientHeight;
      this.resize();
    }
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 90) this.frameTimes.shift();
    try {
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      this.lastRenderError = null;
    } catch (error) {
      this.lastRenderError = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error);
      this.status = "failed";
      this.error = this.lastRenderError;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  stats(): SceneStats {
    const average = this.frameTimes.reduce((a, b) => a + b, 0) / Math.max(1, this.frameTimes.length);
    let triangles = 0;
    let drawn = 0;
    let faces = 0;
    this.character?.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.ink) return;
      const index = mesh.geometry.getIndex();
      const count = (index ? index.count : mesh.geometry.getAttribute("position").count) / 3;
      if (mesh.userData.dress) faces += count;
      else drawn += count;
    });
    const characters = this.character ? 1 : 0;
    const total = Math.round(drawn + faces);
    return {
      status: this.status,
      error: this.error,
      characters,
      triangles: total,
      sourceTriangles: Math.round(drawn),
      faceTriangles: Math.round(faces),
      clips: [...this.actions.keys()],
      fps: average > 0 ? Math.round(1 / average) : 0,
      walking: this.walking,
      speed: this.walking ? STAGE_WALK_SPEED : 0,
      clipTime: +this.clipTime.toFixed(2),
      footPlantCount: this.footprints.length,
      stage: this.options.stage ?? "harbour",
    };
  }

  /** Test hook: advance the simulation deterministically without waiting on rAF. */
  step(dt: number, times = 1) {
    for (let i = 0; i < times; i += 1) this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[];
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
    this.renderer.dispose();
  }
}

/** Puffy horizontal cloud silhouette on a transparent canvas, cached per session. */
let cloudTextureCache: THREE.Texture | null = null;
function makeCloudTexture() {
  if (cloudTextureCache) return cloudTextureCache;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  const blobs = [
    [120, 120, 58],
    [190, 96, 72],
    [268, 108, 58],
    [330, 118, 46],
    [80, 132, 40],
    [380, 132, 34],
  ];
  for (const [x, y, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // soften the underside: the cloud thins out instead of ending on a straight bar
  const gradient = ctx.createLinearGradient(0, 108, 0, 168);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  cloudTextureCache = texture;
  return texture;
}
