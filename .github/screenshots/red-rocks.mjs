import { RED_ROCKS_ENTRY, redRocksPoint, redRocksWalks } from "../../public/world/red-rocks-layout.js";

export function redRocksWalkPoses() {
  const poses = [RED_ROCKS_ENTRY];
  for (const side of [-37, -32, -24, 0, 24, 32, 37]) {
    for (const depth of [5, 17, 26, 37, 48, 59, 71, 83, 88]) {
      const { x, z } = redRocksPoint(side, depth);
      if (!redRocksWalks(x, z, 0.5)) continue;
      for (let step = 0; step < 6; step++) {
        poses.push({ x, z, heading: step * Math.PI / 3, pitch: step % 2 ? 0.1 : -0.2 });
      }
    }
  }
  return poses;
}
