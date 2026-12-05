import { MathUtils } from "three";
import { STAGE } from "./ground.js";
import { buildVenueMarkers } from "./venue-markers.js";
import { buildWinterlandInterior } from "./winterland-interior.js";
import {
  confineWinterlandWalker, winterlandCoordinates, winterlandHeight, winterlandPoint, winterlandWalkerFits, winterlandWalks,
  WINTERLAND, WINTERLAND_ENTRY, WINTERLAND_LOOP, WINTERLAND_PINS,
} from "./winterland-layout.js";
import { buildWinterlandStage } from "./winterland-stage.js";

export { frameCrane } from "./pose.js";
export { WINTERLAND_ENTRY as entry, winterlandHeight as ground };

export function buildRoom(scene, quality) {
  return { shade: buildWinterlandInterior(scene, quality) };
}
export const pathOptions = { points: WINTERLAND_LOOP, ground: winterlandHeight, pins: WINTERLAND_PINS, aim: 0 };
export const stageOptions = { indoor: true, profile: buildWinterlandStage, ground: winterlandHeight, rigScale: 0.27 };
export const boundary = { fits: winterlandWalkerFits, confine: confineWinterlandWalker };

export function crowdFloor(x, z) {
  const { side, depth } = winterlandCoordinates(x, z);
  return Math.abs(side) > 3.45 && Math.abs(side) < 18 && depth > 13.8 && depth < 41;
}

const aimPoint = { side: 0, depth: 0 };
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function keepCameraInRoom(p, room = 1.2) {
  const { wallHalfWidth, wallFront, wallBack } = WINTERLAND;
  const { side, depth } = winterlandCoordinates(p.x, p.z, aimPoint);
  winterlandPoint(clamp(side, -wallHalfWidth + room, wallHalfWidth - room),
    clamp(depth, wallFront + room, wallBack - room), p);
}

// Bring the boom over the seats, fascia and inside rail before its eye reaches them.
export function cameraGround(x, z) {
  const { floorY, galleryY, aisleStart, galleryStart, floorBack, aisleInside } = WINTERLAND;
  const { side, depth } = winterlandCoordinates(x, z, aimPoint);
  const balcony = MathUtils.smoothstep(depth, floorBack - 9, galleryStart - 1.5);
  const aisle = clamp((depth - aisleStart) / (galleryStart - aisleStart), 0, 1);
  const sideShare = MathUtils.smoothstep(Math.abs(side), aisleInside - 5, aisleInside - 1.5);
  return floorY + (galleryY - floorY) * Math.max(balcony, aisle * sideShare);
}

export function ceiling(_x, _y, _z, room = 1.2) {
  return WINTERLAND.roofY - 2.6 - room;
}

export function confineCamera(p) {
  keepCameraInRoom(p);
  p.y = clamp(p.y, cameraGround(p.x, p.z) + 1.5, ceiling(p.x, p.y, p.z));
}

function facingStage(side, depth, pitch) {
  const point = winterlandPoint(side, depth);
  return { ...point, heading: Math.atan2(point.x - STAGE[0], point.z - STAGE[1]), pitch };
}

export const poses = {
  "winterland-entry": WINTERLAND_ENTRY,
  "winterland-floor": facingStage(5, 26, 0.08),
  "winterland-gallery": facingStage(0, 67, -0.1),
};

const markerStyle = {
  ground: winterlandHeight,
  fits: winterlandWalks,
  name: "winterland-setlist",
  palette: { base: "#342833", rim: "#c79d6c" },
};

export function buildMarkers(scene, path, landmarkU, tracks) {
  return buildVenueMarkers(scene, path, landmarkU, tracks, markerStyle);
}
