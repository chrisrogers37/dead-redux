import { AISLE_STEP, bowlPose, coliseumWalks, ENTRY } from "../../public/world/coliseum-layout.js";

export function coliseumWalkPoses() {
  const poses = [ENTRY];
  for (const angle of [-2 * AISLE_STEP, -AISLE_STEP, 0, AISLE_STEP, 2 * AISLE_STEP]) {
    for (const radius of [0.25, 0.76, 1.04, 1.175, 1.275, 1.445, 1.625]) {
      const towardStage = bowlPose(radius, angle, 0, 0, -0.12);
      if (!coliseumWalks(towardStage.x, towardStage.z)) continue;
      poses.push(towardStage, { ...towardStage, heading: towardStage.heading + Math.PI, pitch: 0.12 });
    }
  }
  return poses;
}
