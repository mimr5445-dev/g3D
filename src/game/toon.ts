import * as THREE from "three";

/**
 * Cel-shading kit for the stage.
 *
 * Three's example ToonMaterial gives a quantised ramp but no rim light, and its outline trick
 * only works for closed meshes. This pass adds a two-tone ramp, a Fresnel rim and a moving
 * light, and draws an inverted-hull ink outline that follows the *skinned* vertices, so the
 * character keeps its silhouette line while its bones move.
 */

export type ToonPalette = {
  base: THREE.ColorRepresentation;
  shadow: THREE.ColorRepresentation;
  rim: THREE.ColorRepresentation;
};

type ToonOptions = {
  skinned?: boolean;
  vertexColors?: boolean;
  lightDirection?: THREE.Vector3;
  shadowThreshold?: number;
  rimPower?: number;
  rimStrength?: number;
  fogDensity?: number;
  fogColor?: THREE.Color;
  /** stage props keep a flat cel fill instead of a lit ramp */
  shadeless?: boolean;
};

const VERTEX = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  #ifdef USE_VERTEX_COLOR
    attribute vec3 color;
    varying vec3 vTint;
  #endif
  void main() {
    #ifdef USE_VERTEX_COLOR
      vTint = color;
    #endif
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    vNormalV = normalize(normalMatrix * objectNormal);
    vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
    vViewDir = normalize(-mv.xyz);
    vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 base;
  uniform vec3 shadow;
  uniform vec3 rim;
  uniform float rimPower;
  uniform float rimStrength;
  uniform float shadowThreshold;
  uniform float shadeless;
  uniform vec3 lightDir;
  uniform vec3 fillDir;
  uniform float fogDensity;
  uniform vec3 fogColor;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  #ifdef USE_VERTEX_COLOR
    varying vec3 vTint;
  #endif
  void main() {
    vec3 n = normalize(vNormalV);
    float lambert = dot(n, normalize(lightDir)) * 0.5 + 0.5;
    // three hard steps: lit / half / shadow. No gradient, that is the whole point.
    float lit = lambert > shadowThreshold + 0.16 ? 1.0 : (lambert > shadowThreshold ? 0.55 : 0.0);
    vec3 albedo;
    vec3 shade;
    #ifdef USE_VERTEX_COLOR
      albedo = vTint * 1.55;
      shade = albedo * shadow;
    #else
      albedo = base;
      shade = shadow;
    #endif
    vec3 colour = mix(shade, albedo, lit);
    colour = mix(colour, albedo * 0.82, step(lit, 0.54) * step(0.0, lit));
    float fill = max(dot(n, normalize(fillDir)), 0.0);
    colour += rim * fill * 0.1;
    float fresnel = pow(1.0 - clamp(dot(n, normalize(vViewDir)), 0.0, 1.0), rimPower);
    colour += rim * fresnel * rimStrength * (0.35 + 0.65 * lit);
    if (shadeless > 0.5) colour = mix(albedo, shade, 0.35 + 0.3 * (1.0 - lit));
    float dist = length(vWorldPos - cameraPosition);
    float fog = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
    gl_FragColor = vec4(mix(colour, fogColor, clamp(fog, 0.0, 1.0)), 1.0);
    #include <colorspace_fragment>
  }
`;

export function makeToonMaterial(palette: ToonPalette, options: ToonOptions = {}) {
  const defines: Record<string, string> = {};
  if (options.skinned) defines.USE_SKINNING = "";
  if (options.vertexColors) defines.USE_VERTEX_COLOR = "";
  const material = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      base: { value: new THREE.Color(palette.base) },
      shadow: { value: new THREE.Color(palette.shadow) },
      rim: { value: new THREE.Color(palette.rim) },
      rimPower: { value: options.rimPower ?? 2.4 },
      rimStrength: { value: options.rimStrength ?? 0.55 },
      shadowThreshold: { value: options.shadowThreshold ?? 0.42 },
      lightDir: { value: (options.lightDirection ?? new THREE.Vector3(0.5, 0.85, 0.35)).clone().normalize() },
      fillDir: { value: new THREE.Vector3(-0.5, 0.25, -0.7).normalize() },
      fogDensity: { value: options.fogDensity ?? 0.03 },
      fogColor: { value: (options.fogColor ?? new THREE.Color(0x1b2436)).clone() },
      shadeless: { value: options.shadeless ? 1 : 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  return material;
}

export function makeInkMaterial(thickness: number, ink: THREE.ColorRepresentation, fog: { density: number; color: THREE.Color }) {
  return new THREE.ShaderMaterial({
    defines: { USE_SKINNING: "" },
    uniforms: {
      thickness: { value: thickness },
      ink: { value: new THREE.Color(ink) },
      fogDensity: { value: fog.density },
      fogColor: { value: fog.color.clone() },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float thickness;
      varying vec3 vWorld;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        transformed += normalize(objectNormal) * thickness;
        #include <project_vertex>
        vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 ink;
      uniform float fogDensity;
      uniform vec3 fogColor;
      varying vec3 vWorld;
      void main() {
        float dist = length(vWorld - cameraPosition);
        float fog = 1.0 - exp(-fogDensity * fogDensity * dist * dist);
        gl_FragColor = vec4(mix(ink, fogColor, clamp(fog, 0.0, 1.0)), 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
  });
}

export type ToonOptionsForScene = {
  palette: ToonPalette;
  thickness?: number;
  ink?: THREE.ColorRepresentation;
  fog?: { density: number; color: THREE.Color };
  skinned?: boolean;
  vertexColors?: boolean;
};

/** Swap every mesh in `root` to the cel shader and hang an ink hull on it. */
export function toonify(root: THREE.Object3D, options: ToonOptionsForScene) {
  const fog = options.fog ?? { density: 0.03, color: new THREE.Color(0x1b2436) };
  const targets: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh) return;
    if (mesh.userData.ink) return;
    mesh.material = makeToonMaterial(options.palette, {
      skinned: options.skinned ?? (mesh as THREE.SkinnedMesh).isSkinnedMesh ?? false,
      vertexColors: options.vertexColors ?? Boolean(mesh.geometry.getAttribute("color")),
      fogDensity: fog.density,
      fogColor: fog.color,
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    targets.push(mesh);
  });
  for (const mesh of targets) {
    const ink = makeInkMaterial(options.thickness ?? 0.012, options.ink ?? 0x08090d, fog);
    const skinnedMesh = mesh as THREE.SkinnedMesh;
    const hull: THREE.Mesh = skinnedMesh.isSkinnedMesh
      ? new THREE.SkinnedMesh(mesh.geometry, ink)
      : new THREE.Mesh(mesh.geometry, ink);
    hull.userData.ink = true;
    hull.frustumCulled = false;
    hull.castShadow = false;
    hull.receiveShadow = false;
    if (skinnedMesh.isSkinnedMesh) {
      const clone = hull as THREE.SkinnedMesh;
      clone.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix);
      clone.bindMode = skinnedMesh.bindMode;
    }
    mesh.add(hull);
  }
  return targets.length;
}
