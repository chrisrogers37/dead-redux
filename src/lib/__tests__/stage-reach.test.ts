import { describe, expect, it, vi } from "vitest";
// @ts-expect-error -- three ships no types; here it loads from the three devDependency, as the world's modules load it
import * as THREE from "three";
import { BEAR_REACH, buildAvatar, reachOver } from "../../../public/world/avatar.js";
import { SNOUT } from "../../../public/world/bears.js";
import { hull, outside } from "../../../public/world/collide.js";
import { BOUND, FACING, height, PLATFORM_REACH, STAGE, STAGE_COLUMN, STAGE_REACH } from "../../../public/world/ground.js";
import { confine, fits, walkLimits } from "../../../public/world/modes.js";
import { buildStage, reachRound, STAGES, stageOn } from "../../../public/world/stage.js";
import { crossings, DT, within } from "./world-walks";

// The walk keeps the visitor's bear out of the stage (stage.js reachRound, modes.js walkLimits): its centre out of an outline round
// the platform and its era's parts, by how far the bear reaches at the heights each part stands (avatar.js BEAR_REACH). Here, the
// bear as the walk poses it, and each era's stage as buildStage builds it: no corner of the bear comes into any of the stage's
// solids and no edge of it through any of its parts, from any stand on the reach, facing any way, standing, walking, running or
// stopping; and a walk at the stage stops on the reach and slides along it. The parts tried are the stage's still parts, those
// merged into its one still mesh, the platform among them: what reachRound reaches round. The band, the rig and the PA's lights
// are not, there or here. The stands on the reach and the walks up to it are tried with the desktop's bear alone; the bear's reach
// (avatar.js BEAR_REACH) is held to both tiers' bears, with motion and without (the first test).

type Attr = { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number };
type Geo = { getAttribute(name: string): Attr; index: { count: number; getX(i: number): number } | null };

// The still parts of the stage last built, as stage.js made them before landmarks.js merged them into the one still mesh (mergeStill):
// each its own mesh, the platform first, in the frame of the group they stood in.
type Part = { geometry: Geo; matrix: THREE.Matrix4; updateMatrix(): void };
const unmerged = vi.hoisted(() => ({ parts: [] as Part[] }));
vi.mock("../../../public/world/landmarks.js", async (original) => {
  const landmarks = await original<{ mergeStill: (group: { children: Part[] }, keep?: unknown[]) => void }>();
  return { ...landmarks, mergeStill: (group: { children: Part[] }, keep?: unknown[]) => { unmerged.parts = [...group.children]; landmarks.mergeStill(group, keep); } };
});

// A show's date in each era of STAGES, and no date, whose stage is the roof's.
const DAYS: [string, string | undefined][] = [["roof", undefined], ["ballroom", "1969-04-17"], ["hall", "1973-03-30"], ["wall", "1974-07-19"], ["arena", "1986-07-04"], ["stadium", "1993-03-24"]];

// A part as the test tries it: its triangles in the world's frame, nine numbers each; its box; and whether it is a solid, a skin
// with every edge shared by an even number of its triangles (keyed to 0.1 mm, -0 as 0), as against an open one, a cloth's.
type Solid = { tris: Float64Array; min: number[]; max: number[]; closed: boolean; foot: number[][] };
function solidOf(geometry: Geo, matrix: THREE.Matrix4): Solid {
  const at = geometry.getAttribute("position"), index = geometry.index, n = index ? index.count : at.count, v = new THREE.Vector3();
  const tris = new Float64Array(3 * n), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const k = index ? index.getX(i) : i;
    v.set(at.getX(k), at.getY(k), at.getZ(k)).applyMatrix4(matrix);
    [v.x, v.y, v.z].forEach((c: number, j: number) => { tris[3 * i + j] = c; min[j] = Math.min(min[j], c); max[j] = Math.max(max[j], c); });
  }
  const key = (o: number) => [0, 1, 2].map((j) => (Math.round(tris[o + j] * 1e4) / 1e4 + 0).toFixed(4)).join(","), edges = new Map<string, number>();
  for (let o = 0; o < tris.length; o += 9) {
    const ks = [key(o), key(o + 3), key(o + 6)];
    if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
    for (let e = 0; e < 3; e++) { const [a, b] = [ks[e], ks[(e + 1) % 3]].sort(), k = `${a}|${b}`; edges.set(k, (edges.get(k) ?? 0) + 1); }
  }
  const foot = hull(Array.from({ length: n }, (_, i) => [tris[3 * i], tris[3 * i + 2]]));
  return { tris, min, max, closed: [...edges.values()].every((count) => count % 2 === 0), foot };
}

// The stage as main.js builds it for a show on `date`: the walk's reach round it, and its still parts.
function stageOf(date?: string) {
  unmerged.parts = [];
  const scene = new THREE.Scene();
  const built = buildStage(scene, null, false, new THREE.MeshBasicMaterial(), { uC0: { value: null }, uC1: { value: null } }, date);
  scene.updateMatrixWorld(true);
  // The parts stood in the still mesh's group, which holds the merged mesh now.
  let into: { matrixWorld: THREE.Matrix4 } | null = null;
  built.group.traverse((o: { isMesh?: boolean; material?: { vertexColors?: boolean }; parent: { matrixWorld: THREE.Matrix4 } }) => { if (o.isMesh && o.material?.vertexColors && o.material !== built.band.material) into = o.parent; });
  const parts = unmerged.parts.map((p) => { p.updateMatrix(); return solidOf(p.geometry, new THREE.Matrix4().multiplyMatrices(into!.matrixWorld, p.matrix)); });
  return { reach: built.reach as number[][], parts };
}

// The way from the stage's centre at a bearing round it, in rad: 0 along its facing, to the crowd; positive to the stage's left
// as the crowd sees it, which is the stage's own +x.
const wayAt = (bearing: number) => {
  const lx = Math.sin(bearing), lz = Math.cos(bearing);
  return [lx * Math.cos(FACING) + lz * Math.sin(FACING), -lx * Math.sin(FACING) + lz * Math.cos(FACING)];
};
// How far from the stage's centre, at a bearing, a convex outline round it stands.
function reachAt(outline: number[][], bearing: number) {
  const [dx, dz] = wayAt(bearing);
  let most = 0;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length], ex = bx - ax, ez = bz - az, ox = ax - STAGE[0], oz = az - STAGE[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (ox * ez - oz * ex) / den, u = (ox * dz - oz * dx) / den;
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) most = Math.max(most, t);
  }
  return most;
}

// The visitor's bear, as avatar.js builds it: its corners, each once, and the edges of its triangles between them.
type BearMesh = { isMesh?: boolean; matrixWorld: THREE.Matrix4; geometry: Geo };
type Avatar = { g: { updateMatrixWorld(force: boolean): void; traverse(see: (o: BearMesh) => void): void }; step(x: number, z: number, heading: number, dt: number): void };
function bearOf(phone: boolean, reduced = false) {
  const avatar = buildAvatar(new THREE.Scene(), [], { phone, reduced }) as unknown as Avatar, meshes: BearMesh[] = [];
  avatar.g.traverse((o) => { if (o.isMesh) meshes.push(o); });
  // Each mesh's corners by where they stand in it: a corner its triangles share is one corner.
  const ids: Int32Array[] = [], first: [number, number][] = [], edges = new Set<number>();
  for (const [m, mesh] of meshes.entries()) {
    const at = mesh.geometry.getAttribute("position"), seen = new Map<string, number>(), id = new Int32Array(at.count);
    for (let i = 0; i < at.count; i++) {
      const key = `${at.getX(i).toFixed(5)},${at.getY(i).toFixed(5)},${at.getZ(i).toFixed(5)}`;
      if (!seen.has(key)) { seen.set(key, first.length); first.push([m, i]); }
      id[i] = seen.get(key)!;
    }
    ids.push(id);
    const index = mesh.geometry.index, n = index ? index.count : at.count, corner = (i: number) => id[index ? index.getX(i) : i];
    for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e++) {
      const a = corner(t + e), b = corner(t + ((e + 1) % 3));
      if (a !== b) edges.add(Math.min(a, b) * 65536 + Math.max(a, b));
    }
  }
  const count = first.length, pairs = Int32Array.from([...edges].flatMap((k) => [Math.floor(k / 65536), k % 65536]));
  // Where its corners stand now, as offsets from its feet: (x, y, z) a corner.
  const v = new THREE.Vector3();
  const offsets = (x: number, z: number) => {
    avatar.g.updateMatrixWorld(true);
    const out = new Float64Array(3 * count), y = height(x, z);
    first.forEach(([m, i], c) => {
      v.fromBufferAttribute(meshes[m].geometry.getAttribute("position"), i).applyMatrix4(meshes[m].matrixWorld);
      out[3 * c] = v.x - x; out[3 * c + 1] = v.y - y; out[3 * c + 2] = v.z - z;
    });
    return out;
  };
  return { avatar, count, pairs, offsets };
}
type Bear = ReturnType<typeof bearOf>;

// The bear's poses, facing a heading of 0 (-z), as offsets from its feet: standing; walking at the walk's pace, 12 m/s, and running at
// 19.2 m/s, each through a stride, eight times; and stopping from a walk, five times as it eases out of it.
function posesOf(bear: Bear) {
  const poses: Pose[] = [], { avatar } = bear;
  let z = 0;
  avatar.step(0, z, 0, DT); avatar.step(0, z, 0, DT);
  poses.push(poseOf(bear, bear.offsets(0, z)));
  for (const [speed, every] of [[12, 4], [19.2, 3]]) {
    for (let f = 0; f < 120 + 8 * every; f++) {
      z -= speed * DT;
      avatar.step(0, z, 0, DT);
      if (f >= 120 && (f - 120) % every === 0) poses.push(poseOf(bear, bear.offsets(0, z)));
    }
  }
  for (let f = 0; f < 120; f++) { z -= 12 * DT; avatar.step(0, z, 0, DT); }
  for (let f = 1; f <= 22; f++) { avatar.step(0, z, 0, DT); if ([2, 5, 9, 14, 22].includes(f)) poses.push(poseOf(bear, bear.offsets(0, z))); }
  return poses;
}

// A pose of the bear, as offsets from its feet facing a heading of 0 (-z): its corners `at`; how far each stands from its centre seen
// from above, which no heading changes; and, `sorted`, its corners furthest first and its edges by their further end, furthest first.
// A pose tried once is not sorted, which would take longer than trying it.
type Pose = { at: Float64Array; r: Float64Array; order: Int32Array; edges: Int32Array; edgeR: Float64Array; sorted: boolean };
function poseOf(bear: Bear, at: Float64Array, sorted = true): Pose {
  const { count, pairs } = bear, r = new Float64Array(count);
  for (let c = 0; c < count; c++) r[c] = Math.hypot(at[3 * c], at[3 * c + 2]);
  const order = Int32Array.from({ length: count }, (_, c) => c), byEnd = Int32Array.from({ length: pairs.length / 2 }, (_, e) => e);
  const end = (e: number) => Math.max(r[pairs[2 * e]], r[pairs[2 * e + 1]]);
  if (sorted) { order.sort((a, b) => r[b] - r[a]); byEnd.sort((e, f) => end(f) - end(e)); }
  const edges = new Int32Array(pairs.length), edgeR = new Float64Array(byEnd.length);
  byEnd.forEach((e, i) => { edges[2 * i] = pairs[2 * e]; edges[2 * i + 1] = pairs[2 * e + 1]; edgeR[i] = end(e); });
  return { at, r, order, edges, edgeR, sorted };
}

// The parts within NEAR m of a stand (x, z), seen from above, each with how far its outline from above stands from there. A corner
// of the bear in a part is over the part's outline, so at least that far from the bear's centre; and so is a point of an edge through
// its skin, and so the further end of that edge. The bear's corners and edges nearer its centre than that are not tried.
const NEAR = 3.2;
const partsNear = (parts: Solid[], x: number, z: number) => parts.map((s) => ({ s, d: Math.max(0, outside(s.foot, x, z)) })).filter(({ d }) => d < NEAR);

// What of the bear, posed at a stand (x, z) and facing `heading`, is in the stage's parts `near`: each corner inside a solid, and
// each edge that passes through a part's skin, a solid's or a cloth's. Tells the first few in `into`. Where it places the bear's
// corners is kept from try to try, each corner marked with the try that placed it.
let placed = new Float64Array(0), placedBy = new Int32Array(0), tries = 0;
function intrusions(pose: Pose, x: number, z: number, heading: number, near: { s: Solid; d: number }[], into: string[], name: string) {
  const c = Math.cos(heading), sn = Math.sin(heading), y = height(x, z), { at, r, order, edges, edgeR, sorted } = pose;
  if (placedBy.length < r.length) { placed = new Float64Array(3 * r.length); placedBy = new Int32Array(r.length); }
  const now = ++tries;
  const place = (k: number) => {
    if (placedBy[k] === now) return;
    placedBy[k] = now;
    placed[3 * k] = x + at[3 * k] * c + at[3 * k + 2] * sn; placed[3 * k + 1] = y + at[3 * k + 1]; placed[3 * k + 2] = z - at[3 * k] * sn + at[3 * k + 2] * c;
  };
  let found = 0;
  const tell = (what: string, k: number) => { found += 1; if (into.length < 5) into.push(`${name}: ${what} at ${[0, 1, 2].map((j) => placed[3 * k + j].toFixed(2))}`); };
  for (const { s, d } of near) {
    const { min, max, foot } = s;
    // The part's outline from above and its heights, as a box in the bear's own frame: a corner in the part, or a point of an edge
    // through its skin, stands in it.
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [fx, fz] of foot) {
      const lx = (fx - x) * c - (fz - z) * sn, lz = (fx - x) * sn + (fz - z) * c;
      x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); z0 = Math.min(z0, lz); z1 = Math.max(z1, lz);
    }
    const y0 = min[1] - y, y1 = max[1] - y;
    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      if (r[k] < d - 1e-9) { if (sorted) break; continue; }
      if (at[3 * k] < x0 || at[3 * k] > x1 || at[3 * k + 2] < z0 || at[3 * k + 2] > z1 || at[3 * k + 1] < y0 || at[3 * k + 1] > y1) continue;
      place(k);
      const px = placed[3 * k], py = placed[3 * k + 1], pz = placed[3 * k + 2];
      if (s.closed && px >= min[0] && px <= max[0] && py >= min[1] && py <= max[1] && pz >= min[2] && pz <= max[2] && within(s.tris, px, py, pz)) tell(`corner ${k} inside a solid`, k);
    }
    for (let i = 0; i < edgeR.length; i++) {
      if (edgeR[i] < d - 1e-9) { if (sorted) break; continue; }
      const a = edges[2 * i], b = edges[2 * i + 1];
      if (Math.max(at[3 * a], at[3 * b]) < x0 || Math.min(at[3 * a], at[3 * b]) > x1 || Math.max(at[3 * a + 2], at[3 * b + 2]) < z0 || Math.min(at[3 * a + 2], at[3 * b + 2]) > z1 || Math.max(at[3 * a + 1], at[3 * b + 1]) < y0 || Math.min(at[3 * a + 1], at[3 * b + 1]) > y1) continue;
      place(a); place(b);
      const ax = placed[3 * a], ay = placed[3 * a + 1], az = placed[3 * a + 2], bx = placed[3 * b], by = placed[3 * b + 1], bz = placed[3 * b + 2];
      if (Math.max(ax, bx) < min[0] || Math.min(ax, bx) > max[0] || Math.max(ay, by) < min[1] || Math.min(ay, by) > max[1] || Math.max(az, bz) < min[2] || Math.min(az, bz) > max[2]) continue;
      if (crossings(s.tris, ax, ay, az, [bx - ax, by - ay, bz - az], 1) > 0) tell(`edge ${a}-${b} through a ${s.closed ? "solid" : "cloth"}`, a);
    }
  }
  return found;
}

describe("the visitor's bear's reach (avatar.js BEAR_REACH)", () => {
  // A row bounds the bear's skin between its heights: each corner there, and where each edge crosses its heights, since the skin's
  // furthest point from the centre between two heights is one of those.
  it("bounds the whole bear's skin, at each height its rows give, standing, walking at any pace up to a run's and over, turning and stopping, on a desktop and a phone, with motion and without; and each row is the most, to a centimetre and a half", { timeout: 20000 }, () => {
    const most = BEAR_REACH.map(() => 0), ups = BEAR_REACH.map(([up]) => up), row = (up: number) => ups.findIndex((to) => up <= to);
    let top = 0, low = Infinity, unrowed = 0;
    for (const phone of [false, true]) for (const reduced of [false, true]) for (const speed of [1, 2.5, 6, 12, 15, 17, 19.2, 40]) {
      const bear = bearOf(phone, reduced);
      let x = 0, z = 0, heading = 0;
      // Walking at `speed` for two seconds, turning as the turn key turns it for the second, then standing for a second.
      for (let f = 0; f < 180; f++) {
        if (f < 120) { x -= Math.sin(heading) * speed * DT; z -= Math.cos(heading) * speed * DT; }
        if (f >= 60 && f < 120) heading += 1.6 * DT;
        bear.avatar.step(x, z, heading, DT);
        const at = bear.offsets(x, z);
        for (let c = 0; c < bear.count; c++) {
          const up = at[3 * c + 1], k = row(up);
          top = Math.max(top, up); low = Math.min(low, up);
          if (k < 0) unrowed += 1; else most[k] = Math.max(most[k], Math.hypot(at[3 * c], at[3 * c + 2]));
        }
        for (let e = 0; e < bear.pairs.length; e += 2) {
          const a = 3 * bear.pairs[e], b = 3 * bear.pairs[e + 1], ha = at[a + 1], hb = at[b + 1];
          for (let k = 0; k < ups.length - 1; k++) {
            if ((ha - ups[k]) * (hb - ups[k]) >= 0) continue;
            const u = (ups[k] - ha) / (hb - ha), r = Math.hypot(at[a] + u * (at[b] - at[a]), at[a + 2] + u * (at[b + 2] - at[a + 2]));
            most[k] = Math.max(most[k], r); most[k + 1] = Math.max(most[k + 1], r);
          }
        }
      }
    }
    expect(unrowed).toBe(0);
    BEAR_REACH.forEach(([up, reach], k) => {
      expect(most[k], `to ${up} m up`).toBeLessThanOrEqual(reach);
      expect(most[k], `to ${up} m up`).toBeGreaterThan(reach - 0.015);
    });
    expect(top).toBeGreaterThan(ups[ups.length - 1] - 0.02);
    expect(low).toBeGreaterThan(-0.1);
    // Its nose, standing, is the bears' SNOUT ahead of it, and further as the walk leans it: the furthest of all.
    expect(Math.max(...most)).toBe(most[3]);
    expect(most[3]).toBeGreaterThan(SNOUT + 0.35);
  });

  it("reaches, from any height to any other, as far as the most of the rows they meet, a height on two rows' edge meeting both; and not at all over its top", () => {
    const reach = BEAR_REACH.map(([, r]) => r), [paws, belly, chest, nose, head, crown] = reach, ups = BEAR_REACH.map(([up]) => up);
    expect(reachOver(-1, 0.5)).toBe(paws);
    expect(reachOver(ups[0] + 0.01, ups[1] - 0.01)).toBe(belly);
    expect(reachOver(ups[0], ups[0])).toBe(paws);
    expect(reachOver(1, 2)).toBe(chest);
    expect(reachOver(ups[1] + 0.01, ups[2])).toBe(nose);
    expect(reachOver(3, 3.1)).toBe(nose);
    expect(reachOver(ups[3] + 0.01, ups[4] - 0.01)).toBe(head);
    expect(reachOver(ups[4] + 0.01, 9)).toBe(crown);
    expect(reachOver(-Infinity, Infinity)).toBe(nose);
    expect(reachOver(ups[5] + 0.01, 9)).toBe(0);
  });
});

describe("the walk's reach round each era's stage (stage.js reachRound)", () => {
  const stages = new Map(DAYS.map(([era, date]) => [era, stageOf(date)]));
  const bear = bearOf(false), poses = posesOf(bear);

  it("is tried on a show of every era of STAGES, and on one with no date", () => {
    expect(DAYS.map(([era]) => era)).toEqual(["roof", ...STAGES.map(([, , stage]) => stage)]);
    for (const [era, date] of DAYS.slice(1)) expect(stageOn(date!).stage).toBe(era);
  });

  it("reaches round each mesh among the parts it is handed, a group's as well, and round nothing else", () => {
    // A stage's group as buildStage places it, and in it a group that holds a block 12 m out on the stage's axis, behind it, and
    // an object with no shape.
    const group = new THREE.Group(), inner = new THREE.Group(), block = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1));
    group.position.set(STAGE[0], 2.5, STAGE[1]); group.rotation.y = FACING;
    inner.position.set(0, 0, -3); block.position.set(0, 1, -9);
    inner.add(block, new THREE.Object3D()); group.add(inner);
    const byGroup = reachRound([inner], group), byMesh = reachRound([block], group);
    expect(byGroup).toEqual(byMesh);
    expect(Math.max(...byGroup.map(([x, z]: number[]) => Math.hypot(x - STAGE[0], z - STAGE[1])))).toBeGreaterThan(13);
    // A group with no mesh in it is no part: the reach is the platform's.
    expect(reachRound([new THREE.Group()], group)).toEqual(hull([...PLATFORM_REACH]));
  });

  // Every 2 degrees round each era's stage, on its reach, facing each of 24 ways and straight at the stage's centre, in each of the
  // bear's 22 poses: standing, walking, running and stopping.
  it("keeps every corner of the visitor's bear out of each era's solids, and every edge of it out of each of its parts, a solid's skin or a cloth, from every stand on the reach and facing every way, standing, walking, running and stopping", { timeout: 120000 }, () => {
    for (const [era, { reach, parts }] of stages) {
      const into: string[] = [];
      let found = 0, tried = 0, near = 0;
      for (let deg = -180; deg < 180; deg += 2) {
        const b = (deg * Math.PI) / 180, r = reachAt(reach, b), [dx, dz] = wayAt(b), x = STAGE[0] + r * dx, z = STAGE[1] + r * dz, close = partsNear(parts, x, z);
        // The reach stands are where the walk stops a walker: on the outline, and outside every part, from above, by more than the
        // bear's paws' reach, whatever their height.
        expect(outside(reach, x, z), `${era} at ${deg} degrees`).toBeCloseTo(0, 9);
        expect(Math.min(...parts.map((s) => outside(s.foot, x, z))), `${era} at ${deg} degrees`).toBeGreaterThan(BEAR_REACH[1][1]);
        near += close.length;
        for (const heading of [...Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12), Math.atan2(dx, dz)]) for (const pose of poses) {
          tried += 1;
          found += intrusions(pose, x, z, heading, close, into, `${era} at ${deg} degrees, facing ${heading.toFixed(2)}`);
        }
      }
      expect([era, found, into]).toEqual([era, 0, []]);
      expect(tried).toBe(180 * 25 * 22);
      // Most stands have the platform or an era's part within reach of trying; where the outline bridges between them, none is.
      expect(near, era).toBeGreaterThan(180);
    }
  });

  // At each era's furthest reach the bear, facing the stage's centre, comes into what sets it a few centimetres nearer; on the
  // ballroom's stage, where that is its horns, from 1.83 to 2.33 m over the shelf, a metre nearer. Its reach counts them as standing as
  // high as the nose, since the ground round the stage stands as low as 0.39 m under the shelf; where the bear could meet them it
  // stands 0.23 m under it, and the nose, from 2.55 m over its feet, passes over them.
  it("is no further from the stage than its parts make it: at its furthest from the stage, a few centimetres nearer, the bear comes into what sets it", () => {
    const SLACK: Record<string, number> = { roof: 0.05, ballroom: 1.1, hall: 0.05, wall: 0.05, arena: 0.05, stadium: 0.05 };
    for (const [era, { reach, parts }] of stages) {
      let far = 0, farAt = 0;
      for (let deg = -180; deg < 180; deg += 0.5) { const r = reachAt(reach, (deg * Math.PI) / 180); if (r > far) { far = r; farAt = deg; } }
      const b = (farAt * Math.PI) / 180, [dx, dz] = wayAt(b), [x, z] = [STAGE[0] + (far - SLACK[era]) * dx, STAGE[1] + (far - SLACK[era]) * dz], close = partsNear(parts, x, z);
      expect(poses.reduce((n, pose) => n + intrusions(pose, x, z, Math.atan2(dx, dz), close, [], ""), 0), era).toBeGreaterThan(0);
    }
  });

  // Where each era's reach stands furthest from the stage's centre, and how far: the roof's stacks, the ballroom's horns, the hall's
  // stacks, the Wall's back corners, the arena's back towers and the stadium's wings; at the front and the back, the platform's reach.
  it("follows each era's parts, from the platform's reach at the front and the back to its furthest, 13.7 m at the most, convex and inside the island", () => {
    const FURTHEST: Record<string, [number, number]> = { roof: [13.691, 71], ballroom: [13.553, 62], hall: [13.551, 72], wall: [13.63, 108.5], arena: [12.845, 116.5], stadium: [13.674, 70.5] };
    for (const [era, { reach }] of stages) {
      expect(hull(reach), era).toEqual(reach);
      expect(reachAt(reach, 0), era).toBeCloseTo(STAGE_REACH, 6);
      expect(reachAt(reach, Math.PI), era).toBeCloseTo(STAGE_REACH, 6);
      for (const p of PLATFORM_REACH) expect(outside(reach, p[0], p[1]), era).toBeLessThanOrEqual(1e-9);
      let far = 0, farAt = 0;
      for (let deg = -180; deg < 180; deg += 0.5) { const r = reachAt(reach, (deg * Math.PI) / 180); if (r > far) { far = r; farAt = deg; } }
      expect(far, era).toBeCloseTo(FURTHEST[era][0], 2);
      expect(Math.abs(Math.abs(farAt) - FURTHEST[era][1]), era).toBeLessThanOrEqual(1);
      for (const [x, z] of reach) {
        expect(Math.hypot(x - STAGE[0], z - STAGE[1]), era).toBeLessThan(STAGE_COLUMN.r + BEAR_REACH[3][1] + 0.05);
        expect(Math.hypot(x, z), era).toBeLessThan(BOUND);
      }
    }
  });

  // The walk of a walker from 30 m off, at the walk's pace, straight at the stage's centre or at a point `aside` m to one side of it,
  // from `bearing` round, with the stage's reach alone in its way; `each` sees each frame, after the limits have had their say.
  function walkAt(reach: number[][], bearing: number, aside: number, frames: number, each: (walker: { x: number; z: number; heading: number }, was: { x: number; z: number }, f: number) => void) {
    const limits = { ...walkLimits([], () => [], 0, reach), bound: Infinity }, [dx, dz] = wayAt(bearing), heading = Math.atan2(dx, dz), fx = -Math.sin(heading), fz = -Math.cos(heading);
    const walker = { x: STAGE[0] + 30 * dx - aside * fz, z: STAGE[1] + 30 * dz + aside * fx, heading, pitch: 0 }, was = { x: 0, z: 0 };
    for (let f = 0; f < frames; f++) {
      was.x = walker.x; was.z = walker.z;
      walker.x += fx * 12 * DT; walker.z += fz * 12 * DT;
      confine(walker, limits);
      if (!fits(walker, limits)) throw new Error(`frame ${f}: the walker is inside the reach`);
      each(walker, was, f);
    }
    return { fx, fz };
  }

  // As the trees' walker is tried (trees.test.ts): straight at the centre and 3 m and 6 m aside, from 24 ways round. On an edge of the
  // reach a walk keeps all of its step that runs along the edge, so one that meets an edge nearly square on creeps along it, as along
  // a wall: 1 mm a frame where the roof's reach runs straight from the platform's to its stack's, met from 30 degrees round, 3 m aside.
  // It stops only where an edge stands square across its way: on the axis, at the front and the back, and in 6 other walks of the 432,
  // where an edge of the reach runs along a part's straight side and the walk meets it square on.
  it("stops a walk at each era's stage and slides it along the reach: never inside it, along an edge by all of its step that runs along the edge and never turning back, at a corner by no more than a step's length and a fiftieth; stopped only where an edge stands square across its way", { timeout: 20000 }, () => {
    const step = 12 * DT;
    // The edge of the reach nearest a point, and the way along it, counter-clockwise.
    const edgeAt = (poly: number[][], x: number, z: number) => {
      let best = 0, d = Infinity;
      poly.forEach(([ax, az], i) => {
        const [bx, bz] = poly[(i + 1) % poly.length], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
        const far = Math.hypot(x - ax - ex * t, z - az - ez * t);
        if (far < d) { d = far; best = i; }
      });
      const [ax, az] = poly[best], [bx, bz] = poly[(best + 1) % poly.length], e = Math.hypot(bx - ax, bz - az);
      return { i: best, tx: (bx - ax) / e, tz: (bz - az) / e };
    };
    let most = 0, slid = 0, squares = 0;
    const bad: string[] = [];
    for (const [era, { reach }] of stages) for (let k = 0; k < 24; k++) for (const aside of [0, 3, 6]) {
      const name = `${era}, from ${k * 15} degrees, ${aside} m aside`;
      let met = Infinity, against = 0, stopped = 0, edge = -1, fx = 0, fz = 0, end = { x: 0, z: 0 };
      ({ fx, fz } = walkAt(reach, (k * Math.PI) / 12, aside, 400, (walker, was, f) => {
        const off = outside(reach, walker.x, walker.z), moved = Math.hypot(walker.x - was.x, walker.z - was.z);
        most = Math.max(most, moved / step);
        met = Math.min(met, off);
        end = { x: walker.x, z: walker.z };
        if (off >= 1e-6) { edge = -1; return; }
        against += 1;
        const on = edgeAt(reach, walker.x, walker.z), along = -Math.sin(walker.heading) * on.tx - Math.cos(walker.heading) * on.tz;
        if (on.i === edge) {
          // From a frame on the same edge: it moved along the edge by the part of its step that runs along it, and that way.
          const by = (walker.x - was.x) * on.tx + (walker.z - was.z) * on.tz;
          if (Math.abs(moved - step * Math.abs(along)) > 1e-9 || (moved > 1e-9 && Math.sign(by) !== Math.sign(along))) bad.push(`${name}, frame ${f}: moved ${moved} along ${along}`);
          slid += 1;
        }
        if (moved < 1e-9) { stopped += 1; if (Math.abs(along) > 1e-6) bad.push(`${name}, frame ${f}: stuck`); }
        edge = on.i;
      }));
      squares += stopped > 0 ? 1 : 0;
      if (aside === 0 && (k === 0 || k === 12)) {
        // Square on, at the front and the back, where the reach is the platform's: it stops STAGE_REACH from the centre and stays.
        expect(met, name).toBeLessThan(1e-6);
        expect(Math.hypot(end.x - STAGE[0], end.z - STAGE[1]), name).toBeCloseTo(STAGE_REACH, 6);
        expect(stopped, name).toBe(against - 1);
      } else if (met < 1e-6 && stopped === 0) {
        // Anywhere else, unless it creeps along an edge, it has slid round and gone on past the stage.
        expect([name, (end.x - STAGE[0]) * fx + (end.z - STAGE[1]) * fz > 0 || against > 300]).toEqual([name, true]);
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(slid).toBeGreaterThan(60000);
    expect(squares).toBe(2 * 6 + 6);
    expect(most).toBeLessThan(1.02);
  });

  // The bear stepped along such walks, from 12 ways round, straight at the centre and 3 m aside, for four seconds: its corners and
  // edges are tried against the stage's parts every sixth frame within 3 m of the reach, as it comes up to it, presses into it and
  // slides along it, easing out of its pace.
  it("keeps every part of the visitor's bear out of each era's stage as it walks up to the reach and slides along it", { timeout: 60000 }, () => {
    for (const [era, { reach, parts }] of stages) for (let k = 0; k < 12; k++) for (const aside of [0, 3]) {
      const name = `${era}, from ${k * 30} degrees, ${aside} m aside`, walking = bearOf(false), into: string[] = [];
      let found = 0, tried = 0;
      walkAt(reach, (k * Math.PI) / 6, aside, 240, (walker, was, f) => {
        walking.avatar.step(walker.x, walker.z, walker.heading, DT);
        if (f % 6 || outside(reach, walker.x, walker.z) > 3) return;
        tried += 1;
        found += intrusions(poseOf(walking, walking.offsets(walker.x, walker.z), false), walker.x, walker.z, 0, partsNear(parts, walker.x, walker.z), into, `${name}, frame ${f}`);
      });
      expect([name, found, into]).toEqual([name, 0, []]);
      expect(tried, name).toBeGreaterThan(10);
    }
  });
});
