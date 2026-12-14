// Prepare an external glTF character for the Rakan stage.
//
// The source ("New Project.gltf", Prisma3D Pro export) is usable but carries six
// defects that would show up on screen. This script repairs them and writes one
// scene-ready .glb plus a manifest the app reads instead of guessing:
//
//   1. editor-only nodes (a foreign camera, a directional light) that would fight the stage rig,
//   2. 87 separate buffers → one (the exporter wrote one buffer per accessor),
//   3. TEXCOORD_0 dropped: every one of the 15,106 UVs is exactly (0,0), so no atlas could be sampled,
//   4. the mesh stands at z≈16.9, ~17 m off its own origin → rebaked to the origin, feet on y=0,
//   5. the 19.87 s clip is really three different things (step-in-place, baked travel, idle),
//      so it is split into named clips,
//   6. quaternion sign flips (up to 4 per bone) that a naive lerp turns into limb spins.
//
// Usage: node scripts/prepare-character.mjs <source.gltf> <out.glb>
import fs from "node:fs";
import path from "node:path";
import { audit, readAsset, reader } from "./character-audit.mjs";

const [, , src, out] = process.argv;
if (!src || !out) {
  console.error("usage: node scripts/prepare-character.mjs <source.gltf> <out.glb>");
  process.exit(2);
}

const FPS = 30;
const DT = 1 / FPS;
const asset = readAsset(src);
const read = reader(asset);
const json = JSON.parse(JSON.stringify(asset.json));
const report = audit(src);
const log = [];
const note = (m) => { log.push(m); console.log("· " + m); };

// ---------------------------------------------------------------- 1. nodes
const drop = new Set();
json.nodes.forEach((n, i) => {
  if (n.camera !== undefined) { drop.add(i); note(`حُذفت عقدة كاميرا المحرر "${n.name}"`); }
  if (n.extensions?.KHR_lights_punctual) { drop.add(i); note(`حُذفت عقدة ضوء المحرر "${n.name}"`); }
});
delete json.extensions;
delete json.extensionsUsed;
for (const scene of json.scenes || []) scene.nodes = scene.nodes.filter((n) => !drop.has(n));
json.nodes.forEach((n) => { if (n.children) n.children = n.children.filter((c) => !drop.has(c)); });
for (const i of drop) json.nodes[i] = { name: json.nodes[i].name, extras: { dropped: "editor-only node removed by scripts/prepare-character.mjs" } };

// ------------------------------------------------------------ 2. buffers
const bins = asset.bins;
const pieces = [];
let total = 0;
for (const b of bins) {
  const pad = (4 - (total % 4)) % 4;
  pieces.push(Buffer.alloc(pad));
  total += pad + b.length;
  pieces.push(b);
}
const source = Buffer.concat(pieces);

// --------------------------------------------------------- 3-4. geometry
const prim = json.meshes[0].primitives[0];
const P = read(prim.attributes.POSITION);
const [min, max] = [report.bbox.min, report.bbox.max];
const cx = (min[0] + max[0]) / 2;
const cz = (min[2] + max[2]) / 2;
const groundY = min[1];
note(`أُعيد تمركز المجسّم: x ${(-cx).toFixed(4)} · z ${(-cz).toFixed(4)} · الأرض y=${groundY.toFixed(4)}`);

const chunks = [];
const views = [];
let cursor = 0;
const pushView = (buf, target) => {
  const pad = (4 - (cursor % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); cursor += pad; }
  views.push({ buffer: 0, byteOffset: cursor, byteLength: buf.length, ...(target ? { target } : {}) });
  chunks.push(buf);
  cursor += buf.length;
  return views.length - 1;
};
const accessors = [];
const pushAccessor = (floats, type, componentType, extra = {}) => {
  const Ctor = componentType === 5126 ? Float32Array : componentType === 5125 ? Uint32Array : Uint16Array;
  const arr = Ctor.from(floats);
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  const view = pushView(buf, extra.target);
  const accessor = { bufferView: view, componentType, count: arr.length / n, type };
  if (extra.minmax) {
    const mn = new Array(n).fill(Infinity);
    const mx = new Array(n).fill(-Infinity);
    for (let i = 0; i < accessor.count; i++) for (let k = 0; k < n; k++) {
      const v = arr[i * n + k];
      if (v < mn[k]) mn[k] = v;
      if (v > mx[k]) mx[k] = v;
    }
    accessor.min = mn.map((v) => +v.toFixed(6));
    accessor.max = mx.map((v) => +v.toFixed(6));
  }
  accessors.push(accessor);
  return accessors.length - 1;
};

// vertices stay exactly where the exporter put them; the offset is applied once, on the rig root
const pos = new Float64Array(P.data);
const attrs = { POSITION: pushAccessor(pos, "VEC3", 5126, { target: 34962, minmax: true }) };

// The source ships no textures at all (all UVs zero), so a single flat material would render the
// whole figure as one clay lump. Vertex colours cut it back into readable bands: boots, trousers,
// tunic, scarf, skin and hair, plus skin on the two hands.
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp01(t));
// Wardrobe, not skin tones. Values are linear (glTF vertex colours are linear), and the bands are
// hard on purpose: the toon pass quantises light, so the costume has to read as flat shapes.
const PALETTE = {
  boot: [0.05, 0.035, 0.03],
  trouser: [0.035, 0.045, 0.075],
  robe: [0.035, 0.105, 0.125],
  sleeve: [0.035, 0.105, 0.125],
  sash: [0.44, 0.05, 0.03],
  scarf: [0.42, 0.2, 0.035],
  skin: [0.42, 0.215, 0.135],
  hair: [0.012, 0.01, 0.012],
};
// Which bone owns each vertex decides the garment, not a height band. Height bands smeared the
// sash up onto the shoulders and a naive |x| test painted "sleeve" across the chest (the torso is
// wider than 0.145 m). Weights are already in the file, so read them.
const skin0 = json.skins[0];
const boneOf = (nodeIndex) => (json.nodes[nodeIndex]?.name || "").toLowerCase();
const jointNames = skin0.joints.map(boneOf);
const W = read(prim.attributes.WEIGHTS_0).data;
const J = read(prim.attributes.JOINTS_0).data;
/** Weighted share of the vertex that belongs to any bone whose name contains one of `keys`. */
const shareOf = (i, keys) => {
  let total = 0;
  for (let slot = 0; slot < 4; slot += 1) {
    const name = jointNames[J[i * 4 + slot]] ?? "";
    if (keys.some((k) => name.includes(k))) total += W[i * 4 + slot];
  }
  return total;
};
const colors = new Float64Array(P.count * 3);
for (let i = 0; i < P.count; i++) {
  const y = pos[i * 3 + 1];
  const arm =
    shareOf(i, ["upperarm", "forearm", "hand"]) + shareOf(i, ["shoulder"]) * 0.3;
  const leg = shareOf(i, ["thigh", "calf", "foot"]);
  const head = shareOf(i, ["head", "neck", "top"]);

  let colour;
  if (head > 0.55) {
    // skull stays bare skin; the rig's top bone gets the hair cap
    colour = mix(PALETTE.skin, PALETTE.hair, Math.min(1, Math.max(0, (y - 1.705) / 0.03)));
  } else if (leg > 0.5) {
    colour = y < 0.125 ? PALETTE.boot : PALETTE.trouser;
  } else if (arm > 0.5) {
    // sleeveless robe: bare arms suit the desert, and the shoulder line stays a clean cut
    colour = PALETTE.skin;
  } else if (y > 1.5) {
    // scarf is a band at the neck; the shoulders beneath it are robe
    const bandW = Math.min(1, Math.max(0, 1 - Math.abs(y - 1.556) / 0.038));
    colour = mix(PALETTE.robe, PALETTE.scarf, bandW);
  } else if (y > 1.245) {
    colour = PALETTE.robe;
  } else if (y > 1.205) {
    colour = mix(PALETTE.sash, PALETTE.robe, (y - 1.205) / 0.04);
  } else if (y > 1.09) {
    colour = PALETTE.sash;
  } else if (y > 1.05) {
    colour = mix(PALETTE.robe, PALETTE.sash, (y - 1.05) / 0.04);
  } else {
    colour = PALETTE.robe;
  }
  colors[i * 3] = colour[0];
  colors[i * 3 + 1] = colour[1];
  colors[i * 3 + 2] = colour[2];
}
attrs.COLOR_0 = pushAccessor(colors, "VEC3", 5126, { target: 34962 });
note("أُضيف COLOR_0: ملابس مشتقة من أوزان العظام (لا خرائط في الأصل)");
for (const [key, type, ct] of [["NORMAL", "VEC3", 5126], ["WEIGHTS_0", "VEC4", 5126], ["JOINTS_0", "VEC4", 5123]]) {
  attrs[key] = pushAccessor(read(prim.attributes[key]).data, type, ct, { target: 34962 });
}
note("أُسقط TEXCOORD_0: كل الإحداثيات (0,0) — لا يوجد أطلس يُقرأ");
json.meshes[0].primitives[0] = {
  attributes: attrs,
  indices: pushAccessor(read(prim.indices).data, "SCALAR", 5125, { target: 34963 }),
  material: prim.material ?? 0,
  mode: 4,
};

// Skinning ignores the mesh node's own transform: v = Σ w·(B·IBM·p). Moving the one node every
// joint hangs from (the rig root) moves the whole figure, and inverse bind matrices stay valid
// because they are expressed relative to that same rest pose. Shifting the vertices *as well* is
// what threw the first build 17 m off stage — the offset must be applied exactly once.
const skin = json.skins[0];
skin.inverseBindMatrices = pushAccessor(read(skin.inverseBindMatrices).data, "MAT4", 5126);
const rigRootIndex = json.nodes.findIndex((n, i) => (json.scenes[0].nodes.includes(i) || !json.nodes.some((p) => (p.children || []).includes(i))) && (n.children || []).some((c) => skin.joints.includes(c)));
json.nodes[rigRootIndex].translation = [-cx, -groundY, -cz];
note(`جذر الهيكل "${json.nodes[rigRootIndex].name}" نُقل مرة واحدة إلى (${(-cx).toFixed(3)}، ${(-groundY).toFixed(3)}، ${(-cz).toFixed(3)})`);
const ibmOld = read(skin.inverseBindMatrices).data;
skin.inverseBindMatrices = pushAccessor(ibmOld, "MAT4", 5126);
note("لم تُعدّل مصفوفات التثبيت: الإزاحة في الرؤوس فقط، فيبقى الهيكل وحده مصدر الحركة");

const hipNode = json.nodes.findIndex((n) => n.name === "hip");
const hipBind = json.nodes[hipNode].translation.slice();

// ---------------------------------------------------- 5-6. clips
const srcAnim = json.animations[0];
const tracks = srcAnim.channels.map((ch) => {
  const s = srcAnim.samplers[ch.sampler];
  const t = read(s.input);
  const v = read(s.output);
  return { node: ch.target.node, path: ch.target.path, times: Array.from(t.data), values: Array.from(v.data), n: v.n };
});
const T = (track, t) => {
  const ts = track.times;
  let lo = 0;
  let hi = ts.length - 1;
  if (t <= ts[0]) return 0;
  if (t >= ts[hi]) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ts[mid] <= t) lo = mid; else hi = mid;
  }
  return lo + (t - ts[lo]) / (ts[hi] - ts[lo] || 1);
};
const sample = (track, t) => {
  const f = T(track, t);
  const i = Math.min(Math.floor(f), track.times.length - 2);
  const w = f - i;
  const out = new Float64Array(track.n);
  for (let k = 0; k < track.n; k++) out[k] = track.values[i * track.n + k] * (1 - w) + track.values[(i + 1) * track.n + k] * w;
  if (track.n === 4) {
    let dot = 0;
    for (let k = 0; k < 4; k++) dot += track.values[i * 4 + k] * track.values[(i + 1) * 4 + k];
    if (dot < 0) for (let k = 0; k < 4; k++) out[k] = track.values[i * track.n + k] * (1 - w) - track.values[(i + 1) * track.n + k] * w;
    const l = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
    for (let k = 0; k < 4; k++) out[k] /= l;
  }
  return out;
};

const segments = report.animation.segments;
const travelSeg = segments.find((s) => s.kind === "travel");
const stepSeg = segments.find((s) => s.kind === "step");
const idleSeg = segments[segments.length - 1];

// find the real stride period inside the stepping window (autocorrelation of the left toe height)
const stridePeriod = (() => {
  const lToe = json.nodes.findIndex((n) => n.name === "leftFootToe");
  void lToe;
  const thigh = tracks.find((t) => t.node === json.nodes.findIndex((n) => n.name === "leftThigh") && t.path === "rotation");
  const from = stepSeg.from;
  const span = stepSeg.to - from;
  const count = Math.floor(span / DT);
  const sig = Array.from({ length: count }, (_, i) => sample(thigh, from + i * DT)[2]);
  let bestLag = Math.round(2.7 / DT);
  let best = -Infinity;
  for (let lag = Math.round(0.8 / DT); lag < Math.round(Math.min(4.2, span) / DT); lag++) {
    let sum = 0;
    for (let i = 0; i + lag < count; i++) sum += sig[i] * sig[i + lag];
    sum /= count - lag;
    if (sum > best) { best = sum; bestLag = lag; }
  }
  return +(bestLag * DT).toFixed(3);
})();
note(`طول الدورة المقاس من الإشارة نفسها: ${stridePeriod}s`);

const clip = (name, from, to, { pinHipXZ = false, anchorHip = false } = {}) => {
  const count = Math.floor((to - from) / DT) + 1;
  const channels = [];
  for (const track of tracks) {
    const times = new Float64Array(count);
    const values = new Float64Array(count * track.n);
    for (let i = 0; i < count; i++) {
      times[i] = +(i * DT).toFixed(5);
      const v = sample(track, from + i * DT);
      for (let k = 0; k < track.n; k++) values[i * track.n + k] = v[k];
    }
    if (track.node === hipNode && track.path === "translation") {
      // A translation channel replaces the node's rest translation, so the authored hip values
      // (y≈0.98, z≈16.88 in rig space) must be kept as-is. Only XZ is anchored: the loop then
      // runs on the spot, and the travel clip starts where the loop leaves off.
      if (anchorHip) {
        // keep the authored sideways/forward motion, but start the clip on the bind XZ so the
        // travel clip begins exactly where the in-place loop stands
        const dx = values[0] - hipBind[0];
        const dz = values[2] - hipBind[2];
        for (let i = 0; i < count; i++) {
          values[i * 3] -= dx;
          values[i * 3 + 2] -= dz;
        }
      }
      if (pinHipXZ) {
        for (let i = 0; i < count; i++) {
          values[i * 3] = hipBind[0];
          values[i * 3 + 2] = hipBind[2];
        }
      }
    }
    if (track.n === 4) {
      for (let i = 1; i < count; i++) {
        let dot = 0;
        for (let k = 0; k < 4; k++) dot += values[(i - 1) * 4 + k] * values[i * 4 + k];
        if (dot < 0) for (let k = 0; k < 4; k++) values[i * 4 + k] = -values[i * 4 + k];
      }
    }
    const input = pushAccessor(times, "SCALAR", 5126, { minmax: true });
    const output = pushAccessor(values, track.n === 4 ? "VEC4" : track.n === 3 ? "VEC3" : "SCALAR", 5126);
    channels.push({ sampler: channels.length, target: { node: track.node, path: track.path }, _in: input, _out: output });
  }
  return {
    name,
    channels: channels.map((c) => ({ sampler: c.sampler, target: c.target })),
    samplers: channels.map((c) => ({ input: c._in, output: c._out, interpolation: "LINEAR" })),
  };
};

const clips = [];
clips.push(clip("march-in-place", stepSeg.from, +(stepSeg.from + stridePeriod).toFixed(3), { pinHipXZ: true }));
clips.push(clip("march-travel", travelSeg.from, travelSeg.to, { anchorHip: true }));
clips.push(clip("idle", idleSeg.from, idleSeg.to, { pinHipXZ: true }));
note(`المقاطع: ${clips.map((c) => c.name).join(" · ")}`);

const travelZ0 = (() => {
  const tr = tracks.find((t) => t.node === hipNode && t.path === "translation");
  return sample(tr, travelSeg.from)[2] - sample(tr, travelSeg.to)[2];
})();

// material: untextured in the source, so give it a stable base colour instead of the renderer's default white
json.materials = [{ name: "TravellerSkin", doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.55 } }];

json.animations = clips;
json.accessors = accessors;
json.bufferViews = views;
const body = Buffer.concat(chunks);
json.buffers = [{ byteLength: body.length }];

// ---- GLB
const jsonText = Buffer.from(JSON.stringify(json), "utf8");
const jsonPad = (4 - (jsonText.length % 4)) % 4;
const jsonChunk = Buffer.concat([jsonText, Buffer.alloc(jsonPad, 0x20)]);
const binPad = (4 - (body.length % 4)) % 4;
const binChunk = Buffer.concat([body, Buffer.alloc(binPad, 0)]);
const glb = Buffer.alloc(12 + 8 + jsonChunk.length + 8 + binChunk.length);
glb.write("glTF", 0, "latin1");
glb.writeUInt32LE(2, 4);
glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(jsonChunk.length, 12);
glb.write("JSON", 16, "latin1");
jsonChunk.copy(glb, 20);
glb.writeUInt32LE(binChunk.length, 20 + jsonChunk.length);
glb.write("BIN\0", 24 + jsonChunk.length, "latin1");
binChunk.copy(glb, 28 + jsonChunk.length);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, glb);

const manifest = {
  id: "traveller",
  name: "المسافر",
  en: "Traveller",
  source: path.basename(src),
  generator: report.generator,
  file: path.basename(out),
  bytes: glb.length,
  triangles: report.triangles,
  vertices: report.vertices,
  bones: report.bones,
  heightMeters: +(report.bbox.max[1] - report.bbox.min[1]).toFixed(3),
  clips: clips.map((c) => ({
    name: c.name,
    seconds: +(c.samplers[0] && accessors[c.samplers[0].input].max[0]).toFixed(3),
    loop: c.name !== "march-travel",
  })),
  measured: {
    stridePeriodSeconds: stridePeriod,
    bakedTravelMeters: +travelZ0.toFixed(3),
    bakedTravelSpeed: +(travelZ0 / (travelSeg.to - travelSeg.from)).toFixed(2),
  },
  repairs: log,
  // What the pipeline could not fix. These are recorded in the manifest rather than in this
  // comment because the app reads them: `src/game/dress.ts` draws the face and hair at runtime,
  // so a reader must not be told the export has them.
  gaps: [
    "لا يوجد وجه أو شعر في الأصل: الرأس كرة ناعمة مع عظمتَي head/top",
    "أُعيد بناء الوجه والشعر هندسياً في src/game/dress.ts، مثبتاً على عظم الرأس",
  ],
};
fs.writeFileSync(out.replace(/\.glb$/, ".manifest.json"), JSON.stringify(manifest, null, 2));
console.log("\n" + JSON.stringify(manifest, null, 2));
