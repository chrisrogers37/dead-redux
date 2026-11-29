// Seats, ground and the bear: where each figure stands, sits and is kept clear of. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it, vi } from "vitest";
import { BASE_FIGURE, BIG, Figure, MIXES, Pose, SHOWS, Seat, Vertex, Xyz, at, beatsOf, carrying, clamp, crowd, figures, figuresOf, flat, line, lowest, matrix, own, path, phone, phones, plain, put, rich, scale, size, standard, vec, verticesOf, wears } from "./crowd-shared";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import {
  BEAR_LEGS, BEAR_TAIL, buildCrowd, CUT, DROP, FEET, FOOT, groundUnder, HAND, HANG, KNEES, LOW, lyingOf, MOVES, PART, SHOULDER_Y, SIT_POSE,
  SITS, TOP, wearing,
} from "../../../public/world/crowd.js";
import {  } from "../../../public/world/band.js";
import { buildBear, stride } from "../../../public/world/bears.js";
import { swingAt } from "../../../public/world/avatar.js";
import { height } from "../../../public/world/ground.js";
import { surfaceOf } from "../../../public/world/island.js";
import { budgetFor } from "../../../public/world/quality.js";

describe("the crowd's shader", () => {
  it("keeps every figure inside the reaches the parting keeps for it, through every beat of its way of moving, as the build-up lifts it and as it sits", () => {
    // In metres from the figure's axis and over its feet, for every figure of a desktop's crowd and a phone's and every vertex it
    // wears. Dancing at the dance's most (1.6, audio.js), no vertex passes the hand's reach (`wide`) or the highest (`top`). Standing
    // fully still, its arms down, as it does beside the visitor's bear, none passes its hanging arms' reach, HANG at the largest's
    // size. A broader build, a skirt, a hat's brim or a pole that reached past these would stand in the bear or in a neighbour.
    // And none passes its own top (each.top), which the camera keeps clear of over it (seats.js parting), so it climbs over one who
    // holds something up and not over every head as if each did.
    const most = { wide: 0, top: 0, hang: 0, sat: 0, held: 0, feet: 0, lean: 0, against: Infinity, overOwn: -Infinity };
    let looked = 0, holders = 0;
    // A seated figure's upper arms and what it holds, if it holds a flag or a balloon, seated and still.
    const holdsUp = (f: Figure, worn: Vertex[]) => {
      if (f.fig.x !== 1 || Math.floor(f.wear.y / 8) % 8 !== 1) return;
      holders += 1;
      for (const v of worn) if (v.mark.x === 7 || ((v.mark.x === 3 || v.mark.x === 4) && v.y > SHOULDER_Y - 0.3)) {
        const q = put(f, v, { beat: 0.9, dance: 1.6, sit: 1, still: 1, rising: 0 });
        most.held = Math.max(most.held, f.across * Math.hypot(q.x, q.z));
      }
    };
    for (const [list, vertices, c] of [[figures, rich, crowd], [phones, plain, phone]] as const) for (const f of list) {
      const worn = vertices.filter((v) => wears(f, v)), beats = beatsOf(f);
      const reach = (pose: Pose, each: (out: number, up: number) => void) => {
        for (const v of worn) { const p = put(f, v, pose); each(f.across * Math.hypot(p.x, p.z), f.up * p.y); most.overOwn = Math.max(most.overOwn, f.up * p.y - c.each.top[f.i]); looked += 1; }
      };
      for (const beat of beats) for (const pose of [{ dance: 1.6 }, { dance: 1.6, rise: 0.5 }, { dance: 1.6, rise: 1 }, { dance: 1.6, sit: 1 }, { dance: 0.9, rise: 0.25 }])
        reach({ ...pose, beat }, (out, up) => { most.wide = Math.max(most.wide, out); most.top = Math.max(most.top, up); });
      if (f.fig.x === 0) for (const beat of [0, 1.7, 4.4]) reach({ beat, dance: 1.6, rise: 1, still: 1, rising: 0 }, (out, up) => { most.hang = Math.max(most.hang, out); most.top = Math.max(most.top, up); });
      // Seated and fully still, a figure's feet and knees reach further: its feet FEET out at the largest's size, along the ground,
      // as they did, and its knees, fallen apart, with the forearms on them and a skirt over them, KNEES; what of it passes the bear
      // is held below. A seated figure that holds a flag or a balloon holds it up its pole or string (HOLD_UP), the upper arm turned
      // back and the elbow 0.18 behind the shoulder, which its fit counts at 0.215 (reaches): its upper arms and what it holds reach no
      // further than its hanging arms do standing, HANG (a broad one's elbow went 1 cm past it). Where the ground rises across it
      // (aPlace.w), its legs lean with it, and no part of them goes up or down by more than the ground under that part does (a
      // taper's stand, which is stood whole on the ground where it stands, is held to that below).
      const level = { ...f, place: { ...(f.place ?? flat), w: 0 } }, rises = f.place?.w ?? 0, seated = { beat: 0.9, dance: 1.6, sit: 1, still: 1, rising: 0 };
      holdsUp(f, worn);
      for (const v of worn) {
        const p = { ...put(level, v, seated) }, q = put(f, v, seated), out = f.across * Math.hypot(q.x, q.z);
        most.sat = Math.max(most.sat, out);
        if (v.mark.x === 2) most.feet = Math.max(most.feet, out);
        if (v.mark.x !== 7 && Math.abs(rises * q.x) > 0.01) { const share = (q.y - p.y) / (rises * q.x); most.lean = Math.max(most.lean, share); most.against = Math.min(most.against, share); }
        looked += 1;
      }
    }
    // And so on a desktop's and a phone's crowd of broad seated figures holding a flag or a balloon (MIXES).
    for (const small of [false, true]) {
      const c = buildCrowd(new THREE.Scene(), { count: small ? 150 : Infinity, path, line, landmarks: [], plain: small, seed: 5, mix: MIXES.seatedHolding });
      for (const f of figuresOf(c)) holdsUp(f, (small ? plain : rich).filter((v) => wears(f, v)));
    }
    expect(looked).toBeGreaterThan(2e6);
    expect(holders).toBeGreaterThan(80);
    expect(most.held).toBeLessThanOrEqual(HANG * BIG);
    expect(most.held).toBeGreaterThan(0.95 * HANG * BIG);
    expect(most.wide).toBeLessThanOrEqual(own.wide);
    expect(most.top).toBeLessThanOrEqual(own.top);
    expect(most.overOwn).toBeLessThanOrEqual(0);
    expect(most.overOwn).toBeGreaterThan(-0.05);
    expect(most.hang).toBeLessThanOrEqual(HANG * BIG);
    expect(most.feet).toBeLessThanOrEqual(FEET * BIG);
    expect(most.sat).toBeLessThanOrEqual(KNEES * BIG);
    expect(FEET).toBe(0.55);
    // No figure is broader than the largest the parting's reaches are for.
    for (const list of [figures, phones]) expect(Math.max(...list.map((f) => f.across))).toBeLessThanOrEqual(BIG + 1e-9);
    expect(most.lean).toBeLessThanOrEqual(1 + 1e-6);
    expect(most.against).toBeGreaterThanOrEqual(-1e-6);
    expect(most.lean).toBeGreaterThan(0.99);
    expect(FEET * BIG).toBeLessThan(KNEES * BIG);
    // The reaches are used: a hand does go most of the way out, a pole most of the way up and a hem most of the way to HANG. (A hand
    // went further out when the arms danced straight; bent at the elbow, it goes 85 % of HAND.)
    expect(most.wide).toBeGreaterThan(0.8 * HAND * BIG);
    expect(most.top).toBeGreaterThan(0.97 * TOP * BIG);
    expect(most.hang).toBeGreaterThan(0.96 * HANG * BIG);
    expect(most.feet).toBeGreaterThan(0.96 * FEET * BIG);
    // The knees are no part of a figure's fit (buildCrowd), so KNEES is held on the broadest seated figure there can be, whatever
    // the crowds above hold: the stoutest build, girth 1.6, on the longest legs, in trousers, in flares and in the fullest skirt, at
    // the largest's size, sitting each way it can, on the steepest fall and rise ahead the seat allows and on ground that rises across
    // it either way;
    const knees: Record<string, number> = {};
    for (const sit of SITS as string[]) for (const legs of ["jeans", "bells", "maxi"]) for (const w of [DROP[0], 0, DROP[1]]) for (const rises of [-0.5, 0, 0.5]) {
      const worn = wearing({ ...BASE_FIGURE, legs, stance: { stand: "square", sit } }), f: Figure = { ...standard({ x: 1, y: 1, z: 0, w }), across: BIG, up: BIG, body: { x: 1.6, y: 1.04, z: 1.07, w: 1.08 },
        wear: { x: worn.parts, y: worn.style, z: 0, w: 1 }, place: { x: 0, y: 0, z: 0, w: rises } };
      for (const v of rich.filter((v) => wears(f, v))) { const p = put(f, v, { beat: 0.9, dance: 1.6, sit: 1, still: 1, rising: 0 }); knees[sit] = Math.max(knees[sit] ?? 0, f.across * Math.hypot(p.x, p.z)); }
    }
    // (one lying back reaches further, behind it, and is held below).
    delete knees.recline;
    expect(Math.max(...Object.values(knees))).toBeLessThanOrEqual(KNEES * BIG);
    expect(Math.max(...Object.values(knees))).toBeGreaterThan(0.97 * KNEES * BIG);
    // and in the crowds above, a seated figure's knees do reach out nearly as far as its feet may, FEET, where the bear's legs let
    // them (LOW, below).
    expect(most.sat).toBeGreaterThan(0.97 * FEET * BIG);
  }, 120000);

  it("keeps every seated figure clear of the visitor's bear as near as the parting lets it come, on level ground: every part of the figure, at its height, clear of the bear's own shape there, turned any way and at every swing of its legs", () => {
    // The parting keeps the visitor's bear's middle `hang` from a seated figure's axis (seats.js hold, partingOptions). The bear's
    // reach at each height, every 2 cm up: every triangle of its meshes, at every swing of its legs, every fortieth of a radian or
    // less, to the widest it swings at any speed (swingAt), its corner farthest across from its middle, 0.4 m ahead of its centre, at
    // every height the triangle spans; all round, since it turns. A part of a seated figure, still, that stands further from its axis
    // at a height than hang less that reach would be in the bear. This test once held a seated figure under 0.65 units up to the
    // hanging arms' reach (HANG) and took the bear's belly to reach 1.3 m from its middle there: but its hind legs, swung back at a
    // run, reach 1.59 m below a metre, and its tail then 1.66 m below two (sunk into the rump since, it reaches 1.51 m, and the ends
    // of the arms, swung to a run's widest, come down to two metres within a centimetre of 1.66 m), and a broad figure's head
    // lying back went 9.8 cm into the tail
    // (seed 10) and a cross-legged one's knees 6.3 cm into the legs (seed 25). The ground is taken level between the seat and the
    // bear, as the parting takes it; where the hill rises between them it is not held (#207's text).
    const widest = Math.max(...Array.from({ length: 401 }, (_, k) => swingAt(k / 10))), n = Math.ceil(widest / 0.025);
    const BAND = 0.02, reach: number[] = [], SWINGS = Array.from({ length: 2 * n + 1 }, (_, k) => (widest * (k - n)) / n);
    expect(widest).toBeGreaterThan(0);
    const bear = buildBear(new THREE.Scene(), 0xeceae4), v3 = new THREE.Vector3(), inverse = new THREE.Matrix4();
    for (const swing of SWINGS) {
      stride(bear, swing);
      bear.g.updateMatrixWorld(true);
      inverse.copy(bear.g.matrixWorld).invert();
      bear.g.traverse((o: { isMesh?: boolean; geometry: { getAttribute(name: string): THREE.BufferAttribute; index: THREE.BufferAttribute | null }; matrixWorld: THREE.Matrix4 }) => {
        if (!o.isMesh) return;
        const position = o.geometry.getAttribute("position"), index = o.geometry.index;
        for (let t = 0; t < (index ? index.count : position.count); t += 3) {
          let lo = Infinity, hi = -Infinity, far = 0;
          for (let k = 0; k < 3; k++) {
            v3.fromBufferAttribute(position, index ? index.getX(t + k) : t + k).applyMatrix4(o.matrixWorld).applyMatrix4(inverse);
            lo = Math.min(lo, v3.y); hi = Math.max(hi, v3.y); far = Math.max(far, Math.hypot(v3.x, v3.z - 0.4));
          }
          for (let b = Math.max(0, Math.floor(lo / BAND)); b <= Math.floor(hi / BAND); b++) reach[b] = Math.max(reach[b] ?? 0, far);
        }
      });
    }
    const bearAt = (h: number) => reach[Math.max(0, Math.floor(h / BAND))] ?? 0, under = (metres: number) => Math.max(...reach.slice(0, metres / BAND));
    // The bear's reaches buildCrowd deals by (BEAR_LEGS, BEAR_TAIL), and the parting's (BEAR, the whole bear's).
    expect(under(1)).toBeLessThanOrEqual(BEAR_LEGS);
    expect(under(1)).toBeGreaterThan(BEAR_LEGS - 0.01);
    expect(under(2)).toBeLessThanOrEqual(BEAR_TAIL);
    expect(under(2)).toBeGreaterThan(BEAR_TAIL - 0.01);
    expect(Math.max(...reach)).toBeLessThanOrEqual(own.hang - HANG * BIG);
    // A seated figure's least clearance: of every part it wears, at the height over its seat's ground it stands at, seated and still.
    const seated = { beat: 0.9, dance: 1.6, sit: 1, still: 1, rising: 0 };
    const clear = (f: Figure, worn: Vertex[], base: number) => {
      let least = Infinity;
      for (const v of worn) { const p = put(f, v, seated); least = Math.min(least, own.hang - f.across * Math.hypot(p.x, p.z) - bearAt(base + f.up * p.y)); }
      return least;
    };
    // Each way of sitting, at the broadest the crowd may sit that way (buildCrowd: no broader than the largest, and lying back,
    // cross-legged or kneeling no broader than its fit lets it), as tall as the largest: of each build, the slightest and the
    // stoutest, short and long legs, a standard figure's head and a child's, in trousers, flares, a long skirt and a dress, a shirt and
    // a poncho, lying back with its hair and head as lie back, on the steepest fall and rise ahead and across the seat allows.
    const least: Record<string, number> = {};
    for (const sit of SITS as string[]) for (const girth of [0.8, 1.2, 1.6]) for (const big of sit === "recline" ? [0.95, 1.05, 1.12, 1.32] : [0.95, 1.32]) for (const leg of [0.86, 1.07])
    for (const legs of ["jeans", "bells", "maxi", "dress"]) for (const top of ["shirt", "poncho"]) for (const [hair, head, length] of (sit === "recline" ? [["crop", "none", 1], ["braids", "wreath", 1.4], ["tail", "band", 1.4]] : [["crop", "none", 1]]) as [string, string, number][])
    for (const w of [DROP[0], 0, DROP[1]]) for (const rises of [-0.5, 0, 0.5]) {
      const worn = wearing({ ...BASE_FIGURE, legs, top, hair, head, stance: { stand: "square", sit } }), low = (LOW as Record<string, number[]>)[sit], fit = sit === "recline" ? lyingOf(big) : low ? low[0] + low[1] * girth : 0;
      const across = Math.min(BIG, fit ? (own.hang - (sit === "recline" ? BEAR_TAIL : BEAR_LEGS)) / fit : BIG);
      const f: Figure = { ...standard({ x: 1, y: 1, z: 0, w }), across, up: BIG, body: { x: girth, y: 1.04, z: leg, w: big }, wear: { x: worn.parts, y: worn.style, z: 0.04, w: 1 },
        cut: { x: length, y: { maxi: 0.093, dress: 0.42 }[legs] ?? 0.093, z: 1, w: 1 }, place: { x: 0, y: 0, z: 0, w: rises } };
      least[sit] = Math.min(least[sit] ?? Infinity, clear(f, rich.filter((v) => wears(f, v)), 0));
    }
    for (const [sit, margin] of Object.entries(least)) expect([sit, margin > 0]).toEqual([sit, true]);
    // And every seated figure of a desktop's crowds, a television's and a phone's, each on its tier's ground: on six days as dealt,
    // two with every figure stout, four with every seated one as lies back and one with every seated one broad and holding something
    // (MIXES): two of those that lie back had 16 lie back with the people the crowd deals now, and four have 30. A television draws
    // 250 of the gathering, to a desktop's 350 and a phone's 150, and plainly, as a phone does.
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    const budgets = Object.fromEntries(["desktop", "tv", "phone"].map((tier) => [tier, budgetFor(tier) as { crowd: number; grid: number }]));
    vi.unstubAllGlobals();
    const dealt: Record<string, number> = {}, onDesktop = new Map<string, string>();
    let sat = 0, lying = 0, both = 0, alike = 0;
    for (const [tier, small] of [["desktop", false], ["tv", true], ["phone", true]] as const) {
      const surface = surfaceOf(budgets[tier].grid);
      for (const [mix, seed] of [...Array.from({ length: 6 }, (_, k): [string, number] => ["", k]), ["stout", 8], ["stout", 9], ["lying", 10], ["lying", 11], ["lying", 13], ["lying", 14], ["seatedHolding", 12]] as [string, number][]) {
        const c = buildCrowd(new THREE.Scene(), { count: budgets[tier].crowd, path, line, landmarks: [], plain: small, seed, surface, mix: MIXES[mix] }), e = c.each;
        const vertices = small ? plain : rich;
        for (const f of figuresOf(c)) if (f.fig.x === 1) {
          const sits = SITS[Math.floor(Math.floor(f.wear.y / 16384) / 16)], x = e.matrix[16 * f.i + 12], z = e.matrix[16 * f.i + 14];
          dealt[sits] = Math.min(dealt[sits] ?? Infinity, clear(f, vertices.filter((v) => wears(f, v)), e.matrix[16 * f.i + 13] - surface(x, z)));
          sat += 1; lying += sits === "recline" ? 1 : 0;
          const seat = c.ground.seats[f.i] as Seat, key = `${mix} ${seed} ${seat.x} ${seat.z}`;
          if (tier === "desktop") onDesktop.set(key, sits);
          else if (tier === "tv" && onDesktop.has(key)) { both += 1; if (onDesktop.get(key) === sits) alike += 1; }
        }
      }
    }
    expect(sat).toBeGreaterThan(1200);
    expect(lying).toBeGreaterThan(20);
    // A television's crowd is mostly a desktop's: of the seats both sit, 409 of 486 sit the same way here. The rest do not, as a
    // television draws its figures plainly, which sizes some otherwise, on its own ground; so it is looked at too. The first line
    // guards against a gross mismatch between the two tiers' dealing; the second holds that a television does deal some seats
    // otherwise, which, with its ground, is what its crowds add here to a desktop's.
    expect(alike).toBeGreaterThan(0.6 * both);
    expect(alike).toBeLessThan(both);
    expect(Object.keys(dealt).sort()).toEqual([...SITS].sort());
    // Here the least clearance is 3.3 cm, of a cross-legged figure's knees, and of main's one way of sitting, the knees up, 3.4;
    // above, at the broadest each way of sitting may be, 0.5 cm, of a head lying back.
    for (const [sit, margin] of Object.entries(dealt)) expect([sit, margin > 0]).toEqual([sit, true]);
  }, 120000);

  it("stands every figure of a show where the hill's own ground is, children too, upright", () => {
    // The figure's own units say nothing of where on the hill it stands: a crowd set a metre over the ground, or its children a hand
    // higher than the rest, would dance the same. Each instance's place against the ground's height there (ground.js), on three
    // shows' hills, as a desktop draws them and as a phone does: over it or under it by just as far as the plane the figure lies on
    // stands it so that its highest contact with the ground, standing or seated as its seat has it, touches it (groundUnder), and
    // lying on that plane: its fall ahead (aFig.w) and its rise across (aPlace.w) are the plane's; and its lift the other way
    // (aSize.w) is how much higher it stands the other way.
    let children = 0, most = 0, plane = 0;
    for (const { date, desktop, phone: small } of SHOWS) for (const c of [desktop, small]) {
      let off = 0, tipped = 0;
      for (let i = 0; i < c.count; i++) {
        matrix.fromArray(c.each.matrix, 16 * i);
        at.setFromMatrixPosition(matrix);
        size.setFromMatrixScale(matrix);
        const [wide, tall, turn, other] = c.each.aSize.slice(4 * i, 4 * i + 4), cos = Math.cos(turn), sin = Math.sin(turn);
        const ground = (x: number, z: number) => height(at.x + wide * (cos * x + sin * z), at.z + wide * (cos * z - sin * x));
        const stance = Math.floor(c.each.aWear[4 * i + 1] / 16384), sits = SITS[Math.floor(stance / 16)], seated = c.each.aFig[4 * i] === 1;
        const worn = { parts: c.each.aWear[4 * i], style: c.each.aWear[4 * i + 1], wide: c.each.aBody[4 * i + 1] };
        const fit = groundUnder(ground, tall, seated ? sits : "stand", seated ? "stand" : sits, worn), lift = fit.lift;
        off = Math.max(off, Math.abs(at.y - ground(0, 0) - lift)); most = Math.max(most, Math.abs(lift));
        plane = Math.max(plane, Math.abs(c.each.aPlace[4 * i + 3] - fit.rises), Math.abs(c.each.aFig[4 * i + 3] - fit.drop), Math.abs(other - (fit.other - lift) / tall));
        tipped = Math.max(tipped, Math.abs(matrix.elements[4]), Math.abs(matrix.elements[6]), Math.abs(matrix.elements[1]), Math.abs(matrix.elements[9]));
        if (size.y < 0.7 * scale) { children += 1; expect(Math.abs(at.y - ground(0, 0) - lift)).toBeLessThan(1e-5); }
      }
      // To a hundredth of a millimetre, which is what an instance's matrix holds of a height of some tens of metres.
      expect([date, c.count, off < 1e-5, tipped]).toEqual([date, c.count, true, 0]);
    }
    // As 32-bit numbers hold them. The hill's own height bends under a figure by a few centimetres at the most.
    expect(plane).toBeLessThan(1e-5);
    expect(most).toBeGreaterThan(0.001);
    expect(most).toBeLessThan(0.05);
    expect(children).toBeGreaterThan(20);
  });

  it("keeps every figure of three shows over the ground it stands or sits on: nothing it wears or is passes under the hill, a trouser's hem among them, and a taper's stand goes down to the ground", () => {
    // In the figure's own units over the ground under each vertex, which falls or rises ahead of the seat as the hill does (aFig.w)
    // and rises across it (aPlace.w), for the crowds of 1986-07-04, 1970-08-30 and 1990-12-09 on both tiers, since the landmarks a show raises decide which seats
    // are taken and how the ground lies at each. Standing and dancing: no skirt, poncho, hair, pack or anything it holds is under
    // it, and nor is a trouser's hem, which tipped with the figure's lean and went under by up to a tenth of a unit, a flared one,
    // and stays level now as its foot does. Seated, dancing or held still by the parting: nothing at all is under it, not a lap, a
    // flared hem, a hoop's rim, a poncho's point or a hanging hand, and a skirt lies a hundredth over it.
    const low = { stand: Infinity, hems: Infinity, sit: Infinity, skirt: Infinity, standSkirt: Infinity };
    let stands = 0, looked = 0;
    for (const { desktop, phone: small } of SHOWS) for (const [c, vertices] of [[desktop, rich], [small, plain]] as const) for (const f of figuresOf(c)) {
      const fall = clamp(f.fig.w, DROP[0], DROP[1]), rises = f.place?.w ?? 0, under = (p: Xyz) => p.y + (fall * p.z) / FOOT[0] - rises * p.x;
      for (const v of vertices.filter((v) => wears(f, v))) {
        looked += 1;
        if (v.mark.x === 7) {
          // The stand is set down where the ground is under it, 0.22 ahead of the seat and 0.14 to its left, where that falls away,
          // and never raised where it rises: the same in every pose.
          for (const pose of [{ beat: 0.5, dance: 1.6 }, { beat: 0.5, dance: 1.2, sit: 1 }]) expect(put(f, v, pose).y - v.y).toBeCloseTo(-Math.max((fall * 0.22) / FOOT[0] + 0.14 * rises, 0), 9);
          stands += 1;
          continue;
        }
        if (f.fig.x === 0) for (const beat of [0, 0.5, 3.3]) {
          const p = put(f, v, { beat, dance: 1.6 });
          if (v.mark.x === 1) low.hems = Math.min(low.hems, under(p));
          else if (v.mark.x === 5) low.standSkirt = Math.min(low.standSkirt, under(p));
          else if (v.mark.x !== 2) low.stand = Math.min(low.stand, under(p));
        }
        for (const pose of [{ beat: 0.5, dance: 1.2, sit: 1 }, { beat: 2.1, dance: 1.6, sit: 1 }, { beat: 0, dance: 1.6, sit: 1, still: 1, rising: 0 }]) {
          const p = put(f, v, pose);
          if (v.mark.x === 5) low.skirt = Math.min(low.skirt, under(p)); else low.sit = Math.min(low.sit, under(p));
        }
      }
    }
    expect(looked).toBeGreaterThan(4e5);
    expect(stands).toBeGreaterThan(100);
    // No taper of these six crowds stands where the ground rises ahead of it, so one made up: its stand is not raised there, where
    // its microphones would stand over the highest the parting keeps (TOP), and goes down where the ground falls.
    const foot = rich.filter((v) => v.mark.x === 7).reduce(lowest), taper = carrying("stand", "watch");
    expect(put({ ...taper, fig: { x: 0, y: 0, z: 0, w: -0.1 } }, foot, { beat: 0.5, dance: 1.6 }).y).toBe(foot.y);
    expect(put({ ...taper, fig: { x: 0, y: 0, z: 0, w: 0.2 } }, foot, { beat: 0.5, dance: 1.6 }).y).toBeCloseTo(foot.y - (0.2 * 0.22) / FOOT[0], 9);
    expect(low.stand).toBeGreaterThan(-1e-6);
    expect(low.hems).toBeGreaterThan(-1e-6);
    expect(low.standSkirt).toBeGreaterThan(0.012 - 1e-6);
    // Seated the other way, as the whole crowd sits through Space, a figure stands aSize.w higher or lower, so that its seated contacts
    // meet the hill where it bends away from the plane it stands on: a part goes under that plane by a thousandth of a unit at the
    // most, which the test below holds against the ground as drawn.
    expect(low.sit).toBeGreaterThan(-1e-3);
    expect(low.skirt).toBeGreaterThan(0.012 - 1e-3);
    // A broad sitter's seat stands as much higher as its thighs are thicker, 0.044 for each whole girth more, so that its lap rests
    // on the ground as a slight sitter's does and is not pressed flat into it.
    const hipsOf = (girth: number) => Math.min(...rich.filter((v) => v.mark.x === 0 && v.mark.y === 0 && Math.abs(v.y - 0.845) < 1e-4)
      .map((v) => put({ ...standard({ x: 0, y: 0.3, z: 0, w: 0 }), body: { x: girth, y: 1, z: 1, w: 1 } }, v, { beat: 0, dance: 0, sit: 1 }).y));
    expect(hipsOf(1.6) - hipsOf(1)).toBeCloseTo(0.044 * 0.6, 6);
  });

  it("stands every figure on the ground as its tier draws it, on twelve days' hills, twenty-six more on a television and twelve crowds a sweep of mixes of people found cases on, standing, seated, and dancing seated and standing: nothing of it goes more than 3 cm into that ground, and its feet, turning on the spot or not, its seat, its knees kneeling and its hands leaning back stand no more than 4 cm over it; and on five crowds a further sweep found the most on, 3 and 4.7 cm", () => {
    // The island's mesh lies flat between the points of its tier's grid (island.js surfaceOf), up to half a metre over or under the
    // hill's own height on a phone's. A figure stood on the hill's own height went as far into the ground drawn, and a seated one,
    // facing away with its legs hidden, read as sunk to its waist (#203). So each stands on its tier's ground, its legs lean with that
    // ground across it, and it stands on the plane that fits that ground where it rests on it (groundUnder). Here every corner of it
    // within half a unit of its feet, and of its arms, in metres over the drawn ground under that corner, for every figure of the
    // gathering on twelve days, the fixed day's among them, as each tier builds and draws it: standing still, seated (the crowd sits
    // on its spot, aFig.x or uSit), and seated and standing dancing at the dance's most, at the beats it leans and bobs furthest each
    // way; and on twenty-six days more as a television builds and draws them, standing and seated, and the feet of those that turn as
    // they turn: the days a review measured, 101 on by sevens, on which a seat stood 4.4 cm over a television's ground and a kneeling
    // figure's skirt went 3 cm into it, and two a flared cuff went into it on (below). A taper's stand, which goes down to the ground where it stands, is held above. And no
    // figure of them lies back that is broader than its head lets it lie (lyingOf).
    // And where it rests on that ground, standing or seated as its seat has it, the lowest corner of each foot, of its seat, of each
    // knee that kneels and of each hand that leans back on the ground, over it: main's stood up to 12 cm over it and sat up to 15.
    const TWELVE = [800, ...Array.from({ length: 11 }, (_, k) => 3 * k)], MORE = [...Array.from({ length: 24 }, (_, k) => 101 + 7 * k), 103, 202];
    // And on days a sweep of four mixes of people (MIXES) found each case on, as that mix, standing and seated, and dancing as the
    // mix's kind does: turning, a flared cuff 3.6 cm into a phone's ground and feet 4.9 over it; holding, a seated hand 4.6 to 5.9
    // cm into each tier's; stout, a kneeling figure's knee 4.2 cm over a desktop's ground; and as dealt, a hand lying back 5 cm over a
    // television's, a slight figure's seat leaning back 4.05 over a desktop's, and a kneeling figure's skirt, which went 3.03 cm into
    // a phone's where its hem was not looked at (HEMS). And the crowds the two sweeps below found the most on, with the people the
    // crowd now deals, its new hair, hats and bags among them (FURTHER): every figure as broad as any may be and every standing one
    // turning (`widestTurning`), a figure turning on the spot 2.69 cm into a television's ground (677); turning, one 2.64 into a
    // phone's (35); as dealt, a kneeling figure 2.51 into a phone's (40); and every figure as broad as any may be (`widest`), a
    // kneeling figure's knee 4.67 over a television's ground (657) and 4.14 over a desktop's (646).
    const STRESS: [string, string, number][] = [["turning", "phone", 59], ["turning", "desktop", 18], ["turning", "phone", 7], ["holding", "desktop", 3],
      ["holding", "phone", 24], ["holding", "tv", 30], ["stout", "desktop", 55], ["stout", "tv", 49], ["stout", "desktop", 47], ["", "tv", 38], ["", "desktop", 56],
      ["", "phone", 36]];
    const FURTHER: [string, string, number][] = [["widestTurning", "tv", 677], ["turning", "phone", 35], ["", "phone", 40], ["widest", "tv", 657], ["widest", "desktop", 646]];
    const turns = (f: Figure, state: string) => state === "dancing standing" && MOVES[f.wear.y % 8] === "spin";
    const holds = (f: Figure, state: string) => state === "dancing seated" && Math.floor(f.wear.y / 8) % 8 === 1;
    const low: Record<string, number> = {}, high: Record<string, number> = {}, lowFurther: Record<string, number> = {}, highFurther: Record<string, number> = {};
    let looked = 0, lying = 0, broadest = 0;
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    const budgets = Object.fromEntries(["desktop", "tv", "phone"].map((tier) => [tier, budgetFor(tier) as { crowd: number; grid: number }]));
    vi.unstubAllGlobals();
    for (const [tier, small] of [["desktop", false], ["tv", true], ["phone", true]] as const) {
      const surface = surfaceOf(budgets[tier].grid), count = budgets[tier].crowd;
      const jobs = [...TWELVE.map((seed) => [seed, "", () => true]), ...(tier === "tv" ? MORE : []).map((seed) => [seed, "", turns]),
        ...STRESS.filter(([, t]) => t === tier).map(([mix, , seed]) => [seed, mix, mix === "holding" ? holds : turns]),
        ...FURTHER.filter(([, t]) => t === tier).map(([mix, , seed]) => [seed, mix, turns, true])] as [number, string, (f: Figure, state: string) => boolean, boolean?][];
      for (const [seed, mix, dances, further] of jobs) {
        const lows = further ? lowFurther : low, highs = further ? highFurther : high;
        const c = buildCrowd(new THREE.Scene(), { count, path, line, landmarks: [], plain: small, seed, surface, mix: MIXES[mix] }), e = c.each;
        const near = verticesOf(c.figure).filter((v) => v.mark.x !== 7 && (v.y < 0.95 || v.mark.x === 3 || v.mark.x === 4));
        for (const f of figuresOf(c)) if (SITS[Math.floor(Math.floor(f.wear.y / 16384) / 16)] === "recline") { lying += 1; broadest = Math.max(broadest, e.aSize[4 * f.i] * lyingOf(e.aBody[4 * f.i + 3])); }
        const poses: [string, Pose][] = [["standing", { beat: 0, dance: 0 }], ["seated", { beat: 0, dance: 0, sit: 1 }],
          ...[0.5, 1, 1.5, 3].map((beat): [string, Pose] => ["dancing seated", { beat, dance: 1.6, sit: 1 }]),
          ...[0.5, 1, 1.5, 3].map((beat): [string, Pose] => ["dancing standing", { beat, dance: 1.6 }])];
        for (const f of figuresOf(c)) for (const [state, pose] of poses) {
          if ((state === "standing" || state === "dancing standing") && f.fig.x === 1) continue;
          if (state.startsWith("dancing") && !dances(f, state)) continue;
          const [wide, tall, turn] = e.aSize.slice(4 * f.i, 4 * f.i + 3), cos = Math.cos(turn), sin = Math.sin(turn), place = f.place!;
          const sits = SITS[Math.floor(Math.floor(f.wear.y / 16384) / 16)], rests = (state === "standing") === (f.fig.x === 0), lowest: Record<string, number> = {};
          for (const v of near.filter((v) => wears(f, v))) {
            const p = put(f, v, pose), x = place.x + wide * (cos * p.x + sin * p.z), z = place.z + wide * (cos * p.z - sin * p.x), key = `${tier} ${state}`;
            const over = place.y + tall * p.y - surface(x, z), side = v.x > 0 ? "right" : "left";
            const turning = state === "dancing standing" && v.mark.x === 2 && MOVES[f.wear.y % 8] === "spin" ? `${key}, its feet turning` : key;
            lows[turning] = Math.min(lows[turning] ?? Infinity, over);
            looked += 1;
            if (!rests || state === "dancing seated") continue;
            const contact = v.mark.x === 2 ? `foot ${side}` : state !== "seated" ? null
              : sits !== "kneel" && v.mark.x <= 1 && Math.abs(p.z - (SIT_POSE as Record<string, { ahead: number }>)[sits].ahead) < 0.15 ? "seat"
              : sits === "kneel" && v.mark.x === 1 && p.z > 0.25 ? `knee ${side}`
              : (sits === "back" || sits === "recline") && (v.mark.x === 3 || v.mark.x === 4) ? `hand ${side}` : null;
            if (contact) lowest[contact] = Math.min(lowest[contact] ?? Infinity, over);
          }
          for (const [contact, over] of Object.entries(lowest)) {
            const key = `${tier} ${state === "seated" ? sits : MOVES[f.wear.y % 8] === "spin" ? "turning" : "standing"} ${contact.split(" ")[0]}`;
            highs[key] = Math.max(highs[key] ?? -Infinity, over);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(6e6);
    expect(lying).toBeGreaterThan(10);
    expect(broadest).toBeLessThanOrEqual(own.hang - BEAR_TAIL);
    // Standing and dancing, a trouser's cuff, which tipped with the lean, went 9 cm into the ground, and a skirt flared out flat as
    // its figure turned 5.5 cm: neither does now, the cuff staying level and the hem rising as it flares. And where only a figure's
    // contacts were looked at, what reaches out past them went into a television's or a phone's ground, which folds between points
    // further apart: a flared cuff 3.9 cm, a kneeling figure's skirt 5.5, and the feet of one turning on the spot, which sweep round
    // its middle, 6.2; now they are looked at too (nearing). And a seated hand that held a pole or a string hung at it 6 cm into the
    // ground beside the figure; it holds them higher now (HOLD_UP).
    for (const [key, under] of Object.entries(low)) expect([key, under > -0.03]).toEqual([key, true]);
    expect(Object.keys(low).length).toBe(15);
    // A seat with its knees up was dealt anywhere, and one that turns on the spot turned anywhere, its feet as high as a bump under
    // its sweep: they stood up to 4.4 and 4.8 cm over the ground on these days, and on others 7.4 and 4.9. Each is dealt now only
    // where it fits (stances, buildCrowd); and a hand a figure leans or lies back on leans with the ground as far as it is pressed
    // onto it, which over a steep slope across stood it 5 cm over. On sixty days' crowds as each tier builds them, of the people as
    // they come, and with every standing figure turning, every figure stout, and every standing one holding a pole or a string, 720
    // crowds, nothing went more than 2.74 cm into the ground and no contact stood more than 3.92 over it. On eighty days more (540 to
    // 579, 640 to 679), as dealt, stout, every figure as broad as any may be, and that with every standing one turning, 960 crowds,
    // they went 3.37 cm into it and 4.49 over it (#207's text). With the people the crowd deals now, who hold things up over the heads,
    // the same 720 crowds went 2.46 cm into it and 4.02 over it, and the 960 2.85 and 4.09. So the rest are held to 3 and 4 cm, and
    // the five crowds of the two sweeps that went furthest, the deepest of them and the four that stood a contact over 4 cm, to 3.5 and
    // 4.6 cm, the deepest past 2.8 cm and the highest past 4. Each bound is a sweep's most, not one any day must keep. Held to 3.5 and 4.6
    // everywhere, the test let go a flared cuff's guard (CUFFS) and a seat's hands leaning back out with its shoulders (touching).
    // With the crowd's new hair, hats and bags, other people stand at these seats again, and the two sweeps were run anew: the 720
    // crowds went 2.64 cm into the ground and stood a contact 3.83 over it, and the 960 2.69 and 4.67, a kneeling figure's knee on a
    // television's ground with every figure as broad as any may be (657). So the rest are held to 3 and 4 cm as before; and the five
    // crowds the sweeps now went furthest on, the deepest three and the two that stood a contact over 4 cm, to 3 cm, the rest's bound,
    // and 4.7, the deepest past 2.6 cm and the highest past 4.6.
    for (const [key, over] of Object.entries(high)) expect([key, over < 0.04]).toEqual([key, true]);
    for (const [key, under] of Object.entries(lowFurther)) expect([key, under > -0.03]).toEqual([key, true]);
    for (const [key, over] of Object.entries(highFurther)) expect([key, over < 0.047]).toEqual([key, true]);
    expect(Math.min(...Object.values(lowFurther))).toBeLessThan(-0.026);
    expect(Math.max(...Object.values(highFurther))).toBeGreaterThan(0.046);
    // Every tier's feet standing, and turning; seated, every stance's seat or knees and feet, and the hands of those that lean back.
    expect(Object.keys(high).length).toBe(3 * (2 + 2 * 5 + 2 + 2));
  }, 180000);

  it("shows a seated figure's legs from behind it, its knees fallen apart out past its hips, or the arms it leans back on, but for what a pack on its back hides", () => {
    // A seated figure facing away drew its back, its hips and its arms hanging to the ground beside them, its knees and feet hidden
    // behind it: on CI's crowd stills one near the camera read as a torso cut off at the waist on the hill (#203). Each seated figure
    // of three shows' crowds, as a desktop draws them and as a phone does, drawn alone in its own units by a small depth-tested raster
    // of the triangles it wears, from behind and 30 degrees to either side of that, looking 15 and 30 degrees down: of what is seen,
    // the share that is its legs, its feet or a skirt over them. Before, it was nothing straight from behind at 30 degrees down, and
    // the knees together give that still. One that leans back on its hands, or lies back, shows its arms going down to the ground
    // behind it, which hold it up, before its legs: of it, the share that is its legs or its arms. A poncho hides much of what the
    // knees show, and more over a pack or a bedroll, so each cover has its own bar: none, a pack or a bedroll, a poncho, a poncho over
    // one of those. The bars are to hold for any mix of people, so on a desktop's crowds each seated figure is also looked at in each
    // of the other covers it could wear sitting as it does (a full poncho, not a shawl, and none with its knees up or hugging them:
    // stances) from straight behind, where every cover showed its least on thirty days' crowds with every seated figure given each
    // cover in turn (MIXES, #207's text): 7.3, 8.6, 5.4 and 2.8 %. There, hugging its knees with its feet together, a figure with a
    // pack showed 0.6 % of its legs, and one in a full poncho hugging them still did; and one day's crowd of that mix is looked at
    // here too. And with its knees up in a full poncho, one showed 2.19 % (seed 88, here as dealt).
    const N = 64, least: Record<string, number> = {}, COVER = (PART.PONCHO as number) | (PART.PACK as number) | (PART.ROLL as number);
    const coverOf = (parts: number) => ((parts & (PART.PONCHO as number)) !== 0 ? ((parts & COVER) !== PART.PONCHO ? "poncho and packed" : "poncho") : (parts & COVER) !== 0 ? "packed" : "uncovered");
    const BAR: Record<string, number> = { uncovered: 0.06, packed: 0.06, poncho: 0.045, "poncho and packed": 0.025 };
    let figures2 = 0;
    const covered = buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [], seed: 10, mix: MIXES.covered });
    const day88 = buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [], seed: 88 });
    for (const [c, forced] of [...SHOWS.flatMap(({ desktop, phone: small }) => [[desktop, true], [small, false]]), [covered, true], [day88, true]] as [typeof crowd, boolean][]) {
      const position = c.figure.getAttribute("position"), mark = c.figure.getAttribute("aMark"), corners: Vertex[] = [];
      for (let k = 0; k < position.count; k++) corners.push({ x: position.getX(k), y: position.getY(k), z: position.getZ(k), mark: vec(mark, k) });
      for (const f of figuresOf(c).filter((f) => f.fig.x === 1)) {
        figures2 += 1;
        const sits = SITS[Math.floor(Math.floor(f.wear.y / 16384) / 16)], leans = ["back", "recline"].includes(sits);
        const own = corners.map((v) => (wears(f, v) ? { ...put(f, v, { beat: 0, dance: 0, sit: 1 }), legs: [1, 2, 5].includes(v.mark.x) || (leans && [3, 4].includes(v.mark.x)) } : null));
        const unshawled = { ...f, wear: { ...f.wear, y: f.wear.y - (Math.floor(f.wear.y / 64) & CUT.SHAWL ? 64 * CUT.SHAWL : 0) } };
        const others = !forced ? [] : [0, PART.PACK as number, PART.PONCHO as number, (PART.PONCHO as number) | (PART.PACK as number)]
          .filter((bits) => coverOf(bits) !== coverOf(f.wear.x) && !((sits === "hug" || sits === "knees") && (bits & (PART.PONCHO as number)) !== 0)).map((bits) => ({ ...unshawled, wear: { ...unshawled.wear, x: (f.wear.x & ~COVER) | bits } }));
        for (const [g, turns] of [[f, [-30, 0, 30]], ...others.map((g) => [g, [0]])] as [Figure, number[]][]) for (const turn of turns) for (const down of [15, 30]) {
          // Only the covers' own corners move with the cover.
          const posed = g === f ? own : corners.map((v, k) => (!wears(g, v) ? null : (v.mark.y & COVER) === 0 ? own[k] : { ...put(g, v, { beat: 0, dance: 0, sit: 1 }), legs: false }));
          const t = (turn * Math.PI) / 180, e = (down * Math.PI) / 180;
          const ahead = [Math.sin(t) * Math.cos(e), -Math.sin(e), Math.cos(t) * Math.cos(e)], right = [Math.cos(t), 0, -Math.sin(t)];
          const up = [ahead[1] * right[2] - ahead[2] * right[1], ahead[2] * right[0] - ahead[0] * right[2], ahead[0] * right[1] - ahead[1] * right[0]];
          const depth = new Float64Array(N * N).fill(Infinity), legs = new Uint8Array(N * N);
          for (let k = 0; k < posed.length; k += 3) {
            const tri = [posed[k], posed[k + 1], posed[k + 2]];
            if (tri.some((q) => q === null)) continue;
            const on = tri.map((q) => [((q!.x * right[0] + q!.y * right[1] + q!.z * right[2] + 0.8) / 1.6) * N, ((q!.x * up[0] + q!.y * up[1] + q!.z * up[2] + 0.6) / 1.8) * N, q!.x * ahead[0] + q!.y * ahead[1] + q!.z * ahead[2]]);
            const area = (a: number[], b: number[], c2: number[]) => (b[0] - a[0]) * (c2[1] - a[1]) - (b[1] - a[1]) * (c2[0] - a[0]), whole = area(on[0], on[1], on[2]);
            if (Math.abs(whole) < 1e-12) continue;
            const x0 = Math.max(0, Math.floor(Math.min(...on.map((q) => q[0])))), x1 = Math.min(N - 1, Math.ceil(Math.max(...on.map((q) => q[0]))));
            const y0 = Math.max(0, Math.floor(Math.min(...on.map((q) => q[1])))), y1 = Math.min(N - 1, Math.ceil(Math.max(...on.map((q) => q[1]))));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
              const at2 = [x + 0.5, y + 0.5], w = [area(on[1], on[2], at2) / whole, area(on[2], on[0], at2) / whole, area(on[0], on[1], at2) / whole];
              if (w[0] < 0 || w[1] < 0 || w[2] < 0) continue;
              const d = w[0] * on[0][2] + w[1] * on[1][2] + w[2] * on[2][2];
              if (d < depth[y * N + x]) { depth[y * N + x] = d; legs[y * N + x] = tri[0]!.legs ? 1 : 0; }
            }
          }
          let seen = 0, ofLegs = 0;
          for (let k = 0; k < N * N; k++) if (depth[k] < Infinity) { seen += 1; ofLegs += legs[k]; }
          const key = `${coverOf(g.wear.x)}, ${turn} ${down}`;
          least[key] = Math.min(least[key] ?? 1, ofLegs / seen);
        }
      }
    }
    expect(figures2).toBeGreaterThan(150);
    for (const cover of Object.keys(BAR)) for (const down of [15, 30]) expect(least[`${cover}, 0 ${down}`]).toBeDefined();
    expect(Object.keys(least).filter((key) => key.startsWith("uncovered")).length).toBe(6);
    for (const [key, share] of Object.entries(least)) expect([key, share > BAR[key.split(",")[0]]]).toEqual([key, true]);
  }, 60000);
});

describe("the crowd's seats on the hill", () => {
  it("tells each figure how far the ground falls from its seat to where its seated feet rest, ahead of it the way it faces, in its own units", () => {
    const fig = new THREE.BufferAttribute(crowd.each.aFig, 4);
    expect(crowd.mesh.geometry.getAttribute("aFig").itemSize).toBe(4);
    // It is the fall of the plane the figure lies on (groundUnder), which fits the hill where the figure rests on it, standing or
    // seated as its seat has it: within a hundredth of a unit of the hill's own fall from the seat to FOOT[0] ahead.
    const turn = new THREE.Quaternion(), forward = new THREE.Vector3();
    let falls = 0, apart = 0;
    for (let i = 0; i < crowd.count; i++) {
      matrix.fromArray(crowd.each.matrix, 16 * i);
      matrix.decompose(at, turn, size);
      forward.set(0, 0, 1).applyQuaternion(turn).multiplyScalar(FOOT[0] * size.z);
      const fall = (height(at.x, at.z) - height(at.x + forward.x, at.z + forward.z)) / size.y;
      const [wide, tall, face] = crowd.each.aSize.slice(4 * i, 4 * i + 3), cos = Math.cos(face), sin = Math.sin(face);
      const ground = (x: number, z: number) => height(at.x + wide * (cos * x + sin * z), at.z + wide * (cos * z - sin * x));
      const stance = Math.floor(crowd.each.aWear[4 * i + 1] / 16384), sits = SITS[Math.floor(stance / 16)], seated = fig.getX(i) === 1;
      const worn = { parts: crowd.each.aWear[4 * i], style: crowd.each.aWear[4 * i + 1], wide: crowd.each.aBody[4 * i + 1] };
      expect(fig.getW(i)).toBeCloseTo(groundUnder(ground, tall, seated ? sits : "stand", seated ? "stand" : sits, worn).drop, 5);
      apart = Math.max(apart, Math.abs(fig.getW(i) - fall));
      // The hill never falls or rises further ahead of a seat than the feet are let to follow.
      expect(fig.getW(i)).toBeGreaterThanOrEqual(DROP[0]);
      expect(fig.getW(i)).toBeLessThanOrEqual(DROP[1]);
      if (fall > 0.02) falls += 1;
    }
    // The figures face the stage, down the hill: for most of them the ground falls away ahead.
    expect(falls).toBeGreaterThan(crowd.count / 2);
    expect(apart).toBeLessThan(0.01);
  });
});
