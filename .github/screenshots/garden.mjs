import { GARDEN, GARDEN_ENTRY, gardenPoint, gardenWalks } from "../../public/world/garden-layout.js";

export function gardenWalkPoses() {
  const { floorRadius, concourseStart, walkRadius, rampAngle, rampHalfWidth } = GARDEN;
  const poses = [GARDEN_ENTRY];
  const add = (side, depth) => {
    const p = gardenPoint(side, depth);
    if (gardenWalks(p.x, p.z, 0.6)) {
      for (let k = 0; k < 6; k++) poses.push({ ...p, heading: k * Math.PI / 3, pitch: k % 2 === 0 ? 0.15 : -0.15 });
    }
  };
  for (let side = -40; side <= 40; side += 20) {
    for (let depth = -40; depth <= 40; depth += 20) add(side, depth);
  }
  for (const r of [floorRadius + 2, (floorRadius + concourseStart) / 2, concourseStart - 2]) {
    for (const sign of [-1, 1]) {
      for (const a of [rampAngle - rampHalfWidth / 2, rampAngle, rampAngle + rampHalfWidth / 2]) {
        add(sign * r * Math.sin(a), r * Math.cos(a));
      }
    }
  }
  for (const r of [concourseStart + 1.6, walkRadius - 1.6]) {
    for (let a = rampAngle; a < 2 * Math.PI - rampAngle + 0.01; a += 0.25) {
      add(r * Math.sin(a), r * Math.cos(a));
    }
  }
  return poses;
}
