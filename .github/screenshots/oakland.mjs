import { ENTRY, oaklandPose, oaklandWalks } from "../../public/world/oakland-layout.js";

export function oaklandWalkPoses() {
  const poses = [ENTRY];
  for (const side of [-23.5, -10, 0, 10, 23.5]) {
    for (const depth of [17, 29, 42, 52, 61]) {
      for (const [targetSide, targetDepth, pitch] of [[0, -8, 0.22], [-29, 40, 0.05], [0, 69, -0.1]]) {
        const pose = oaklandPose(side, depth, targetSide, targetDepth, pitch);
        if (oaklandWalks(pose.x, pose.z)) poses.push(pose);
      }
    }
  }
  return poses;
}
