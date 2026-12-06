import { AISLES, SHORELINE_ENTRY, facingShoreline, shorelineWalks } from "../../public/world/shoreline-layout.js";

export function shorelineWalkPoses() {
  const poses = [SHORELINE_ENTRY];
  for (const radius of [25, 33, 45, 55, 66, 79, 100, 116]) {
    for (const angle of AISLES) {
      const point = facingShoreline(radius, angle, -0.12);
      if (!shorelineWalks(point.x, point.z, 0.5)) continue;
      for (let step = 0; step < 6; step++) {
        poses.push({ ...point, heading: step * Math.PI / 3, pitch: step % 2 ? 0.15 : -0.2 });
      }
    }
  }
  return poses;
}
