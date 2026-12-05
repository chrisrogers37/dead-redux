import { WINTERLAND_ENTRY, winterlandPoint, winterlandWalks } from "../../public/world/winterland-layout.js";

export function winterlandWalkPoses() {
  const poses = [WINTERLAND_ENTRY];
  for (const side of [-25, -22, -12, 0, 12, 22, 25]) {
    for (const depth of [5, 17, 29, 41, 45, 52, 59, 66, 71]) {
      const { x, z } = winterlandPoint(side, depth);
      if (!winterlandWalks(x, z, 0.5)) continue;
      for (let step = 0; step < 6; step++) {
        poses.push({ x, z, heading: step * Math.PI / 3, pitch: step % 2 ? 0.1 : -0.2 });
      }
    }
  }
  return poses;
}
