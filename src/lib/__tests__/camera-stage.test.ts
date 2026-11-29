import { describe, expect, it, vi } from "vitest";
// @ts-expect-error -- three ships no types; here it loads from the three devDependency, as the world's modules load it
import * as THREE from "three";
import { buildAvatar, eyeRoom, HEAD, SLACK } from "../../../public/world/avatar.js";
import { LEAST, nearest } from "../../../public/world/boom.js";
import { inset, outside, prism } from "../../../public/world/collide.js";
import { height, PLATFORM_REACH, STAGE, STAGE_COLUMN, STAGE_REACH, stageColumn } from "../../../public/world/ground.js";
import { confine, walkLimits } from "../../../public/world/modes.js";
import { buildStage } from "../../../public/world/stage.js";
import { type Avatar, DT, pace, stride, type Walker } from "./world-walks";

// The walk's camera at each era's stage, as main.js builds it: the walk kept to the era's reach round its stage (stage.js
// reachRound) and the camera to the column round that reach (ground.js stageColumn). camera.test.ts holds the camera's bars at the
// landmarks of seven shows and at the platform's reach; this holds them where the reach is each era's, roof's too, at the stage
// alone: no landmark and no tree, on the walks of camera.test.ts that go round the stage, at it and beside it, and its stands
// where the bear turns round at the stage's edge. Main's camera kept to the platform's column, 10.95 m round, while the walk
// stopped up to 2.7 m further out (ground.js stageColumn): here it went round the column at 12 to 16 of those 48 stands on a
// desktop and 17 to 23 on a phone, in every era, and at 15 to 29 % of the stops, over the bar's tenth; at the ballroom's stage
// at 16 and 23 of them, 20 % and 29 % of its stops. The column round each era's reach goes round at none of those stands, and at
// one of the 80 stops at the most.

// Whether the camera's chase has been handed the goal the bear's least pressed into a room, the stage's or a landmark's (avatar.js
// `chase`, boom.js goRound's `given`), in the frames since a test began to watch (`watch`); as camera.test.ts tells it.
const round = vi.hoisted(() => ({ on: false, given: false }));
vi.mock("../../../public/world/boom.js", async (original) => {
  const boom = await original<{ goRound: (p: { x: number; y: number; z: number }, ...args: unknown[]) => void }>();
  return {
    ...boom,
    goRound: (p: { x: number; y: number; z: number }, ...args: unknown[]) => {
      boom.goRound(p, ...args);
      if (round.on && args[7] !== null && args[7] !== undefined) round.given = true;
    },
  };
});
const watch = (on: boolean) => { round.on = on; round.given = false; };

// A show's date in each era, and no date, whose stage is the roof's (stage-reach.test.ts tries that these are every era's).
const DAYS: [string, string | undefined][] = [["roof", undefined], ["ballroom", "1969-04-17"], ["hall", "1973-03-30"], ["wall", "1974-07-19"], ["arena", "1986-07-04"], ["stadium", "1993-03-24"]];
// Each era's walk's reach round its stage as main.js has it, the walk's limits it keeps a walker to and the camera's column.
const ERAS = DAYS.map(([era, date]) => {
  const reach = buildStage(new THREE.Scene(), null, false, new THREE.MeshBasicMaterial(), { uC0: { value: null }, uC1: { value: null } }, date).reach as number[][];
  return { era, reach, limits: walkLimits([], () => [], 0, reach), column: stageColumn(reach) };
});
type Era = (typeof ERAS)[number];

type Walk = { name: string; start: Walker; frames: number; swings?: boolean; keys(f: number, walker: Walker): number[] };
const avatarOf = ({ column }: Era, phone: boolean) => buildAvatar(new THREE.Scene(), [], { phone, reduced: false, columns: [column] as never[] }) as unknown as Avatar;
const bareOf = (phone: boolean) => buildAvatar(new THREE.Scene(), [], { phone, reduced: false }) as unknown as Avatar;
const cameraOf = (phone: boolean) => new THREE.PerspectiveCamera(phone ? 75 : 60, phone ? 390 / 844 : 1440 / 900, 0.5, 900);
const WALK = 12, RUN = 1.6, TURN = 1.6;
const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// camera.test.ts's walks at the stage: round it at its reach and further out, both ways; sideways round it with the boom toward
// it; turning on the spot beside it; and straight at it, forwards and backwards. Each starts where its walk's limits put it.
function stageWalks(): Walk[] {
  const out: Walk[] = [], hold = (...keys: number[]) => () => keys, [sx, sz] = STAGE;
  for (const r of [STAGE_REACH + 0.05, STAGE_REACH + 4]) for (const way of [1, -1]) {
    const frames = Math.ceil((2 * Math.PI * r) / (WALK * DT));
    out.push({ name: `round the stage ${r.toFixed(0)} m out`, start: { x: sx + r, z: sz, heading: way > 0 ? 0 : Math.PI, pitch: 0 }, frames, swings: true, keys: hold(1, 0, (-way * WALK) / (TURN * r), 0, 0) });
    if (way > 0) out.push({ name: `sideways round the stage ${r.toFixed(0)} m out`, start: { x: sx + r, z: sz, heading: -Math.PI / 2, pitch: 0.3 }, frames, swings: true, keys: hold(0, 1, -WALK / (TURN * r), 0, 0) });
  }
  for (const r of [STAGE_REACH + 0.05, STAGE_REACH + 2, STAGE_REACH + 6]) for (let a = 0; a < 6; a++) {
    out.push({ name: `turning ${r.toFixed(0)} m from the stage, ${a}`, start: { x: sx + r * Math.cos(a + r), z: sz + r * Math.sin(a + r), heading: a, pitch: [0, 0.4, -0.4][a % 3] }, frames: 240, keys: hold(0, 0, a % 2 ? 1 : -1, 0, 0) });
  }
  for (let a = 0; a < 8; a++) {
    const at = (a * Math.PI) / 4 + 0.1, x = sx + 34 * Math.cos(at), z = sz + 34 * Math.sin(at), toStage = Math.atan2(x - sx, z - sz), [spd, run] = [[1, 0], [-1, 0], [-1, 1], [1, 1]][a % 4];
    out.push({ name: `${spd > 0 ? "at" : "backing at"} the stage, ${a}`, start: { x, z, heading: spd > 0 ? toStage : toStage + Math.PI, pitch: 0 }, frames: Math.ceil(30 / (WALK * (run ? RUN : 1) * DT)), keys: hold(spd, 0, 0, run, 0) });
  }
  return out;
}
// The stops: each of those walks cut off at a frame of its own, after which the bear stands still, as camera.test.ts cuts them;
// and the review's, of #194, at twelve places round the stage on the walk's limit: facing the stage, still for 120 frames; the turn
// key held for 90, which turns the bear round; and still. Turning either way, looking level and looking up.
function stopsOf(): Walk[] {
  const random = seeded(31), [sx, sz] = STAGE;
  const walks = stageWalks().map((walk) => ({ ...walk, frames: 20 + Math.floor(random() * Math.min(400, walk.frames - 20)) }));
  for (let a = 0; a < 12; a++) for (const turn of [1, -1]) for (const pitch of [0, 0.4]) {
    const x = sx + STAGE_REACH * Math.cos((a * Math.PI) / 6), z = sz + STAGE_REACH * Math.sin((a * Math.PI) / 6);
    walks.push({ name: `turning round at the stage's edge, place ${a}, ${turn > 0 ? "left" : "right"}, pitch ${pitch}`, start: { x, z, heading: Math.atan2(x - sx, z - sz), pitch }, frames: 210, keys: (f) => [0, 0, f >= 120 ? turn : 0, 0, 0] });
  }
  return walks;
}

// What stands between a point and the camera's rest, as camera.test.ts has it: the stage's room, the column's eye's room out from
// it all round and over its top, a centimetre short so that a place on its side is outside it; and the bear, a ball of the boom's
// least round its head.
function barriers({ column }: Era, camera: THREE.PerspectiveCamera) {
  const room = eyeRoom(camera) - 0.01, from = new THREE.Vector3(), way = new THREE.Vector3(), near = new THREE.Vector3();
  const stage = prism(column.x, column.z, inset(column.poly, -room), column.top + room);
  return (x: number, y: number, z: number, to: THREE.Vector3, head: THREE.Vector3) => {
    from.set(x, y, z);
    const far = from.distanceTo(to);
    if (far < 1e-6) return false;
    if (outside(stage.poly, x, z) < 0 && y < stage.top) return true;
    way.subVectors(to, from).divideScalar(far);
    if (nearest(from, way, [], [stage] as never[]) < far) return true;
    return near.copy(from).addScaledVector(way, Math.max(0, Math.min(far, way.dot(near.subVectors(head, from))))).distanceTo(head) < LEAST - 0.01;
  };
}

describe("the walk's camera at each era's stage", () => {
  it("keeps to a column that hugs each era's reach as the platform's column hugged the platform's: 5 cm inside it all round, convex, and round the platform's column", () => {
    for (const { era, reach, column } of ERAS) {
      expect([era, column.x, column.z, column.top]).toEqual([era, STAGE[0], STAGE[1], STAGE_COLUMN.top]);
      // Every corner of the column 5 cm inside the reach; and every corner of the reach 5 cm outside the column, and a little more
      // where the outline turns, by as much as its corners turn: 0.24 mm at the most.
      for (const [x, z] of column.poly) expect(outside(reach, x, z), era).toBeCloseTo(-0.05, 9);
      for (const [x, z] of reach) expect(outside(column.poly, x, z), era).toBeGreaterThanOrEqual(0.05 - 1e-9);
      for (const [x, z] of reach) expect(outside(column.poly, x, z), era).toBeLessThan(0.0503);
      // Convex and counter-clockwise, as collide.js's outlines are: every corner turns left.
      const n = column.poly.length;
      for (let i = 0; i < n; i++) {
        const [ax, az] = column.poly[i], [bx, bz] = column.poly[(i + 1) % n], [cx, cz] = column.poly[(i + 2) % n];
        expect((bx - ax) * (cz - az) - (bz - az) * (cx - ax), era).toBeGreaterThan(0);
      }
      // Round the platform's column, which every solid of the stage stands in (stage.test.ts), on every bearing.
      for (let deg = 0; deg < 360; deg += 1) {
        const a = (deg * Math.PI) / 180;
        expect(outside(column.poly, STAGE[0] + STAGE_COLUMN.r * Math.cos(a), STAGE[1] + STAGE_COLUMN.r * Math.sin(a)), era).toBeLessThanOrEqual(1e-9);
      }
    }
    // The platform's own reach gives the platform's column, to the 13 mm its 64 corners stand out from the circle.
    const platform = stageColumn(PLATFORM_REACH);
    expect(platform.poly).toHaveLength(64);
    for (const [x, z] of platform.poly) expect(Math.hypot(x - STAGE[0], z - STAGE[1]) - STAGE_COLUMN.r).toBeCloseTo(0.0132, 4);
  });

  // The walks above, every frame on both tiers of every era: 96,000 frames.
  it("never cuts at any era's stage: walking, running, backwards, sideways, round it and turning beside it, the camera moves no further in a frame than its swift pace or the same walk moves it with nothing in its way, and the eye is over the ground, out of the stage's column and no nearer the bear's head than the boom's least", { timeout: 30000 }, () => {
    const OVER = 0.05;
    for (const e of ERAS) for (const phone of [false, true]) {
      const at = `${e.era} on a ${phone ? "phone" : "desktop"}`, mine = avatarOf(e, phone), bare = bareOf(phone), camera = cameraOf(phone), other = cameraOf(phone);
      const was = new THREE.Vector3(), otherWas = new THREE.Vector3();
      let frames = 0, most = 0, mostAt = "", bareMost = 0, steadyMost = 0, steadyAt = "", low = 0, inColumn = 0, nearer = 0;
      for (const walk of stageWalks()) {
        const walker = { ...walk.start };
        confine(walker, e.limits);
        for (let f = 0; f < walk.frames; f++) {
          if (f > 0) stride(walker, walk.keys(f, walker), e.limits);
          mine.step(walker.x, walker.z, walker.heading, DT);
          mine.boom(camera, walker, DT, f === 0);
          if (walk.swings) bare.boom(other, walker, DT, f === 0);
          const { x, y, z } = camera.position, hy = height(walker.x, walker.z) + HEAD;
          if (f > 1) {
            const moved = camera.position.distanceTo(was);
            if (moved > most) { most = moved; mostAt = `${walk.name}, frame ${f}`; }
            if (walk.swings) bareMost = Math.max(bareMost, other.position.distanceTo(otherWas));
            else if (moved > steadyMost) { steadyMost = moved; steadyAt = `${walk.name}, frame ${f}`; }
          }
          was.copy(camera.position); otherWas.copy(other.position);
          if (y < height(x, z) + 1.2 - 1e-6) low += 1;
          if (outside(e.column.poly, x, z) < 0 && y < e.column.top) inColumn += 1;
          if (Math.hypot(x - walker.x, Math.max(0, y - hy), z - walker.z) < LEAST - 1e-6) nearer += 1;
          frames += 1;
        }
      }
      expect(frames, at).toBeGreaterThan(7500);
      expect(most, `${at}: ${mostAt}`).toBeLessThanOrEqual(Math.max(pace(phone), bareMost) + OVER);
      expect(steadyMost, `${at}: ${steadyAt}`).toBeLessThanOrEqual(pace(phone) + OVER);
      expect([low, inColumn, nearer], at).toEqual([0, 0, 0]);
    }
  });

  // How far the camera's distance to where it comes to rest may grow past the least it has been once the bear stands still, as
  // camera.test.ts has it: 5 cm, of which the camera's own rule allows SLACK.
  const TURN_BACK = 0.05;
  // The stops above on both tiers of every era, 80 a tier: 960 stands of five seconds, and the cut to each.
  it("comes to rest at every era's stage, and one way: after every stop it moves less than a centimetre a frame within three seconds, or four where it cranes, and rests where a cut would put it; its distance to there never grows by more than 5 cm past the least it has been but where the stage's room or the bear stands between, which it goes round at a tenth of the stops at the most; and it goes round at none of the stands where the bear turns round at the stage's edge", { timeout: 60000 }, () => {
    const STILL = 300, TAIL = 60, REST = 180, ROUND = 240;
    for (const e of ERAS) for (const phone of [false, true]) {
      const tier = `${e.era} on a ${phone ? "phone" : "desktop"}`, avatar = avatarOf(e, phone), cutter = avatarOf(e, phone), camera = cameraOf(phone), fresh = cameraOf(phone), between = barriers(e, camera);
      const was = new THREE.Vector3(), rest = new THREE.Vector3(), head = new THREE.Vector3(), places = new Float64Array(3 * STILL);
      let stops = 0, rounds = 0, most = 0;
      const turnsRound: string[] = [];
      for (const walk of stopsOf()) {
        const walker = { ...walk.start }, at = `${tier}: ${walk.name}, stopped at frame ${walk.frames}`;
        confine(walker, e.limits);
        let rested = 0, tail = 0;
        watch(false);
        for (let f = 0; f < walk.frames + STILL; f++) {
          if (f > 0 && f < walk.frames) stride(walker, walk.keys(f, walker), e.limits);
          if (f === walk.frames) watch(true);
          avatar.step(walker.x, walker.z, walker.heading, DT);
          avatar.boom(camera, walker, DT, f === 0);
          if (f >= walk.frames && camera.position.distanceTo(was) >= 0.01) rested = f - walk.frames + 1;
          if (f >= walk.frames + STILL - TAIL) tail += camera.position.distanceTo(was);
          if (f >= walk.frames) camera.position.toArray(places, 3 * (f - walk.frames));
          was.copy(camera.position);
        }
        const bar = round.given ? ROUND : REST;
        watch(false);
        cutter.step(walker.x, walker.z, walker.heading, 0);
        cutter.boom(fresh, walker, 0, true);
        expect(rested, at).toBeLessThanOrEqual(bar);
        expect(tail, at).toBeLessThan(0.001);
        expect(camera.position.distanceTo(fresh.position), at).toBeLessThan(SLACK + 0.05);
        // One way: how far its distance to its rest grew past the least it had been, in all, and leaving out what it grew in a
        // frame with something between it and its rest (camera.test.ts turnedBack).
        rest.copy(camera.position);
        head.set(walker.x, height(walker.x, walker.z) + HEAD, walker.z);
        let grew = 0, turned = 0, least = Infinity, kept = 0, keptLeast = Infinity, far0 = 0;
        for (let f = 0; f < STILL; f++) {
          const far = Math.hypot(places[3 * f] - rest.x, places[3 * f + 1] - rest.y, places[3 * f + 2] - rest.z), up = f > 0 ? far - far0 : 0;
          if (!(up > 0 && between(places[3 * f - 3], places[3 * f - 2], places[3 * f - 1], rest, head))) kept += up;
          least = Math.min(least, far); keptLeast = Math.min(keptLeast, kept);
          grew = Math.max(grew, far - least); turned = Math.max(turned, kept - keptLeast);
          far0 = far;
        }
        expect(turned, at).toBeLessThanOrEqual(TURN_BACK);
        most = Math.max(most, turned);
        if (grew > TURN_BACK) { rounds += 1; if (walk.name.startsWith("turning round")) turnsRound.push(`${walk.name}: ${grew.toFixed(2)} m`); }
        stops += 1;
      }
      expect(stops, tier).toBe(80);
      expect(most, tier).toBeLessThanOrEqual(SLACK + 0.005);
      expect(rounds / stops, tier).toBeLessThan(0.1);
      expect(turnsRound, tier).toEqual([]);
    }
  });
});
