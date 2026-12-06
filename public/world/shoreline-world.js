import { STAGE } from "./ground.js";
import { keepOuts } from "./seats.js";
import { buildShorelineStage } from "./shoreline-scenery.js";
import { buildVenueMarkers } from "./venue-markers.js";
import {
  AISLE_HALF, BANKS, SHORELINE_ENTRY, SHORELINE_LOOP, SHORELINE_PINS, WALK_ANGLE, WALK_BACK,
  aisleDistance, confineShoreline, facingShoreline, shorelineCoordinates, shorelineHeight,
  shorelinePolar, shorelineWalks,
} from "./shoreline-layout.js";

export { SHORELINE_ENTRY as entry, shorelineHeight as ground };
export { frameCrane } from "./pose.js";
export { buildShorelineRoom as buildRoom } from "./shoreline-scenery.js";

export const pathOptions = { points: SHORELINE_LOOP, ground: shorelineHeight, pins: SHORELINE_PINS, aim: 0 };
export const stageOptions = { profile: buildShorelineStage, ground: shorelineHeight, rigScale: 0.46 };
export const boundary = { fits: shorelineWalks, confine: confineShoreline };

export const poses = {
  "shoreline-lawn": SHORELINE_ENTRY,
  "shoreline-bowl": facingShoreline(45, 0, 0.17),
  "shoreline-wing": facingShoreline(27, 0.57, 0.21),
};

export function confineCamera(point) {
  const { radius, angle } = shorelineCoordinates(point.x, point.z);
  if (radius > WALK_BACK + 12 || Math.abs(angle) > WALK_ANGLE + 0.06) {
    Object.assign(point, shorelinePolar(Math.min(radius, WALK_BACK + 12),
      Math.max(-WALK_ANGLE - 0.06, Math.min(WALK_ANGLE + 0.06, angle))));
  }
  point.y = Math.max(point.y, shorelineHeight(point.x, point.z) + 1.5);
}

export function buildMarkers(scene, path, landmarkU, tracks) {
  return buildVenueMarkers(scene, path, landmarkU, tracks, {
    ground: shorelineHeight, fits: shorelineWalks, name: "shoreline-setlist",
    palette: { base: "#343e42", rim: "#e1bd8c" },
  });
}

// Separate ordered rows under the roof from the looser lawn gathering. Mixing
// the areas by seed keeps people visible in all three at every quality tier.
export function placeCrowd(around, seed, count) {
  let state = (seed + 1) >>> 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }

  const people = [];
  const keeps = keepOuts(around, Infinity);

  function add(radius, angle, lawn) {
    const { x, z } = shorelinePolar(radius, angle);
    if (keeps.some(([kx, kz, d]) => Math.hypot(x - kx, z - kz) < d)) return;
    const dx = STAGE[0] - x, dz = STAGE[1] - z;
    people.push({
      x, z, r: Math.hypot(dx, dz), face: Math.atan2(dx, dz),
      sit: lawn && random() < 0.25, blanket: -1, group: people.length, order: random(),
    });
  }

  for (const [front, back] of BANKS) {
    for (let radius = front + 1.0; radius < back - 1.4; radius += 2.5) {
      for (let angle = -1.07; angle <= 1.07; angle += 2.25 / radius) {
        if (aisleDistance(radius, angle) > AISLE_HALF + 1) add(radius, angle, false);
      }
    }
  }
  for (let radius = 72; radius < 109; radius += 3.75) {
    for (let angle = -0.92; angle < 0.92; angle += 4.8 / radius) {
      if (Math.abs(angle) * radius < 4.5 || random() > 0.54) continue;
      add(radius + random() - 0.5, angle + (random() - 0.5) / radius, true);
    }
  }
  return people.sort((a, b) => a.order - b.order).slice(0, count);
}
