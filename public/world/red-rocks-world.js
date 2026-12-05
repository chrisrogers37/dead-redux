import { FACING, STAGE } from "./ground.js";
import {
  confineRedRocks, redRocksCoordinates, redRocksHeight, redRocksPoint, redRocksWalks,
  RED_ROCKS, RED_ROCKS_ENTRY, RED_ROCKS_LOOP, RED_ROCKS_PINS,
} from "./red-rocks-layout.js";
import { buildRedRocksStage } from "./red-rocks-stage.js";
import { buildVenueMarkers } from "./venue-markers.js";

export { RED_ROCKS_ENTRY as entry, redRocksHeight as ground };
export { frameCrane } from "./pose.js";
export { buildRedRocksTerrain as buildRoom } from "./red-rocks-terrain.js";

export const pathOptions = { points: RED_ROCKS_LOOP, ground: redRocksHeight, pins: RED_ROCKS_PINS, aim: 0 };
export const stageOptions = { indoor: false, profile: buildRedRocksStage, ground: redRocksHeight, rigScale: 1 };
export const boundary = { fits: redRocksWalks, confine: confineRedRocks };

const local = { side: 0, depth: 0 };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function crowdFloor(x, z) {
  const { side, depth } = redRocksCoordinates(x, z, local);
  return Math.abs(side) < RED_ROCKS.treadHalfWidth - 1.5 && depth > 12 && depth < 82;
}

export function keepCameraInRoom(point, room = 1.2) {
  const { walkHalfWidth, walkFront, walkBack } = RED_ROCKS;
  const { side, depth } = redRocksCoordinates(point.x, point.z, local);
  redRocksPoint(clamp(side, -walkHalfWidth + room, walkHalfWidth - room),
    clamp(depth, walkFront + room, walkBack - room), point);
}

export function ceiling() {
  return Infinity;
}

export function confineCamera(point) {
  keepCameraInRoom(point);
  point.y = Math.max(point.y, redRocksHeight(point.x, point.z) + 1.5);
}

function facingStage(side, depth, pitch) {
  const point = redRocksPoint(side, depth);
  return { ...point, heading: Math.atan2(point.x - STAGE[0], point.z - STAGE[1]), pitch };
}

export const poses = {
  "red-rocks-entry": RED_ROCKS_ENTRY,
  "red-rocks-floor": facingStage(4, 22, -0.02),
  "red-rocks-aisle": facingStage(-35, 57, -0.20),
  "red-rocks-overlook": facingStage(0, 90, -0.28),
};

function placeMarker(point, halfWidth, halfDepth) {
  const { side, depth } = redRocksCoordinates(point.x, point.z, local);
  const { treadHalfWidth, aisleInside, walkHalfWidth, rowStart, rowDepth, rowCount, riserDepth } = RED_ROCKS;
  const rowEnd = rowStart + rowDepth * rowCount;
  // Keep each plaque on one plane: a level tread or an aisle's constant grade.
  const treadEdge = treadHalfWidth - halfWidth, rampEdge = aisleInside + halfWidth;
  const onTread = Math.abs(side) <= (treadEdge + rampEdge) / 2;
  const across = onTread ? Math.min(Math.abs(side), treadEdge)
    : clamp(Math.abs(side), rampEdge, walkHalfWidth - halfWidth);
  let along = depth;
  if (depth < rowStart) along = Math.min(depth, rowStart - halfDepth);
  else if (depth >= rowEnd) along = Math.max(depth, rowEnd + halfDepth);
  else if (onTread) {
    const row = Math.floor((depth - rowStart) / rowDepth);
    const start = rowStart + row * rowDepth;
    along = clamp(depth, start + halfDepth, start + rowDepth - riserDepth - halfDepth);
  } else along = clamp(depth, rowStart + halfDepth, rowEnd - halfDepth);
  // The titles read from the uphill side, looking toward the stage.
  return {
    ...redRocksPoint(Math.sign(side) * across, along),
    tangent: { x: -Math.sin(FACING), z: -Math.cos(FACING) },
  };
}

const markerStyle = {
  place: placeMarker,
  ground: redRocksHeight,
  fits: redRocksWalks,
  name: "red-rocks-setlist",
  palette: { base: "#53362e", rim: "#d8a46f" },
};

export function buildMarkers(scene, path, landmarkU, tracks) {
  return buildVenueMarkers(scene, path, landmarkU, tracks, markerStyle);
}
