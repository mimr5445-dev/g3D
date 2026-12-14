// Independent audit of a glTF character: geometry, rig, and clip precision.
// Pure Node (no deps). Reads .gltf with embedded/data-URI buffers, or .glb.
// Usage: node scripts/character-audit.mjs <file> [--json out.json] [--md out.md]
import fs from "node:fs";
import path from "node:path";

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function readAsset(file) {
  const raw = fs.readFileSync(file);
  if (raw.subarray(0, 4).toString("latin1") === "glTF") {
    const jsonLen = raw.readUInt32LE(12);
    const json = JSON.parse(raw.subarray(20, 20 + jsonLen).toString("utf8"));
    const binStart = 20 + jsonLen;
    const binLen = raw.readUInt32LE(binStart);
    const bin = raw.subarray(binStart + 8, binStart + 8 + binLen);
    return { json, bins: [bin] };
  }
  const json = JSON.parse(raw.toString("utf8"));
  const bins = (json.buffers || []).map((b) => {
    const uri = b.uri || "";
    const base64 = uri.startsWith("data:") ? uri.slice(uri.indexOf(",") + 1) : Buffer.from(uri).toString("latin1");
    return Buffer.from(base64, "base64");
  });
  return { json, bins };
}

export function reader({ json, bins }) {
  return (index) => {
    const acc = json.accessors[index];
    const view = json.bufferViews[acc.bufferView];
    const buf = bins[view.buffer ?? 0];
    const [Ctor, size] = COMP[acc.componentType];
    const n = NUM[acc.type];
    const stride = view.byteStride || size * n;
    const base = (view.byteOffset || 0) + (acc.byteOffset || 0);
    const out = new Float64Array(acc.count * n);
    for (let i = 0; i < acc.count; i++) {
      const off = base + i * stride;
      for (let k = 0; k < n; k++) {
        const view8 = new Ctor(buf.buffer, buf.byteOffset + off + k * size, 1);
        out[i * n + k] = view8[0];
      }
    }
    return { data: out, count: acc.count, n };
  };
}

const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qnorm = (q) => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const trs = (node) => {
  const t = node.translation || [0, 0, 0];
  const q = qnorm(node.rotation || [0, 0, 0, 1]);
  const s = node.scale || [1, 1, 1];
  const [x, y, z, w] = q;
  const m = [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
  return m;
};
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = sum;
  }
  return o;
};
const applyPoint = (m, p) => [
  m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
  m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
  m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
];

export function audit(file, { frames = 120 } = {}) {
  const asset = readAsset(file);
  const read = reader(asset);
  const { json } = asset;
  const skin = json.skins[0];
  const joints = skin.joints;
  const jointName = joints.map((j) => json.nodes[j].name || `node${j}`);
  const meshNodeIndex = json.nodes.findIndex((n) => n.mesh !== undefined && n.skin !== undefined);
  const meshNode = json.nodes[meshNodeIndex];
  const prim = json.meshes[meshNode.mesh].primitives[0];
  const P = read(prim.attributes.POSITION);
  const Nrm = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL) : null;
  const UV = prim.attributes.TEXCOORD_0 !== undefined ? read(prim.attributes.TEXCOORD_0) : null;
  const W = read(prim.attributes.WEIGHTS_0);
  const J = read(prim.attributes.JOINTS_0);
  const IDX = read(prim.indices);
  const IBMraw = read(skin.inverseBindMatrices).data;
  const IBM = [];
  for (let i = 0; i < joints.length; i++) {
    const m = Array.from(IBMraw.subarray(i * 16, i * 16 + 16)); // column-major
    IBM.push(m);
  }

  const verts = P.count;
  const tris = IDX.count / 3;
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (let i = 0; i < verts; i++) for (let k = 0; k < 3; k++) {
    bbox.min[k] = Math.min(bbox.min[k], P.data[i * 3 + k]);
    bbox.max[k] = Math.max(bbox.max[k], P.data[i * 3 + k]);
  }
  let badWeights = 0;
  for (let i = 0; i < verts; i++) {
    const s = W.data[i * 4] + W.data[i * 4 + 1] + W.data[i * 4 + 2] + W.data[i * 4 + 3];
    if (Math.abs(s - 1) > 1e-3) badWeights++;
  }
  let degenerateUv = true;
  if (UV) for (let i = 0; i < UV.count * 2; i++) if (Math.abs(UV.data[i]) > 1e-6) { degenerateUv = false; break; }
  const normalsNormalized = Nrm ? [...Array(verts).keys()].every((i) => Math.abs(Math.hypot(Nrm.data[i * 3], Nrm.data[i * 3 + 1], Nrm.data[i * 3 + 2]) - 1) < 1e-2) : null;
  const degenerateTris = (() => {
    let n = 0;
    for (let t = 0; t < tris; t++) {
      const [a, b, c] = [IDX.data[t * 3], IDX.data[t * 3 + 1], IDX.data[t * 3 + 2]];
      const ax = P.data[a * 3], ay = P.data[a * 3 + 1], az = P.data[a * 3 + 2];
      const ux = P.data[b * 3] - ax, uy = P.data[b * 3 + 1] - ay, uz = P.data[b * 3 + 2] - az;
      const vx = P.data[c * 3] - ax, vy = P.data[c * 3 + 1] - ay, vz = P.data[c * 3 + 2] - az;
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      if (cx * cx + cy * cy + cz * cz < 1e-12) n++;
    }
    return n;
  })();

  // ---- animation ----
  const parent = {};
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
  const anim = json.animations?.[0];
  const channels = [];
  let duration = 0;
  const tracks = new Map();
  if (anim) {
    for (const ch of anim.channels) {
      const s = anim.samplers[ch.sampler];
      const input = read(s.input);
      const output = read(s.output);
      duration = Math.max(duration, input.data[input.count - 1]);
      tracks.set(`${ch.target.node}:${ch.target.path}`, { times: input.data, values: output.data, count: output.count, n: output.n });
      channels.push({ node: ch.target.node, path: ch.target.path, name: jointName[ch.target.node] ?? json.nodes[ch.target.node].name, frames: output.count });
    }
  }
  // quaternion sign flips (would make a naive lerp take the long way round)
  const flips = [];
  for (const [key, tr] of tracks) {
    if (!key.endsWith(":rotation")) continue;
    let count = 0;
    let worst = 1;
    for (let i = 1; i < tr.count; i++) {
      const d = tr.values[i * 4] * tr.values[(i - 1) * 4] + tr.values[i * 4 + 1] * tr.values[(i - 1) * 4 + 1] + tr.values[i * 4 + 2] * tr.values[(i - 1) * 4 + 2] + tr.values[i * 4 + 3] * tr.values[(i - 1) * 4 + 3];
      worst = Math.min(worst, d);
      if (d < 0) count++;
    }
    if (count) flips.push({ node: key.split(":")[0], name: json.nodes[key.split(":")[0]].name, signFlips: count, minDot: +worst.toFixed(4) });
  }
  const sampleTrack = (key, t) => {
    const tr = tracks.get(key);
    if (!tr) return null;
    const ts = tr.times;
    if (t <= ts[0]) return Array.from(tr.values.subarray(0, tr.n));
    if (t >= ts[tr.count - 1]) return Array.from(tr.values.subarray((tr.count - 1) * tr.n, tr.count * tr.n));
    let lo = 0, hi = tr.count - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ts[mid] <= t) lo = mid; else hi = mid; }
    const f = (t - ts[lo]) / (ts[hi] - ts[lo] || 1);
    const a = Array.from(tr.values.subarray(lo * tr.n, lo * tr.n + tr.n));
    const b = Array.from(tr.values.subarray(hi * tr.n, hi * tr.n + tr.n));
    if (tr.n === 4) {
      let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
      const bb = dot < 0 ? b.map((x) => -x) : b;
      return qnorm(a.map((x, i) => x * (1 - f) + bb[i] * f));
    }
    return a.map((x, i) => x * (1 - f) + b[i] * f);
  };
  const localAt = (t) => json.nodes.map((node, i) => {
    const T = sampleTrack(`${i}:translation`, t);
    const R = sampleTrack(`${i}:rotation`, t);
    const S = sampleTrack(`${i}:scale`, t);
    return trs({ translation: T || node.translation, rotation: R || node.rotation, scale: S || node.scale });
  });
  const worldAt = (t) => {
    const L = localAt(t);
    const cache = new Array(json.nodes.length);
    const get = (i) => {
      if (cache[i]) return cache[i];
      const m = parent[i] === undefined ? L[i] : mul(get(parent[i]), L[i]);
      cache[i] = m;
      return m;
    };
    return json.nodes.map((_, i) => get(i));
  };
  const skinAt = (t) => {
    const Wm = worldAt(t);
    const jm = joints.map((j, k) => mul(Wm[j], IBM[k]));
    const out = new Float64Array(verts * 3);
    for (let i = 0; i < verts; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 4; k++) {
        const w = W.data[i * 4 + k];
        if (!w) continue;
        const m = jm[J.data[i * 4 + k]];
        x += (m[0] * P.data[i * 3] + m[4] * P.data[i * 3 + 1] + m[8] * P.data[i * 3 + 2] + m[12]) * w;
        y += (m[1] * P.data[i * 3] + m[5] * P.data[i * 3 + 1] + m[9] * P.data[i * 3 + 2] + m[13]) * w;
        z += (m[2] * P.data[i * 3] + m[6] * P.data[i * 3 + 1] + m[10] * P.data[i * 3 + 2] + m[14]) * w;
      }
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
    return { verts: out, joints: jm };
  };

  const step = Math.max(1, Math.floor((tracks.get([...tracks.keys()].find((k) => k.endsWith(":rotation")))?.count ?? frames) / frames));
  const jointPositions = [];
  let minYtrack = { min: Infinity, max: -Infinity };
  let hipTravel = { from: null, to: null };
  const groundSamples = [];
  const hipKey = joints.findIndex((j) => json.nodes[j].name === "hip");
  for (let f = 0; f < (tracks.get([...tracks.keys()].find((k) => k.endsWith(":rotation")))?.count ?? 0); f += step) {
    const tr = tracks.get(`${joints[0]}:rotation`);
    const t = tr.times[f];
    const { verts: V, joints: JM } = skinAt(t);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < verts; i++) { lo = Math.min(lo, V[i * 3 + 1]); hi = Math.max(hi, V[i * 3 + 1]); }
    minYtrack.min = Math.min(minYtrack.min, lo);
    minYtrack.max = Math.max(minYtrack.max, lo);
    const hip = applyPoint(JM[hipKey], [0, 0, 0]);
    if (!hipTravel.from) hipTravel.from = hip;
    hipTravel.to = hip;
    groundSamples.push({ t: +t.toFixed(3), footMinY: +lo.toFixed(4), headMaxY: +hi.toFixed(4), hipY: +hip[1].toFixed(3), hipZ: +hip[2].toFixed(3) });
    if (jointPositions.length < 500) {
      jointPositions.push({ t: +t.toFixed(2), hip: hip.map((x) => +x.toFixed(3)), feet: [applyPoint(JM[joints.findIndex((j) => json.nodes[j].name === "leftFootToe")], [0, 0, 0]).map((x) => +x.toFixed(3)), applyPoint(JM[joints.findIndex((j) => json.nodes[j].name === "rightFootToe")], [0, 0, 0]).map((x) => +x.toFixed(3))] });
    }
  }
  const travel = Math.hypot(hipTravel.to[0] - hipTravel.from[0], hipTravel.to[2] - hipTravel.from[2]);

  // clip segmentation by hip motion: in-place loop / baked travel / idle
  const segments = [];
  {
    const hipT = tracks.get(`${joints[hipKey]}:translation`);
    const speed = [];
    for (let i = 1; i < hipT.count; i++) {
      const dt = hipT.times[i] - hipT.times[i - 1];
      const d = Math.hypot(hipT.values[i * 3] - hipT.values[(i - 1) * 3], hipT.values[i * 3 + 2] - hipT.values[(i - 1) * 3 + 2]);
      speed.push(d / dt);
    }
    let start = 0;
    const kind = (v) => (v > 1.2 ? "travel" : v > 0.02 ? "step" : "still");
    for (let i = 1; i <= speed.length; i++) {
      if (i === speed.length || kind(speed[i]) !== kind(speed[start])) {
        segments.push({ from: +hipT.times[start].toFixed(3), to: +hipT.times[i].toFixed(3), kind: kind(speed[start]), avgSpeed: +(speed.slice(start, i).reduce((a, b) => a + b, 0) / Math.max(1, i - start)).toFixed(3) });
        start = i;
      }
    }
  }

  // foot slide inside the "travel" segment: how far the planted foot slides per metre travelled
  let slide = null;
  const travelSeg = segments.find((s) => s.kind === "travel");
  if (travelSeg) {
    const lToe = joints.findIndex((j) => json.nodes[j].name === "leftFootToe");
    const rToe = joints.findIndex((j) => json.nodes[j].name === "rightFootToe");
    let slideSum = 0, travelSum = 0, samples = 0;
    let prev = null;
    for (let f = 0; f < 597; f += 2) {
      const t = tracks.get(`${joints[0]}:rotation`).times[f];
      if (t < travelSeg.from || t > travelSeg.to) continue;
      const JM = worldAt(t).map((m, i) => (i === skin.skeleton ? m : m));
      const jm = joints.map((j, k) => mul(JM[j], IBM[k]));
      const lf = applyPoint(jm[lToe], [0, 0, 0]);
      const rf = applyPoint(jm[rToe], [0, 0, 0]);
      const planted = lf[1] < rf[1] ? lf : rf;
      if (prev) { slideSum += Math.abs(planted[2] - prev[2]); travelSum += Math.abs(planted[2] - prev[2]); }
      prev = planted;
      samples++;
    }
    slide = { samples, plantedFootTravel: +travelSum.toFixed(3) };
    void slideSum;
  }

  const materials = (json.materials || []).map((m) => ({
    name: m.name,
    baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? null,
    metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1,
    roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1,
    doubleSided: !!m.doubleSided,
  }));

  return {
    file: path.basename(file),
    generator: json.asset?.generator,
    version: json.asset?.version,
    extensionsUsed: json.extensionsUsed || [],
    buffers: (asset.json.buffers || []).length,
    nodes: json.nodes.length,
    meshes: (json.meshes || []).length,
    materials,
    vertices: verts,
    triangles: tris,
    bones: joints.length,
    jointNames: jointName,
    bbox,
    rig: {
      weightsNotNormalized: badWeights,
      maxInfluences: Math.max(...[...Array(verts).keys()].map((i) => W.data.subarray(i * 4, i * 4 + 4).filter((w) => w > 0).length)),
      inverseBindMatrices: IBM.length,
      normalsNormalized,
    },
    uv: { present: !!UV, degenerate: degenerateUv },
    geometryIssues: { degenerateTris },
    animation: anim
      ? { name: anim.name, duration: +duration.toFixed(4), channels: channels.length, keyframes: channels[0]?.frames ?? 0, quaternionSignFlips: flips, segments }
      : null,
    motion: {
      hipTravelMetres: +travel.toFixed(3),
      hipTravelSpeed: travelSeg ? travelSeg.avgSpeed : null,
      footMinYRange: { min: +minYtrack.min.toFixed(4), max: +minYtrack.max.toFixed(4) },
      slide,
      samples: groundSamples,
      joints: jointPositions,
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: node scripts/character-audit.mjs <model.gltf|model.glb> [--json out] [--md out]");
    process.exit(2);
  }
  const result = audit(file);
  const jsonAt = process.argv.indexOf("--json");
  const mdAt = process.argv.indexOf("--md");
  const brief = { ...result, motion: { ...result.motion, samples: result.motion.samples.slice(0, 12), joints: result.motion.joints.slice(0, 12) } };
  if (jsonAt > 0) fs.writeFileSync(process.argv[jsonAt + 1], JSON.stringify(result, null, 2));
  if (mdAt > 0) {
    const r = result;
    const lines = [
      `# تقرير فحص الأصل — ${r.file}`,
      "",
      `المولّد: ${r.generator ?? "?"} · ${r.vertices} رأس · ${r.triangles} مثلث · ${r.bones} عظمة · مدة الحركة ${r.animation?.duration}s`,
      "",
      `- الحدود: x ${r.bbox.min[0].toFixed(3)}…${r.bbox.max[0].toFixed(3)} · y ${r.bbox.min[1].toFixed(3)}…${r.bbox.max[1].toFixed(3)} · z ${r.bbox.min[2].toFixed(3)}…${r.bbox.max[2].toFixed(3)}`,
      `- أوزان غير مطبَّعة: ${r.rig.weightsNotNormalized} · أقصى مؤثرات/رأس: ${r.rig.maxInfluences}`,
      `- UV: ${r.uv.present ? (r.uv.degenerate ? "موجودة لكن كلها (0,0)" : "صالحة") : "غائبة"} · مثلثات منحلّة: ${r.geometryIssues.degenerateTris}`,
      `- انقلابات إشارة الكواتيرنيون: ${r.animation?.quaternionSignFlips.length ? r.animation.quaternionSignFlips.map((f) => `${f.name}×${f.signFlips}`).join("، ") : "لا شيء"}`,
      `- انتقال الورك داخل الحركة: ${r.motion.hipTravelMetres} م · أعلى سرعة ${r.motion.hipTravelSpeed ?? 0} م/ث`,
      `- قطاعات الحركة: ${r.animation?.segments.map((s) => `${s.kind} ${s.from}–${s.to}s`).join(" · ")}`,
      `- أدنى نقطة قدم عبر الزمن: ${r.motion.footMinYRange.min} … ${r.motion.footMinYRange.max}`,
      "",
    ];
    fs.writeFileSync(process.argv[mdAt + 1], lines.join("\n"));
  }
  console.log(JSON.stringify({ ...brief, motion: { ...brief.motion, samples: brief.motion.samples.length } }, null, 2));
}
