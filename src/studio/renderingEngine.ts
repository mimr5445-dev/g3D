import * as THREE from "three";
import {
  applyDestructiblePhysics,
  applyRiggedCharacterAnimation,
  applyVehicleSubAnimations,
  evaluateEntityAtTime,
} from "./animationSystem";
import { evaluateShotCamera } from "./cameraSystem";
import { CompositorEngine } from "./compositorEngine";
import { LIGHTING_PRESETS } from "./lightingSystem";
import {
  buildArticulatedVehicle,
  buildEnvironmentScene,
  buildPropEntity,
  buildRiggedCharacter,
  DestructibleChunk,
  RiggedCharacterJoints,
  VehicleParts,
} from "./proceduralModels";
import {
  getActiveTextClipsAtTime,
  resolveActiveShotAtTime,
} from "./timelineEngine";
import {
  PreviewQuality,
  SceneEntity,
  StudioProject,
  StudioShot,
  Vec3,
} from "./types";
import { buildVfxEntity, updateVfxInstance, VfxInstanceHandle } from "./vfxEngine";

interface RuntimeEntityRecord {
  entityId: string;
  signature: string;
  kind: SceneEntity["kind"];
  root: THREE.Group;
  joints?: RiggedCharacterJoints;
  vehicleParts?: VehicleParts;
  destructibleChunks?: DestructibleChunk[];
  animatedPart?: THREE.Object3D;
  vfxHandle?: VfxInstanceHandle;
  contactShadow?: THREE.Mesh;
}

export type ViewportViewMode = "shot" | "free";
export type ShadingMode = "lit" | "wireframe" | "unlit";

export class RakanSceneEngine {
  private webglCanvas: HTMLCanvasElement;
  private outputCanvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private compositor: CompositorEngine;

  private envGroup: THREE.Group | null = null;
  private envSignature = "";
  private waterMesh?: THREE.Mesh;

  private charactersGroup: THREE.Group;
  private propsVehiclesGroup: THREE.Group;
  private vfxGroup: THREE.Group;
  private lightsGroup: THREE.Group;
  private helpersGroup: THREE.Group;
  private gizmoGroup: THREE.Group;

  private entityMap = new Map<string, RuntimeEntityRecord>();
  private livePositions = new Map<string, Vec3>();
  private lightSignature = "";

  // Free orbit camera state
  private orbitTheta = 0.65;
  private orbitPhi = 1.15;
  private orbitRadius = 22;
  private orbitTarget = new THREE.Vector3(0, 1.4, 0);

  private quality: PreviewQuality = "balanced";
  private viewMode: ViewportViewMode = "shot";
  private shadingMode: ShadingMode = "lit";
  private showAxesAndGrid = true;
  private showHudGuides = true;
  private contextLost = false;

  private raycaster = new THREE.Raycaster();
  private gridHelper: THREE.GridHelper;
  private worldAxes: THREE.AxesHelper;

  public onWebGLError?: (msg: string | null) => void;

  constructor(outputCanvas: HTMLCanvasElement) {
    this.outputCanvas = outputCanvas;
    this.webglCanvas = document.createElement("canvas");
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.15, 450);
    this.compositor = new CompositorEngine();

    this.charactersGroup = new THREE.Group();
    this.propsVehiclesGroup = new THREE.Group();
    this.vfxGroup = new THREE.Group();
    this.lightsGroup = new THREE.Group();
    this.helpersGroup = new THREE.Group();
    this.gizmoGroup = new THREE.Group();

    this.gridHelper = new THREE.GridHelper(60, 30, "#d97706", "#334155");
    this.gridHelper.position.y = 0.03;
    this.worldAxes = new THREE.AxesHelper(2.5);
    this.worldAxes.position.set(0, 0.05, 0);
    this.helpersGroup.add(this.gridHelper, this.worldAxes);

    this.buildTransformGizmo();

    this.scene.add(
      this.charactersGroup,
      this.propsVehiclesGroup,
      this.vfxGroup,
      this.lightsGroup,
      this.helpersGroup,
      this.gizmoGroup
    );

    this.initRenderer();
  }

  private initRenderer() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.webglCanvas,
        antialias: this.quality !== "preview",
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;

      this.webglCanvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.onWebGLError?.("تم فقدان سياق WebGL مؤقتًا؛ جاري محاولة الاستعادة التلقائية.");
      });
      this.webglCanvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.lightSignature = "";
        this.envSignature = "";
        this.onWebGLError?.(null);
      });
    } catch {
      this.renderer = null;
      this.onWebGLError?.("متصفح الجهاز لا يدعم WebGL؛ تم تفعيل وضع التوافق الاحتياطي.");
    }
  }

  private buildTransformGizmo() {
    this.gizmoGroup.visible = false;
    // Selection ring on ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.22, 32),
      new THREE.MeshBasicMaterial({ color: "#f59e0b", side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    this.gizmoGroup.add(ring);

    // X (Red), Y (Green), Z (Blue) axis arrows with cones
    const makeArrow = (dir: THREE.Vector3, hex: string, axisName: string) => {
      const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0.2, 0), 2.1, hex, 0.42, 0.24);
      arrow.name = `gizmo_${axisName}`;
      this.gizmoGroup.add(arrow);
    };
    makeArrow(new THREE.Vector3(1, 0, 0), "#ef4444", "x");
    makeArrow(new THREE.Vector3(0, 1, 0), "#22c55e", "y");
    makeArrow(new THREE.Vector3(0, 0, 1), "#3b82f6", "z");
  }

  public setViewportConfig(opts: {
    quality?: PreviewQuality;
    viewMode?: ViewportViewMode;
    shadingMode?: ShadingMode;
    showAxesAndGrid?: boolean;
    showHudGuides?: boolean;
  }) {
    if (opts.quality && opts.quality !== this.quality) {
      this.quality = opts.quality;
      this.lightSignature = ""; // refresh shadow resolution
    }
    if (opts.viewMode !== undefined) this.viewMode = opts.viewMode;
    if (opts.shadingMode !== undefined) {
      this.shadingMode = opts.shadingMode;
      this.applyShadingMode();
    }
    if (opts.showAxesAndGrid !== undefined) {
      this.showAxesAndGrid = opts.showAxesAndGrid;
      this.helpersGroup.visible = opts.showAxesAndGrid;
    }
    if (opts.showHudGuides !== undefined) {
      this.showHudGuides = opts.showHudGuides;
    }
  }

  private applyShadingMode() {
    const wire = this.shadingMode === "wireframe";
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if ("wireframe" in m) {
            (m as THREE.MeshStandardMaterial).wireframe = wire;
          }
        });
      }
    });
  }

  public orbitFreeCamera(deltaX: number, deltaY: number) {
    this.orbitTheta -= deltaX * 0.0075;
    this.orbitPhi = Math.max(0.18, Math.min(Math.PI * 0.48, this.orbitPhi - deltaY * 0.0065));
  }

  public panFreeCamera(deltaX: number, deltaY: number) {
    const right = new THREE.Vector3();
    this.camera.getWorldDirection(right);
    right.cross(this.camera.up).normalize();
    const panScale = this.orbitRadius * 0.0018;
    this.orbitTarget.addScaledVector(right, -deltaX * panScale);
    this.orbitTarget.y = Math.max(0, this.orbitTarget.y + deltaY * panScale);
  }

  public zoomFreeCamera(delta: number) {
    this.orbitRadius = Math.max(2.5, Math.min(95, this.orbitRadius + delta * 0.025));
  }

  public focusOnPosition(pos: Vec3) {
    this.orbitTarget.set(pos.x, pos.y + 1, pos.z);
    this.orbitRadius = Math.min(this.orbitRadius, 14);
  }

  public resize(width: number, height: number) {
    const safeW = Math.max(64, Math.floor(width));
    const safeH = Math.max(64, Math.floor(height));
    const ratio =
      this.quality === "preview"
        ? 0.75
        : this.quality === "final"
          ? Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)
          : 1;

    const renderW = Math.max(64, Math.floor(safeW * ratio));
    const renderH = Math.max(64, Math.floor(safeH * ratio));

    if (this.outputCanvas.width !== renderW || this.outputCanvas.height !== renderH) {
      this.outputCanvas.width = renderW;
      this.outputCanvas.height = renderH;
    }

    if (this.renderer) {
      this.renderer.setSize(renderW, renderH, false);
    }
    this.camera.aspect = safeW / safeH;
    this.camera.updateProjectionMatrix();
  }

  public pickEntityAtNormalizedPoint(ndcX: number, ndcY: number): string | null {
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const targets: THREE.Object3D[] = [
      ...this.charactersGroup.children,
      ...this.propsVehiclesGroup.children,
      ...this.vfxGroup.children,
    ];
    const hits = this.raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (this.entityMap.has(cur.name)) {
          return cur.name;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  public projectDragOnGround(ndcX: number, ndcY: number, planeY = 0): Vec3 | null {
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const pt = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(plane, pt);
    if (!hit) return null;
    return {
      x: Math.round(pt.x * 20) / 20,
      y: planeY,
      z: Math.round(pt.z * 20) / 20,
    };
  }

  private disposeObject3D(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }

  private syncEnvironment(project: StudioProject) {
    const sig = JSON.stringify(project.environment);
    if (sig === this.envSignature && this.envGroup) return;

    if (this.envGroup) {
      this.scene.remove(this.envGroup);
      this.disposeObject3D(this.envGroup);
      this.envGroup = null;
    }

    const built = buildEnvironmentScene(project.environment);
    this.envGroup = built.group;
    this.waterMesh = built.waterMesh;
    this.scene.add(this.envGroup);
    this.envSignature = sig;
  }

  private syncEntities(project: StudioProject) {
    const nextIds = new Set(project.entities.map((e) => e.id));

    // Remove deleted entities and free GPU memory
    for (const [id, rec] of this.entityMap.entries()) {
      if (!nextIds.has(id)) {
        rec.root.parent?.remove(rec.root);
        this.disposeObject3D(rec.root);
        this.entityMap.delete(id);
        this.livePositions.delete(id);
      }
    }

    const particleBudget =
      this.quality === "preview" ? 80 : this.quality === "final" ? 280 : 160;

    for (const entity of project.entities) {
      const sig = `${entity.assetId}|${entity.colorTint}|${entity.materialId || ""}|${entity.equippedProp || ""}|${entity.castShadow}|${entity.receiveShadow}|${entity.headlightsOn}|${JSON.stringify(entity.routeTarget || null)}`;
      const existing = this.entityMap.get(entity.id);

      if (existing && existing.signature === sig) {
        continue;
      }

      if (existing) {
        existing.root.parent?.remove(existing.root);
        this.disposeObject3D(existing.root);
        this.entityMap.delete(entity.id);
      }

      let record: RuntimeEntityRecord;

      if (entity.kind === "character") {
        const built = buildRiggedCharacter(entity);
        const contactShadow = this.createContactShadowBlob(0.65);
        built.root.add(contactShadow);
        this.charactersGroup.add(built.root);
        record = {
          entityId: entity.id,
          signature: sig,
          kind: entity.kind,
          root: built.root,
          joints: built.joints,
          contactShadow,
        };
      } else if (entity.kind === "vehicle" || entity.kind === "aircraft") {
        const built = buildArticulatedVehicle(entity);
        const contactShadow = this.createContactShadowBlob(2.2);
        built.root.add(contactShadow);
        this.propsVehiclesGroup.add(built.root);
        record = {
          entityId: entity.id,
          signature: sig,
          kind: entity.kind,
          root: built.root,
          vehicleParts: built.parts,
          contactShadow,
        };
      } else if (entity.kind === "vfx") {
        const vfxHandle = buildVfxEntity(entity, particleBudget);
        this.vfxGroup.add(vfxHandle.group);
        record = {
          entityId: entity.id,
          signature: sig,
          kind: entity.kind,
          root: vfxHandle.group,
          vfxHandle,
        };
      } else {
        const built = buildPropEntity(entity);
        this.propsVehiclesGroup.add(built.root);
        record = {
          entityId: entity.id,
          signature: sig,
          kind: entity.kind,
          root: built.root,
          destructibleChunks: built.destructibleChunks,
          animatedPart: built.animatedPart,
        };
      }

      this.entityMap.set(entity.id, record);
    }

    if (this.shadingMode !== "lit") {
      this.applyShadingMode();
    }
  }

  private createContactShadowBlob(radius: number): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 20),
      new THREE.MeshBasicMaterial({
        color: "#000000",
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.04;
    return mesh;
  }

  private syncShotLightsAndAtmosphere(shot: StudioShot, project: StudioProject) {
    const lightingLayer = shot.layers.find((l) => l.type === "lighting");
    const lightingVisible = lightingLayer ? lightingLayer.visible : true;
    const lightingOpacity = lightingLayer ? lightingLayer.opacity : 1;

    const sig = JSON.stringify({
      shotId: shot.id,
      lights: shot.lights,
      shadows: shot.shadows,
      preset: shot.lightingPreset,
      fog: shot.postProcessing.fog,
      envSky: project.environment.skyColor,
      quality: this.quality,
      lightingVisible,
      lightingOpacity,
      shadingMode: this.shadingMode,
    });

    if (sig === this.lightSignature) return;
    this.lightSignature = sig;

    // Clear previous lights cleanly
    while (this.lightsGroup.children.length > 0) {
      const child = this.lightsGroup.children[0];
      this.lightsGroup.remove(child);
      if ("dispose" in child && typeof child.dispose === "function") {
        child.dispose();
      }
    }

    const presetInfo = LIGHTING_PRESETS.find((p) => p.id === shot.lightingPreset);
    const skyHex = project.environment.skyColor || presetInfo?.skyColor || "#0b1324";
    this.scene.background = new THREE.Color(skyHex);

    if (shot.postProcessing.fog.enabled) {
      const density =
        shot.postProcessing.fog.density *
        (0.4 + shot.postProcessing.fog.intensity * 1.4);
      this.scene.fog = new THREE.FogExp2(
        shot.postProcessing.fog.color || presetInfo?.fogColor || "#0f172a",
        density
      );
    } else {
      this.scene.fog = null;
    }

    if (this.renderer) {
      this.renderer.shadowMap.enabled = shot.shadows.enabled && this.quality !== "preview";
      this.renderer.shadowMap.type = shot.shadows.softShadows
        ? THREE.PCFSoftShadowMap
        : THREE.BasicShadowMap;
      this.renderer.toneMappingExposure = shot.postProcessing.toneMapping.enabled
        ? shot.postProcessing.toneMapping.exposure
        : 1.0;
    }

    if (this.shadingMode === "unlit" || !lightingVisible) {
      const flat = new THREE.AmbientLight("#ffffff", this.shadingMode === "unlit" ? 1.6 : 0.25);
      this.lightsGroup.add(flat);
      return;
    }

    const shadowMapRes =
      this.quality === "preview"
        ? 512
        : this.quality === "final"
          ? 2048
          : shot.shadows.resolution;

    for (const src of shot.lights) {
      if (!src.enabled) continue;
      const effIntensity = src.intensity * lightingOpacity;

      if (src.type === "ambient") {
        const l = new THREE.AmbientLight(src.color, effIntensity);
        this.lightsGroup.add(l);
      } else if (src.type === "directional") {
        const l = new THREE.DirectionalLight(src.color, effIntensity);
        l.position.set(src.position.x, src.position.y, src.position.z);
        l.target.position.set(src.target.x, src.target.y, src.target.z);
        if (src.castShadow && shot.shadows.enabled && this.quality !== "preview") {
          l.castShadow = true;
          l.shadow.mapSize.set(shadowMapRes, shadowMapRes);
          l.shadow.bias = shot.shadows.bias;
          l.shadow.camera.near = 1;
          l.shadow.camera.far = 110;
          l.shadow.camera.left = -28;
          l.shadow.camera.right = 28;
          l.shadow.camera.top = 28;
          l.shadow.camera.bottom = -28;
        }
        this.lightsGroup.add(l, l.target);
      } else if (src.type === "spot") {
        const l = new THREE.SpotLight(
          src.color,
          effIntensity * 12,
          src.distance || 50,
          ((src.angle || 40) * Math.PI) / 180,
          0.45,
          1.2
        );
        l.position.set(src.position.x, src.position.y, src.position.z);
        l.target.position.set(src.target.x, src.target.y, src.target.z);
        if (src.castShadow && shot.shadows.enabled && this.quality !== "preview") {
          l.castShadow = true;
          l.shadow.mapSize.set(shadowMapRes, shadowMapRes);
          l.shadow.bias = shot.shadows.bias;
        }
        this.lightsGroup.add(l, l.target);
      } else if (src.type === "point") {
        const l = new THREE.PointLight(src.color, effIntensity * 8, src.distance || 35, 1.4);
        l.position.set(src.position.x, src.position.y, src.position.z);
        this.lightsGroup.add(l);
      } else if (src.type === "area") {
        // Hemisphere + directional fill simulation for soft area light compatibility across all GPUs
        const hemi = new THREE.HemisphereLight(src.color, "#1e293b", effIntensity * 0.85);
        hemi.position.set(src.position.x, src.position.y, src.position.z);
        this.lightsGroup.add(hemi);
      }
    }
  }

  public renderFrame(
    project: StudioProject,
    currentTime: number,
    selectedEntityId: string | null,
    isExporting = false
  ) {
    if (this.contextLost) return;

    this.syncEnvironment(project);
    this.syncEntities(project);

    const { shot, shotLocalTime } = resolveActiveShotAtTime(project, currentTime);
    this.syncShotLightsAndAtmosphere(shot, project);

    // Layer-driven 3D group visibility
    const charLayer = shot.layers.find((l) => l.type === "characters");
    const propsLayer = shot.layers.find((l) => l.type === "props");
    const vfxLayer = shot.layers.find((l) => l.type === "vfx");
    const sceneLayer = shot.layers.find((l) => l.type === "scene_3d");

    this.charactersGroup.visible = charLayer ? charLayer.visible : true;
    this.propsVehiclesGroup.visible = propsLayer ? propsLayer.visible : true;
    this.vfxGroup.visible = vfxLayer ? vfxLayer.visible : true;
    if (this.envGroup) {
      this.envGroup.visible = sceneLayer ? sceneLayer.visible : true;
    }

    // Animate ocean water if present
    if (this.waterMesh) {
      this.waterMesh.position.y = 0.08 + Math.sin(currentTime * 1.8) * 0.06;
    }

    // Evaluate and update all entities
    for (const entity of project.entities) {
      const rec = this.entityMap.get(entity.id);
      if (!rec) continue;

      if (entity.kind === "vfx" && rec.vfxHandle) {
        rec.root.position.set(entity.position.x, entity.position.y, entity.position.z);
        rec.root.scale.set(entity.scale.x, entity.scale.y, entity.scale.z);
        updateVfxInstance(rec.vfxHandle, entity, currentTime);
        this.livePositions.set(entity.id, { ...entity.position });
        continue;
      }

      rec.root.visible = entity.visible;
      if (!entity.visible) continue;

      const evaluated = evaluateEntityAtTime(entity, currentTime, project.clips);
      rec.root.position.set(
        evaluated.position.x,
        evaluated.position.y,
        evaluated.position.z
      );
      rec.root.rotation.set(
        (entity.rotation.x * Math.PI) / 180,
        evaluated.rotationY,
        (entity.rotation.z * Math.PI) / 180
      );
      rec.root.scale.set(entity.scale.x, entity.scale.y, entity.scale.z);
      this.livePositions.set(entity.id, evaluated.position);

      if (rec.contactShadow) {
        rec.contactShadow.visible = shot.shadows.contactShadows;
        (rec.contactShadow.material as THREE.MeshBasicMaterial).opacity =
          shot.shadows.intensity * 0.38;
      }

      if (rec.joints) {
        applyRiggedCharacterAnimation(
          rec.joints,
          entity,
          evaluated.activeAction,
          evaluated.activeExpression,
          currentTime
        );
      }

      if (rec.vehicleParts) {
        applyVehicleSubAnimations(
          rec.vehicleParts,
          entity,
          evaluated.movingSpeed,
          currentTime
        );
      }

      if (rec.destructibleChunks) {
        applyDestructiblePhysics(
          rec.destructibleChunks,
          entity.fractureTime,
          currentTime
        );
      }

      if (rec.animatedPart) {
        if (entity.assetId === "prop_radar_dish" || entity.assetId === "prop_product_pedestal") {
          rec.animatedPart.rotation.y = currentTime * 1.4;
        } else if (entity.assetId === "prop_flag_pole") {
          rec.animatedPart.rotation.y = Math.sin(currentTime * 4.2) * 0.16;
        } else if (entity.assetId === "prop_map_marker") {
          const pulse = 1 + Math.sin(currentTime * 4) * 0.22;
          rec.animatedPart.scale.setScalar(pulse);
        }
      }
    }

    // Update Selection Gizmo & Helpers (hide during final video export!)
    if (!isExporting && selectedEntityId && this.livePositions.has(selectedEntityId)) {
      const selPos = this.livePositions.get(selectedEntityId)!;
      this.gizmoGroup.visible = true;
      this.gizmoGroup.position.set(selPos.x, selPos.y, selPos.z);
    } else {
      this.gizmoGroup.visible = false;
    }
    this.helpersGroup.visible = !isExporting && this.showAxesAndGrid;

    // Update Camera (Active Shot Camera vs Free Director Orbit Camera)
    if (this.viewMode === "free" && !isExporting) {
      const cx =
        this.orbitTarget.x +
        this.orbitRadius * Math.sin(this.orbitPhi) * Math.sin(this.orbitTheta);
      const cy = this.orbitTarget.y + this.orbitRadius * Math.cos(this.orbitPhi);
      const cz =
        this.orbitTarget.z +
        this.orbitRadius * Math.sin(this.orbitPhi) * Math.cos(this.orbitTheta);
      this.camera.fov = 48;
      this.camera.position.set(cx, cy, cz);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.orbitTarget);
      this.camera.updateProjectionMatrix();
    } else {
      const camEval = evaluateShotCamera(
        shot.camera,
        shotLocalTime,
        shot.duration,
        project.entities,
        this.livePositions
      );
      this.camera.fov = camEval.fov;
      this.camera.position.set(
        camEval.position.x,
        camEval.position.y,
        camEval.position.z
      );
      const rollRad = (camEval.roll * Math.PI) / 180;
      this.camera.up.set(Math.sin(rollRad), Math.cos(rollRad), 0);
      this.camera.lookAt(camEval.target.x, camEval.target.y, camEval.target.z);
      this.camera.updateProjectionMatrix();
    }

    if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }

    // Composite all Shot Layers, Color Grading, Post-Processing & Texts onto Output Canvas
    const activeTextClips = getActiveTextClipsAtTime(project, currentTime);
    this.compositor.compositeFrame({
      outputCanvas: this.outputCanvas,
      webglCanvas: this.webglCanvas,
      shot,
      currentTime,
      shotLocalTime,
      activeTextClips,
      studioMode: project.studioMode,
      showHudGuides: !isExporting && this.showHudGuides,
    });
  }

  public dispose() {
    if (this.envGroup) {
      this.disposeObject3D(this.envGroup);
    }
    for (const rec of this.entityMap.values()) {
      this.disposeObject3D(rec.root);
    }
    this.entityMap.clear();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
