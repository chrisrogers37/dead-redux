import * as THREE from "three";
import { buildGardenInterior, GARDEN_GALLERY, gardenRoofHeight } from "./garden-interior.js";
import { confineGarden, GARDEN, GARDEN_ENTRY, GARDEN_LOOP, GARDEN_PINS, gardenCoordinates, gardenHeight, gardenPoint, gardenWalkerFits, gardenWalks } from "./garden-layout.js";
import { STAGE } from "./ground.js";
import { rigShare } from "./pose.js";

export { buildGardenInterior as buildRoom, GARDEN_ENTRY as entry, gardenHeight as ground };
export const pathOptions = { points: GARDEN_LOOP, ground: gardenHeight, pins: GARDEN_PINS, aim: 0 };
export const stageOptions = { indoor: true, ground: gardenHeight, ceiling: gardenRoofHeight };
export const boundary = { fits: gardenWalkerFits, confine: confineGarden };

export function crowdFloor(x, z) {
  const { side, depth } = gardenCoordinates(x, z);
  return Math.abs(side) > 3.6 && Math.hypot(side, depth) < GARDEN.floorRadius - 7;
}

export function keepCameraInRoom(p, room = 1.2) {
  const dx = p.x - GARDEN.center.x, dz = p.z - GARDEN.center.z;
  const d = Math.hypot(dx, dz), limit = GARDEN.walkRadius + 1 - room;
  if (d > limit) {
    p.x = GARDEN.center.x + dx * limit / d;
    p.z = GARDEN.center.z + dz * limit / d;
  }
}

export function ceiling(x, _y, z, room) {
  const { side, depth } = gardenCoordinates(x, z);
  const gallery = GARDEN_GALLERY;
  // Lower the camera on its approach so it has full clearance before reaching the fascia.
  const radial = THREE.MathUtils.smoothstep(Math.hypot(side, depth), gallery.innerRadius - 6.6, gallery.innerRadius - 0.6);
  const angular = THREE.MathUtils.smoothstep(Math.abs(Math.atan2(side, depth)), gallery.stageVoid - 0.12, gallery.stageVoid - 0.02);
  return THREE.MathUtils.lerp(GARDEN.ceilingY - 3, gallery.undersideY - 0.95, radial * angular) - room;
}

export function confineCamera(p) {
  keepCameraInRoom(p);
  p.y = Math.min(ceiling(p.x, p.y, p.z, 1.2), Math.max(p.y, gardenHeight(p.x, p.z) + 1.6));
}

// A tight turn in the bowl can leave the visitor behind the phone's narrow side edge.
export function framePhoneRide(camera, look, head, lean) {
  const { x, z } = camera.position;
  const dx = look.x - x, dz = look.z - z;
  const heading = Math.atan2(dx, dz);
  const bearHeading = Math.atan2(head.x - x, head.z - z);
  const delta = Math.atan2(Math.sin(heading - bearHeading), Math.cos(heading - bearHeading));
  const limit = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) * 0.55;
  const beyond = delta - THREE.MathUtils.clamp(delta, -limit, limit);
  if (!beyond) return;
  // Ease into the correction during the first half of settling, while the follow view is still close.
  const corrected = heading - beyond * rigShare(Math.min(1, lean * 2));
  const distance = Math.hypot(dx, dz);
  look.x = x + Math.sin(corrected) * distance;
  look.z = z + Math.cos(corrected) * distance;
}

function facingStage(side, depth, pitch) {
  const p = gardenPoint(side, depth);
  return { ...p, heading: Math.atan2(p.x - STAGE[0], p.z - STAGE[1]), pitch };
}

export const poses = {
  "garden-entry": GARDEN_ENTRY,
  "garden-floor": facingStage(6, 1, 0.07),
  "garden-roof": facingStage(-12, -16, 0.4),
  "garden-concourse": facingStage(2, -68, 0.1),
};

const MARK_WIDTH = 3.4, MARK_DEPTH = 1.55;
const COLUMNS = 4, TILE_WIDTH = 192, TILE_HEIGHT = 88;

function printTrack(ctx, title, index) {
  const x = (index % COLUMNS) * TILE_WIDTH, y = Math.floor(index / COLUMNS) * TILE_HEIGHT;
  ctx.fillStyle = "#2d2826";
  ctx.fillRect(x, y, TILE_WIDTH, TILE_HEIGHT);
  ctx.strokeStyle = "#cfaf72";
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 6, y + 6, TILE_WIDTH - 12, TILE_HEIGHT - 12);
  ctx.fillStyle = "#dfb17b";
  ctx.font = "bold 30px serif";
  ctx.textAlign = "center";
  const motif = /drums/i.test(title) ? "◉" : /space|star|moon/i.test(title) ? "✦" : /rose|sugar|scarlet/i.test(title) ? "✿" : /railroad|jack|train/i.test(title) ? "◇" : "☼";
  ctx.fillText(motif, x + TILE_WIDTH / 2, y + 42);
  ctx.fillStyle = "#fff1d5";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(title, x + TILE_WIDTH / 2, y + 67, TILE_WIDTH - 24);
}

export function buildMarkers(scene, path, landmarkU, tracks) {
  if (!tracks.length) return { landmarks: [], cue() {} };
  const canvas = document.createElement("canvas");
  canvas.width = TILE_WIDTH * COLUMNS;
  const rows = Math.ceil(tracks.length / COLUMNS);
  canvas.height = rows * TILE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { landmarks: [], cue() {} };

  const positions = [], uvs = [], colors = [], indices = [];
  const landmarks = tracks.map(({ title }, index) => {
    const u = landmarkU[index], p = path.at(u), t = path.tangentAt(u);
    const rightX = -t.z, rightZ = t.x;
    const room = (side) => gardenWalks(p.x + side * rightX, p.z + side * rightZ, MARK_WIDTH / 2);
    const side = [4, -4, 2, -2, 0].find(room) ?? 0;
    const x = p.x + side * rightX, z = p.z + side * rightZ;
    const group = new THREE.Group();
    group.position.set(x, gardenHeight(x, z), z);
    group.userData.reach = MARK_WIDTH / 2;
    printTrack(ctx, title, index);
    for (const [across, along] of [[-1, 1], [-1, -1], [1, -1], [1, 1]]) {
      const px = x + across * rightX * MARK_WIDTH / 2 + along * t.x * MARK_DEPTH / 2;
      const pz = z + across * rightZ * MARK_WIDTH / 2 + along * t.z * MARK_DEPTH / 2;
      positions.push(px, gardenHeight(px, pz) + 0.13, pz);
      uvs.push(((index % COLUMNS) + (across > 0 ? 1 : 0)) / COLUMNS,
        1 - (Math.floor(index / COLUMNS) + (along > 0 ? 0 : 1)) / rows);
      colors.push(0.63, 0.58, 0.51);
    }
    const v = 4 * index;
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    return group;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  const tint = new THREE.Float32BufferAttribute(colors, 3);
  tint.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("color", tint);
  geometry.setIndex(indices);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "garden-setlist";
  scene.add(mesh);

  let active = -1;
  function cue(index) {
    if (index === active) return;
    for (let k = 0; k < 4; k++) {
      if (active >= 0) tint.setXYZ(active * 4 + k, 0.63, 0.58, 0.51);
      tint.setXYZ(index * 4 + k, 1, 0.92, 0.76);
    }
    tint.needsUpdate = true;
    active = index;
  }
  return { landmarks, cue };
}
