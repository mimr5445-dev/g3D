import * as THREE from "three";
import { makeToonMaterial } from "./toon";

/**
 * The source export is a naked 7.5k-tri mannequin: it has a `head` bone and a `top` bone, but
 * the mesh itself carries no face, no hair and no headwear — at follow distance that reads as a
 * bald mannequin, and it is the one thing that breaks the film look. `New Project.gltf` has no
 * textures and no second mesh to borrow from, so the face is rebuilt here as geometry, parented
 * to the head bone so it inherits the animation.
 *
 * Everything is placed in a frame derived from the *posed* head at load time (centroid + the
 * character's own facing), not from hand-guessed axis names — the export's node axes are not
 * aligned with the world.
 */

export type DressOptions = {
  fog: { density: number; color: THREE.Color };
  /** hair / cloth / skin palette so the face matches the costumed body */
  hair?: THREE.ColorRepresentation;
  eye?: THREE.ColorRepresentation;
  lash?: THREE.ColorRepresentation;
  mouth?: THREE.ColorRepresentation;
};

type Skinned = THREE.SkinnedMesh;

function findSkinned(root: THREE.Object3D): Skinned | null {
  let found: Skinned | null = null;
  root.traverse((object) => {
    const mesh = object as Skinned;
    if (!found && mesh.isSkinnedMesh) found = mesh;
  });
  return found;
}

/** Centroid of the vertices the head bone actually owns. */
function headCentre(mesh: Skinned, headIndex: number): THREE.Vector3 | null {
  const geometry = mesh.geometry;
  const index = geometry.getAttribute("skinIndex");
  const weight = geometry.getAttribute("skinWeight");
  const position = geometry.getAttribute("position");
  if (!index || !weight || !position) return null;
  const vertex = new THREE.Vector3();
  const centre = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < position.count; i += 1) {
    let share = 0;
    for (let slot = 0; slot < 4; slot += 1) {
      if (index.getComponent(i, slot) === headIndex) share += weight.getComponent(i, slot);
    }
    if (share < 0.5) continue;
    vertex.fromBufferAttribute(position as THREE.BufferAttribute, i);
    mesh.applyBoneTransform(i, vertex);
    centre.add(vertex.applyMatrix4(mesh.matrixWorld));
    count += 1;
  }
  if (!count) return null;
  return centre.multiplyScalar(1 / count);
}

function material(colour: THREE.ColorRepresentation, fog: DressOptions["fog"], shadeless = true) {
  return makeToonMaterial(
    { base: colour, shadow: new THREE.Color(colour).multiplyScalar(0.7), rim: 0xa8ddff },
    { shadeless, fogDensity: fog.density, fogColor: fog.color, rimStrength: 0.18 },
  );
}

function add(group: THREE.Object3D, geometry: THREE.BufferGeometry, colour: THREE.ColorRepresentation, fog: DressOptions["fog"]) {
  const mesh = new THREE.Mesh(geometry, material(colour, fog));
  mesh.frustumCulled = false;
  mesh.userData.dress = true;
  group.add(mesh);
  return mesh;
}

export function dressTraveller(root: THREE.Object3D, options: DressOptions) {
  const head = root.getObjectByName("head");
  const mesh = findSkinned(root);
  if (!head || !mesh) return false;

  root.updateMatrixWorld(true);
  mesh.skeleton.update();
  const headIndex = mesh.skeleton.bones.findIndex((bone) => bone.name === "head");
  const centre = headIndex >= 0 ? headCentre(mesh, headIndex) : null;
  if (!centre) return false;

  // The export faces its own +Z (the toe chain runs that way). Derive forward from the root
  // rather than a bone, so the frame is stable no matter what the head bone's rest rotation is.
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(up, forward).normalize();
  const basis = new THREE.Matrix4().makeBasis(right, up, forward).setPosition(centre);

  const frame = new THREE.Group();
  frame.name = "travellerFace";
  frame.matrixAutoUpdate = false;
  frame.matrix.copy(new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(basis));
  head.add(frame);

  const { fog } = options;
  const hair = options.hair ?? 0x14131a;
  const eye = options.eye ?? 0x2f7f88;
  const lash = options.lash ?? 0x0b0a10;
  const mouth = options.mouth ?? 0x7a3a33;

  // ---------------------------------------------------------------- hair mass
  // Cap on the crown only: a full shell at this radius would swallow the eyes, which sit at
  // z≈0.10 while the skull surface is at z≈0.11.
  const cap = add(frame, new THREE.SphereGeometry(0.1272, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.37), hair, fog);
  cap.position.set(0, 0.008, -0.006);
  cap.scale.set(1.02, 1.03, 1.04);

  // rear mass over the occiput, pushed back far enough to stay behind the ears
  const back = add(frame, new THREE.SphereGeometry(0.118, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.78), hair, fog);
  back.position.set(0, -0.002, -0.052);
  back.scale.set(1.02, 1.0, 0.82);

  // fringe: overlapping wedges pushed to the skin surface (z≈0.10) so they read as a hairline
  // instead of sinking into the skull.
  const fringeGeo = new THREE.ConeGeometry(0.034, 0.058, 5);
  const fringeLayout = [
    { x: -0.098, y: 0.036, z: 0.058, tilt: 0.62, length: 0.86 },
    { x: -0.07, y: 0.03, z: 0.084, tilt: 0.36, length: 1.0 },
    { x: -0.038, y: 0.028, z: 0.101, tilt: 0.14, length: 1.1 },
    { x: -0.004, y: 0.03, z: 0.107, tilt: 0.0, length: 1.16 },
    { x: 0.032, y: 0.027, z: 0.102, tilt: -0.16, length: 1.08 },
    { x: 0.064, y: 0.031, z: 0.086, tilt: -0.34, length: 0.98 },
    { x: 0.094, y: 0.037, z: 0.06, tilt: -0.6, length: 0.84 },
  ];
  for (const wedge of fringeLayout) {
    const spike = add(frame, fringeGeo, hair, fog);
    spike.position.set(wedge.x, wedge.y + 0.052, wedge.z);
    spike.scale.set(0.82, wedge.length * 0.86, 0.46);
    spike.rotation.set(Math.PI - 0.34, 0, wedge.tilt);
  }
  // sideburns: short wedges in front of the ears, tucked against the temples
  for (const side of [-1, 1]) {
    const lock = add(frame, new THREE.ConeGeometry(0.026, 0.062, 5), hair, fog);
    lock.position.set(side * 0.108, -0.008, 0.016);
    lock.scale.set(1, 1, 0.6);
    lock.rotation.set(Math.PI - 0.1, 0, side * 0.16);
  }

  // ------------------------------------------------------------------- face
  const white = 0xf4efe6;
  for (const side of [-1, 1]) {
    const eyeWhite = add(frame, new THREE.SphereGeometry(0.026, 14, 12), white, fog);
    eyeWhite.position.set(side * 0.047, 0.004, 0.082);
    eyeWhite.scale.set(1.05, 0.86, 0.34);

    const iris = add(frame, new THREE.SphereGeometry(0.0172, 14, 12), eye, fog);
    iris.position.set(side * 0.047, 0.0, 0.09);
    iris.scale.set(0.94, 1.22, 0.26);

    const pupil = add(frame, new THREE.SphereGeometry(0.0074, 10, 10), lash, fog);
    pupil.position.set(side * 0.047, -0.001, 0.0955);
    pupil.scale.set(1, 1.32, 0.2);

    // upper lash line: the single strongest anime cue
    const lid = add(frame, new THREE.BoxGeometry(0.058, 0.0095, 0.006), lash, fog);
    lid.position.set(side * 0.047, 0.0172, 0.0895);
    lid.rotation.z = side * 0.14;

    const brow = add(frame, new THREE.BoxGeometry(0.05, 0.0075, 0.0055), hair, fog);
    brow.position.set(side * 0.051, 0.048, 0.086);
    brow.rotation.z = side * -0.2;
  }

  // nose: a single soft wedge, no nostrils at this scale
  const nose = add(frame, new THREE.ConeGeometry(0.014, 0.03, 4), 0xc9a189, fog);
  nose.position.set(0, -0.022, 0.097);
  nose.rotation.set(Math.PI / 2, 0, 0);
  nose.scale.set(1, 1, 0.55);

  // mouth: a short soft line, not a bar — width reads as expression at this scale
  const lips = add(frame, new THREE.BoxGeometry(0.021, 0.005, 0.0045), mouth, fog);
  lips.position.set(0, -0.06, 0.093);
  const lipTilt = add(frame, new THREE.BoxGeometry(0.009, 0.004, 0.004), mouth, fog);
  lipTilt.position.set(0.013, -0.0605, 0.0922);
  lipTilt.rotation.z = -0.28;
  const lipTilt2 = add(frame, new THREE.BoxGeometry(0.009, 0.004, 0.004), mouth, fog);
  lipTilt2.position.set(-0.013, -0.0605, 0.0922);
  lipTilt2.rotation.z = 0.28;

  return true;
}
