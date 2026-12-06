import { MathUtils } from "three";
import { STAGE } from "./ground.js";
import { buildOaklandRoom, buildOaklandStage } from "./oakland-interior.js";
import {
  confineOakland, ENTRY, LOOP, oaklandCoordinates, oaklandHeight, oaklandPoint,
  oaklandPose, oaklandWalks, PINS, rampHeight, roofHeight, ROOM,
} from "./oakland-layout.js";
import { keepOuts } from "./seats.js";
import { buildVenueMarkers } from "./venue-markers.js";

export { buildOaklandRoom as buildRoom, ENTRY as entry, oaklandHeight as ground };
export { frameCrane } from "./pose.js";

export const pathOptions = { points: LOOP, ground: oaklandHeight, pins: PINS, aim: 0 };
export const stageOptions = { indoor: true, ground: oaklandHeight, profile: buildOaklandStage };
export const boundary = { fits: oaklandWalks, confine: confineOakland };

export const poses = {
  "oakland-entry": ENTRY,
  "oakland-floor": oaklandPose(-7, 36, 0, 0, 0.17),
  "oakland-ramp": oaklandPose(23.5, 42, -11, 34, 0.02),
  "oakland-balcony": oaklandPose(9, 60, -3, 10, 0.01),
};

const local = { side: 0, depth: 0 };
const clamp = MathUtils.clamp;

export function cameraGround(x, z) {
  const { side, depth } = oaklandCoordinates(x, z, local);
  const raised = rampHeight(depth);
  const ramp = MathUtils.smoothstep(Math.abs(side), ROOM.rampIn - 5, ROOM.rampIn - 1);
  const rear = MathUtils.smoothstep(depth, ROOM.rampTop - 8, ROOM.rampTop - 1);
  return ROOM.floor + (raised - ROOM.floor) * Math.max(ramp, rear);
}

export function keepCameraInRoom(point, margin = 1.2) {
  const { side, depth } = oaklandCoordinates(point.x, point.z, local);
  oaklandPoint(clamp(side, -ROOM.half + margin, ROOM.half - margin),
    clamp(depth, ROOM.front + margin, ROOM.back - margin), point);
}

export function ceiling(x, _y, z, margin = 1.2) {
  const { side } = oaklandCoordinates(x, z, local);
  // The curved lower truss chord is below the pitched roof deck.
  return roofHeight(side) - 3.7 - margin;
}

export function confineCamera(point) {
  keepCameraInRoom(point);
  point.y = clamp(point.y, cameraGround(point.x, point.z) + 1.5, ceiling(point.x, point.y, point.z));
}

export function buildMarkers(scene, path, landmarkU, tracks) {
  return buildVenueMarkers(scene, path, landmarkU, tracks, {
    ground: oaklandHeight, fits: oaklandWalks, name: "oakland-setlist",
    palette: { base: "#303f3d", rim: "#d8aa71" },
  });
}

// Open general admission in two loose banks. Leave a cross aisle well
// back from the stage and keep both ramp approaches free.
export function placeCrowd(around, seed, count) {
  const keeps = keepOuts(around, Infinity);
  let state = (seed + 1) >>> 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const people = [];
  for (const sign of [-1, 1]) {
    for (let depth = 12; depth < 51; depth += 1.85) {
      for (let side = 3.8; side < 18; side += 1.8) {
        if (Math.abs(depth - 31) < 2.8) continue;
        const { x, z } = oaklandPoint(sign * (side + 0.38 * (random() - 0.5)), depth + 0.38 * (random() - 0.5));
        if (keeps.some(([kx, kz, d]) => Math.hypot(x - kx, z - kz) < d)) continue;
        const dx = STAGE[0] - x, dz = STAGE[1] - z;
        people.push({ x, z, r: Math.hypot(dx, dz), face: Math.atan2(dx, dz),
          sit: depth > 43 && random() < 0.24, blanket: -1, group: people.length, order: random() });
      }
    }
  }
  return people.sort((a, b) => a.order - b.order).slice(0, count);
}
