import { describe, expect, it } from "vitest";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import { buildAvatar, HEAD, swift } from "../../../public/world/avatar.js";
import { BEAR_GAP, slotDistance } from "../../../public/world/modes.js";
import { buildPath, buildWalkLine } from "../../../public/world/path.js";
import { cranePose, postPose, ridePose } from "../../../public/world/pose.js";
import { winterlandCoordinates, winterlandPoint, winterlandWalks } from "../../../public/world/winterland-layout.js";
import * as venue from "../../../public/world/winterland-world.js";

describe("Winterland cameras and walk", () => {
  it("keeps the visitor clear of rails and connected across both ramp landings", () => {
    const boundary = venue.boundary;
    for (const sign of [-1, 1]) {
      for (const [side, depth] of [[20.2, 50], [28.9, 50], [14, 61.1], [16.9, 50]]) {
        const p = winterlandPoint(sign * side, depth);
        expect(boundary.fits(p.x, p.z), `walk near rail at ${side}, ${depth}`).toBe(false);
        boundary.confine(p);
        expect(boundary.fits(p.x, p.z)).toBe(true);
        expect(winterlandWalks(p.x, p.z, 1.8)).toBe(true);
        const confined = winterlandCoordinates(p.x, p.z);
        expect(Math.hypot(confined.side - sign * side, confined.depth - depth)).toBeLessThan(2);
      }
      for (let side = 0; side <= 24.5; side += 0.1) {
        for (const depth of [39, 66]) {
          const p = winterlandPoint(sign * side, depth);
          expect(boundary.fits(p.x, p.z)).toBe(true);
        }
      }
      for (let depth = 39; depth <= 66; depth += 0.1) {
        const p = winterlandPoint(sign * 24.5, depth);
        expect(boundary.fits(p.x, p.z)).toBe(true);
        expect(winterlandWalks(p.x, p.z, 1.8)).toBe(true);
      }
    }
  });

  it.each([[false, 13, 69], [true, 14, 50]])(
    "keeps the actual walk boom continuous (phone=%s, side=%s, depth=%s)", (phone, side, depth) => {
      const dt = 1 / 60;
      const camera = new THREE.PerspectiveCamera(phone ? 75 : 60, phone ? 390 / 844 : 16 / 9, 0.5, 200);
      const avatar = buildAvatar(new THREE.Scene(), [], {
        phone, reduced: false, slide: venue.keepCameraInRoom, ceiling: venue.ceiling,
        height: venue.ground, cameraGround: venue.cameraGround,
      });
      const walker = { ...winterlandPoint(side, depth), heading: 0, pitch: 0.8 };
      avatar.step(walker.x, walker.z, walker.heading, dt);
      const previous = new THREE.Vector3();
      let peak = 0;
      for (let i = 0; i <= Math.ceil(2 * Math.PI / (1.6 * dt)); i++) {
        walker.heading = 1.6 * i * dt;
        avatar.boom(camera, walker, dt, i === 0);
        venue.confineCamera(camera.position);
        if (i) peak = Math.max(peak, camera.position.distanceTo(previous));
        previous.copy(camera.position);
      }
      expect(peak).toBeLessThan(swift(phone) * dt + 0.15);
    },
  );

  it("keeps the rear bear in a settled phone crane and preserves the post's own yaw", () => {
    const camera = new THREE.PerspectiveCamera(75, 390 / 844, 0.5, 200);
    const line = buildWalkLine(buildPath(venue.pathOptions), 0, 4.5, 0);
    const deps = { third: true, phone: true, bearD: 86.25, count: 3, gap: BEAR_GAP,
      line, height: venue.ground, cameraGround: venue.cameraGround, keepInView: () => 0, confineCamera: venue.confineCamera };
    const visitor = line.at(slotDistance(deps.bearD, deps.count, deps.gap));
    const head = new THREE.Vector3(visitor.x, visitor.y + HEAD, visitor.z);
    const crane = cranePose(deps, deps.bearD / 2.5);
    camera.position.set(crane.pos.x, crane.pos.y, crane.pos.z);
    venue.frameCrane(camera, crane.look, head);
    camera.lookAt(crane.look.x, crane.look.y, crane.look.z);
    camera.updateMatrixWorld();
    expect(Math.abs(head.clone().project(camera).x)).toBeLessThan(0.8);

    const post = postPose(deps, 2.964, 0.6);
    expect(ridePose(post, crane, 0)).toBe(post);
    const direction = ({ pos, look }: typeof post) =>
      new THREE.Vector3(look.x - pos.x, look.y - pos.y, look.z - pos.z).normalize();
    expect(direction(post).angleTo(direction(ridePose(post, crane, 0.000001)))).toBeLessThan(0.001);
  });
});
