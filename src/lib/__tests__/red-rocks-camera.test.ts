import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { buildAvatar } from "../../../public/world/avatar.js";
import { BEAR_GAP, slotDistance } from "../../../public/world/modes.js";
import { buildPath, buildWalkLine } from "../../../public/world/path.js";
import { cranePose } from "../../../public/world/pose.js";
import * as venue from "../../../public/world/red-rocks-world.js";

describe("Red Rocks ride camera", () => {
  it("keeps the desktop rider's feet in the settled frame above the terrace break", () => {
    const camera = new THREE.PerspectiveCamera(60, 1280 / 800, 0.5, 900);
    const avatar = buildAvatar(new THREE.Scene(), [], { phone: false, reduced: false, height: venue.ground });
    const line = buildWalkLine(buildPath(venue.pathOptions), 0, 4.5, 0);
    const bearD = 33;
    const count = 5;
    const d = slotDistance(bearD, count, BEAR_GAP);
    const visitor = line.at(d);
    const tangent = line.tangentAt(d);
    avatar.step(visitor.x, visitor.z, Math.atan2(tangent.x, tangent.z), 1 / 60);
    const deps = {
      bearD, count, gap: BEAR_GAP, line, height: venue.ground, confineCamera: venue.confineCamera,
    };
    const crane = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    cranePose(deps, bearD / 2.5, crane);
    camera.position.copy(crane.pos);

    // Apply the same corrections as a settled third-person desktop frame.
    if (venue.frameCrane) {
      venue.frameCrane(camera, crane.look, avatar.head);
      avatar.tilt(camera, crane.look, avatar.feet, -0.85, 0.45);
    }
    camera.lookAt(crane.look);
    camera.updateMatrixWorld();
    expect(avatar.report(camera, null).clear).toBe(true);
  });
});
