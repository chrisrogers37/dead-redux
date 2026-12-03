// Bodies: what a figure wears fits it, joins it and holds what it holds, in every stance. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it } from "vitest";
import { BIG, Figure, Pose, SHOWS, STATES, Vec, Vertex, arms2, beatsOf, carries, carrying, clamp, coatedOn, cross3, crowd, dot3, figuresOf, flat, hills, inLoop, lowest, mean, own, phone, plain, put, rich, runTones, seat, standard, sub, through, unit3, vec, wears } from "./crowd-shared";
import {
  CUT, FORMS, formOfMark, ARM_RINGS, HANG, HIP_X, LEG_RINGS, TORSO, KNEES, LEG, MOVES, PART, PROP_EVERY, dressOn, HAIRS, SKIN, HOOD_ROPE, TINT, RIG,
  SHOULDER_X, SHOULDER_Y, SITS, STANDS, TINTS, tone, TOP,
} from "../../../public/world/crowd.js";

describe("the crowd's shader", () => {
  it("joins each limb to the body with no gap, in every stance, standing and seated, at every build: an arm turns inside its shoulder, a leg's closed top rides the hips, and an elbow or a knee bends at one ring its two halves share", () => {
    // The builds at the ends of what people() deals (girth, shoulders, legs, head: aBody): the standard figure's, the slightest's on
    // the shortest legs, the stoutest's on the longest, the broadest's, a pear's, and a child's, its head the largest.
    const BUILDS: Vec[] = [{ x: 1, y: 1, z: 1, w: 1 }, { x: 0.82, y: 0.8, z: 0.93, w: 0.95 }, { x: 1.6, y: 1.04, z: 1.07, w: 1.05 }, { x: 1.12, y: 1.04, z: 1, w: 1 },
      { x: 1.4, y: 0.8, z: 0.93, w: 1 }, { x: 1.05, y: 0.88, z: 0.86, w: 1.32 }];
    // Every way of standing with a way of moving that leaves its arms to it and one that shifts its weight, every way of sitting, and
    // a clap and a spin, which move the arms and the hips the most.
    const ROWS: [string, string, string][] = [...(STANDS as string[]).flatMap((stand) => ["watch", "shift"].map((m) => [m, stand, "knees"] as [string, string, string])),
      ...(SITS as string[]).map((sit) => ["bob", "square", sit] as [string, string, string]), ["clap", "square", "knees"], ["spin", "square", "knees"], ["sway", "square", "knees"]];
    const at = (x: number, y: number, rig: number, tint: number): Vertex => ({ x, y, z: 0, mark: { x: rig, y: 0, z: tint, w: 0 } });
    const where = (f: Figure, v: Vertex, pose: Pose) => { const p = put(f, v, pose); return [p.x, p.y, p.z]; };
    const apart = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const beats = through.filter((_, k) => k % 10 === 0);
    let shoulder = 0, hip = 0, looked = 0;
    for (const body of BUILDS) for (const [move, stand, sit] of ROWS) for (const [, pose] of STATES) {
      const f = { ...carrying("none", move, { stance: { stand, sit } }), body };
      looked += 1;
      for (const beat of beats) for (const k of [0, 1]) {
        const side = 2 * k - 1, now = { ...pose, beat };
        // The arm turns about the middle of its shoulder's ball, part of the body, and its open top stays inside the ball, 0.064 round.
        const ball = where(f, at(side * SHOULDER_X, SHOULDER_Y, RIG.BODY, TINT.TOP), now);
        for (const v of arms2[k].top) shoulder = Math.max(shoulder, apart(where(f, v, now), ball));
        // The leg turns about its hip, where the body's own point there goes: its top's middle, widened by the build as the shader
        // widens a leg, and the body's at that height, which the build's belly widens.
        const thick = 1 + 0.5 * (body.x - 1), belly = 1 + (body.x - 1) * clamp(1 - Math.abs(LEG - 1.02) / 0.4, 0, 1);
        const top = where(f, at(side * HIP_X, LEG, RIG.LEG, TINT.LEGS), now), hips = where(f, at((side * HIP_X * (0.5 + 0.5 * thick)) / belly, LEG, RIG.BODY, TINT.LEGS), now);
        hip = Math.max(hip, apart(top, hips));
      }
    }
    // A limb's colour changes at one ring of its one tube, the faces over it and those under it each in their own colour sharing its
    // corners, so nothing opens between them: on a desktop at the sleeve's and the shorts' hems, and the elbow and the knee, which the
    // shader bends and mitres, are each one colour, the forearm's and the shin's; on a phone and a television, which leave those hems
    // out, at the elbow and the knee. The band under a hem's ring was its cloth's, and the cloth ended at the joint, under the hem.
    const bend = (rigs: number[], y: number, geo = crowd.figure) => {
      const position = geo.getAttribute("position"), marked = geo.getAttribute("aMark"), tints = new Map<string, Set<number>>();
      for (let i = 0; i < position.count; i++) {
        if (!rigs.includes(marked.getX(i)) || marked.getY(i) !== 0 || Math.abs(position.getY(i) - y) > 1e-6) continue;
        const key = [position.getX(i), position.getZ(i)].map((c) => c.toFixed(5)).join();
        if (!tints.has(key)) tints.set(key, new Set());
        tints.get(key)!.add(marked.getZ(i) % TINTS);
      }
      return [...tints.values()].map((set) => [...set].sort((a, b) => a - b).join());
    };
    const [, [sleeveHem], [elbow]] = ARM_RINGS, [, [shortsHem]] = LEG_RINGS;
    expect(bend([3, 4], SHOULDER_Y - sleeveHem)).toEqual(Array(12).fill(`${TINT.TOP},${TINT.FOREARM}`));
    expect(bend([1], shortsHem)).toEqual(Array(12).fill(`${TINT.LEGS},${TINT.SHIN}`));
    expect(bend([3, 4], SHOULDER_Y - elbow)).toEqual(Array(12).fill(`${TINT.FOREARM}`));
    expect(bend([1], LEG / 2)).toEqual(Array(12).fill(`${TINT.SHIN}`));
    expect(bend([3, 4], SHOULDER_Y - elbow, phone.figure)).toEqual(Array(10).fill(`${TINT.TOP},${TINT.FOREARM}`));
    expect(bend([1], LEG / 2, phone.figure)).toEqual(Array(12).fill(`${TINT.LEGS},${TINT.SHIN}`));
    expect(looked).toBe(BUILDS.length * ROWS.length * STATES.length);
    // An arm's top stays inside its shoulder's ball, 0.064 round, in every pose: its top ring is 0.056 round, and turns about the ball's
    // middle.
    expect(shoulder).toBeLessThan(0.058);
    // As a figure sways or shifts its weight its hips ride up on its legs, by 4 cm at the most, the stoutest dancing hardest: less than
    // the 5.5 cm a leg's closed top stands into the hips over their seat (LEG_RINGS, TORSO), so no seat comes off its legs.
    expect([hip > 0.03, hip < LEG_RINGS[0][0] - TORSO[TORSO.length - 1].y - 0.01]).toEqual([true, true]);
  }, 120000);

  it("fits what a figure wears to it, on a desktop and a phone: a coat's tail comes out of the torso and hangs outside both thighs in every stance, standing and seated, dancing and still; a hood lies round the neck from inside one shoulder to inside the other; and a fringe hangs from a poncho's hem", () => {
    // The joins test above reads the arms, the legs and the torso; these are the garments the figure was given with them, which hang
    // off it. Where the torso is: its rings (TORSO, those its tier keeps), each a loop of corners round it, and between two of them the
    // loop of each pair of corners at one turn round it; and how far a point stands inside its faces (+) or outside them (-).
    const torsoOf = (geo: typeof crowd.figure) => {
      const position = geo.getAttribute("position"), marked = geo.getAttribute("aMark"), body = (i: number) => marked.getX(i) === RIG.BODY && marked.getY(i) === 0;
      const at = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)], tenth = (q: number) => Math.round(q * 1e4) / 1e4 + 0;
      const heights = (TORSO as { y: number }[]).map(({ y }) => y).filter((y) => Array.from({ length: position.count }, (_, i) => i).some((i) => body(i) && Math.abs(position.getY(i) - y) < 1e-6));
      const rings = heights.map((y) => {
        const seen = new Map<string, number[]>();
        for (let i = 0; i < position.count; i++) {
          // Each ring's own corners, but the middle of the cap under the hips.
          if (body(i) && Math.abs(position.getY(i) - y) < 1e-6 && Math.hypot(position.getX(i), position.getZ(i)) > 0.01) seen.set(`${tenth(position.getX(i))} ${tenth(position.getZ(i))}`, at(i));
        }
        return [...seen.values()].sort((a, b) => Math.atan2(a[0], a[2]) - Math.atan2(b[0], b[2]));
      });
      const faces: number[][][] = [];
      for (let i = 0; i < position.count; i += 3) if (body(i) && [0, 1, 2].every((j) => heights.some((y) => Math.abs(position.getY(i + j) - y) < 1e-6))) faces.push([at(i), at(i + 1), at(i + 2)]);
      const onFace = (p: number[], [a, b, c]: number[][]) => {
        const ab = a.map((q, j) => b[j] - q), ac = a.map((q, j) => c[j] - q), n = unit3(cross3(ab, ac)), d = dot3(n, a.map((q, j) => p[j] - q));
        const flat = p.map((q, j) => q - d * n[j]), inFace = [[a, b], [b, c], [c, a]].every(([u, v]) => dot3(cross3(v.map((q, j) => q - u[j]), flat.map((q, j) => q - u[j])), n) >= 0);
        const toEdge = (u: number[], v: number[]) => { const e = v.map((q, j) => q - u[j]), t = clamp(dot3(e, p.map((q, j) => q - u[j])) / dot3(e, e), 0, 1); return Math.hypot(...p.map((q, j) => q - u[j] - t * e[j])); };
        return inFace ? Math.abs(d) : Math.min(toEdge(a, b), toEdge(b, c), toEdge(c, a));
      };
      const inside = (p: number[]) => {
        const k = heights.findIndex((y, j) => j + 1 < heights.length && y >= p[1] && heights[j + 1] <= p[1]);
        if (k < 0) return false;
        const t = (p[1] - heights[k + 1]) / (heights[k] - heights[k + 1]), loop = rings[k].map((q, j) => [rings[k + 1][j][0] + (q[0] - rings[k + 1][j][0]) * t, rings[k + 1][j][2] + (q[2] - rings[k + 1][j][2]) * t]);
        return inLoop([p[0], p[2]], loop);
      };
      expect(rings.every((ring) => ring.length === rings[0].length)).toBe(true);
      return (p: number[]) => (inside(p) ? 1 : -1) * Math.min(...faces.map((face) => onFace(p, face)));
    };
    const coat = (FORMS.SKIRT as string[]).indexOf("coat"), fringed = (FORMS.PONCHO as string[]).indexOf("fringed"), HOOD = PART.HOOD as number, PONCHO = PART.PONCHO as number;
    const xyz = (v: { x: number; y: number; z: number }) => [v.x, v.y, v.z], beats = through.filter((_, k) => k % 20 === 0);
    for (const [tier, verts, geo, of] of [["desktop", rich, crowd.figure, "desktop"], ["phone", plain, phone.figure, "phone"]] as const) {
      const into = torsoOf(geo);
      // A coat's tail: its top ring, at the ribs, inside the torso, so that the tail comes out of the shirt the coat is; each ring
      // under the one over it as a figure stands; and every corner of its rings from the hips down, at the hips (LEG, under the
      // thighs' closed tops), at the thigh and at its hem, outside both thighs, as every coat wearer of three shows'
      // crowds (coatedOn) stands, and sat each way of sitting, in the joins test's poses at eight beats of each, dancing, rising and still. On
      // level ground (aFig.w, aPlace.w): a slope moves each corner of the coat and of the thigh alike, by where it is, which keeps the
      // one outside the other but bends the planes this tells inside by.
      // A ring between two of the tail's bands holds each of its places once for each band (bandOf), for the light alone; the shader
      // stands the two alike (twins, below), so each place is looked at once.
      const tail = verts.filter((v) => v.mark.y === PART.SKIRT && formOfMark(v.mark.z) === coat), places = [...new Map(tail.map((v) => [`${v.x} ${v.y} ${v.z}`, v])).values()];
      const twins = tail.filter((v) => !places.includes(v)).map((v) => [v, places.find((u) => u.x === v.x && u.y === v.y && u.z === v.z)!] as const);
      const ribs = places.filter((v) => v.y > LEG + 0.01), under = places.filter((v) => v.y < LEG + 0.01), heights = [...new Set(tail.map((v) => v.y))].sort((a, b) => b - a);
      expect([tier, heights.length, ribs.length > 5]).toEqual([tier, 4, true]);
      // And the cloth between those rings, not only their corners: three points down each edge from a ring of the tail to the one
      // under it, where the faces between the corners stand as the shader poses them.
      const ringOf = (y: number) => [...new Map(tail.filter((v) => v.y === y).map((v) => [`${v.x} ${v.z}`, v])).values()].sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
      const down = heights.slice(1).map(ringOf), edges = down.slice(1).flatMap((lower, k) => lower.map((v, j) => [down[k][j], v]));
      expect([tier, down.every((ring) => ring.length > 5 && ring.length === down[0].length)]).toEqual([tier, true]);
      for (const v of ribs) expect([tier, "coat's top", v.x, into(xyz(v)) > 0.005]).toEqual([tier, "coat's top", v.x, true]);
      // Each thigh's rings from the hips down to the knee (LEG_RINGS, those its tier keeps), each a loop of corners in one order round
      // it; but at the knee, whose ring the vertex shader mitres between the thigh and the shin as it bends the knee, the ring the
      // thigh has just over it, unbent: the knee's corners a little of the way up to the ring over them, at 0.52 of the leg. The
      // shader stands all of these in parallel planes, which hold the leg's breadth, as it lays the thigh along its length.
      const unbent = 0.52 * LEG;
      const thighRings = [-1, 1].map((side) => {
        const leg = verts.filter((v) => v.mark.x === RIG.LEG && v.mark.y === 0 && side * v.x > 0 && Math.hypot(v.x - side * HIP_X, v.z) > 0.01);
        const ring = (y: number) => leg.filter((v) => Math.abs(v.y - y) < 1e-4).sort((a, b) => Math.atan2(a.x - side * HIP_X, a.z) - Math.atan2(b.x - side * HIP_X, b.z));
        const rings = (LEG_RINGS as number[][]).map(([y]) => ring(y)).filter((r, k) => r.length > 0 && LEG_RINGS[k][0] > LEG / 2 - 1e-4);
        const [over, knee] = rings.slice(-2), up = (unbent - knee[0].y) / (over[0].y - knee[0].y);
        return [...rings.slice(0, -1), knee.map((v, j) => ({ ...v, x: v.x + (over[j].x - v.x) * up, y: unbent, z: v.z + (over[j].z - v.z) * up }))];
      });
      expect([tier, thighRings.every((rings) => rings.length >= 2 && rings.every((r) => r.length >= 6 && r.length === rings[0].length))]).toEqual([tier, true]);
      // Whether a point is inside a thigh: between two of its rings as posed, in the plane parallel to theirs through it, inside the
      // loop that runs there from the one to the other.
      const middle = (ring: number[][]) => [0, 1, 2].map((j) => ring.reduce((sum, q) => sum + q[j], 0) / ring.length);
      const inThigh = (p: number[], rings: number[][][]) => rings.slice(1).some((lower, k) => {
        const upper = rings[k], a = middle(upper), b = middle(lower);
        const n = unit3(upper.reduce((sum, q, j) => cross3(sub(q, a), sub(upper[(j + 1) % upper.length], a)).map((w, m) => sum[m] + w), [0, 0, 0]));
        const s = dot3(n, sub(p, a)) / dot3(n, sub(b, a));
        if (!(s >= 0 && s <= 1)) return false;
        const loop = upper.map((q, j) => q.map((w, m) => w + (lower[j][m] - w) * s)), c = a.map((w, m) => w + (b[m] - w) * s);
        const e1 = unit3(sub(loop[0], c)), e2 = cross3(n, e1), flat = (q: number[]) => [dot3(sub(q, c), e1), dot3(sub(q, c), e2)];
        return inLoop(flat(p), loop.map(flat));
      });
      // And how far a point outside a thigh stands off it, in that plane, where it stands between two of its rings.
      const offThigh = (p: number[], rings: number[][][]) => Math.min(...rings.slice(1).map((lower, k) => {
        const upper = rings[k], a = middle(upper), b = middle(lower);
        const n = unit3(upper.reduce((sum, q, j) => cross3(sub(q, a), sub(upper[(j + 1) % upper.length], a)).map((w, m) => sum[m] + w), [0, 0, 0]));
        const s = dot3(n, sub(p, a)) / dot3(n, sub(b, a));
        if (!(s >= 0 && s <= 1)) return Infinity;
        const loop = upper.map((q, j) => q.map((w, m) => w + (lower[j][m] - w) * s)), c = a.map((w, m) => w + (b[m] - w) * s);
        const e1 = unit3(sub(loop[0], c)), e2 = cross3(n, e1), flat = (q: number[]) => [dot3(sub(q, c), e1), dot3(sub(q, c), e2)], [px, pz] = flat(p);
        return Math.min(...loop.map(flat).map((u, j, all) => {
          const w = all[(j + 1) % all.length], ex = w[0] - u[0], ez = w[1] - u[1], t = clamp(((px - u[0]) * ex + (pz - u[1]) * ez) / (ex * ex + ez * ez), 0, 1);
          return Math.hypot(px - u[0] - t * ex, pz - u[1] - t * ez);
        }));
      }));
      // Seated, a coat's tail lies over the thighs before the hips (COAT_SAT): of its corners there and the cloth between them, the
      // nearest a thigh in each pose stands 7 mm to 7 cm off it. Laid 0.3 flatter before, it came within 5 mm of one; as flat as a
      // skirt, into them.
      const before = [...under.filter((v) => v.z > 0.01).map((v) => [v, v, 0] as const), ...edges.filter(([u, l]) => u.z > 0.01 && l.z > 0.01).flatMap(([u, l]) => [0.25, 0.5, 0.75].map((q) => [u, l, q] as const))];
      let nearest = Infinity, farthest = 0;
      const wearers = coatedOn(of).flatMap((c) => figuresOf(c)).filter((f) => carries(f, PART.SKIRT as number, coat));
      expect([tier, wearers.length > 20, before.length > 10, twins.length > 5]).toEqual([tier, true, true, true]);
      let posed = 0, flattest = 0, pressed = 0;
      const inside: string[] = [];
      for (const one of wearers) for (const sat of [-1, ...SITS.map((_, k) => k)]) {
        const level = { ...one, fig: { ...one.fig, w: 0 }, place: { ...(one.place ?? flat), w: 0 } };
        const f = sat < 0 ? level : { ...level, fig: { ...level.fig, x: 1 }, wear: { ...one.wear, y: (one.wear.y % 262144) + 262144 * sat } };
        for (const [name, state] of STATES) for (const beat of beats) {
          const pose = { ...state, beat }, at = (v: Vertex) => xyz(put(f, v, pose));
          if (one === wearers[0]) for (const [v, u] of twins) expect([tier, f.i, name, beat, at(v)]).toEqual([tier, f.i, name, beat, at(u)]);
          if (f.fig.x <= 0.5 && !state.sit) {
            const fall = heights.map((y) => { const ring = tail.filter((v) => v.y === y).map((v) => at(v)[1]); return ring.reduce((sum, q) => sum + q, 0) / ring.length; });
            expect([tier, f.i, fall.every((y, k) => k === 0 || y < fall[k - 1])]).toEqual([tier, f.i, true]);
          }
          // Each ring as posed lies in its plane, to a millimetre and a half, as far as the ground holds a seated figure's hip up out of
          // it; but a kneeling figure's knee, which the shader presses onto the ground as far as each corner of it is near it, bends it.
          const kneeling = (f.fig.x > 0.5 || state.sit) && SITS[Math.floor(f.wear.y / 262144)] === "kneel";
          const posedThighs = thighRings.map((rings) => rings.map((ring) => ring.map(at)));
          if (f.fig.x > 0.5 || state.sit) {
            const off = Math.min(...before.map(([u, l, q]) => { const a = at(u), b = at(l); return Math.min(...posedThighs.map((rings) => offThigh(a.map((w, m) => w + (b[m] - w) * q), rings))); }));
            if (off < Infinity) { nearest = Math.min(nearest, off); farthest = Math.max(farthest, off); }
          }
          for (const posedRings of posedThighs) {
            for (const ring of posedRings) {
              const c = middle(ring), n = unit3(cross3(sub(ring[0], c), sub(ring[2], c))), off = Math.max(...ring.map((q) => Math.abs(dot3(n, sub(q, c)))));
              if (kneeling) pressed = Math.max(pressed, off);
              else flattest = Math.max(flattest, off);
            }
            for (const v of under) if (inThigh(at(v), posedRings)) inside.push(`${f.i} ${sat < 0 ? "as dealt" : SITS[sat]} ${name} ${beat.toFixed(2)}: ${v.x.toFixed(3)} ${v.y.toFixed(2)} ${v.z.toFixed(3)}`);
            for (const [upper, lower] of edges) {
              const a = at(upper), b = at(lower);
              for (const s of [0.25, 0.5, 0.75]) if (inThigh(a.map((q, m) => q + (b[m] - q) * s), posedRings)) inside.push(`${f.i} ${sat < 0 ? "as dealt" : SITS[sat]} ${name} ${beat.toFixed(2)}: ${s} of ${upper.x.toFixed(3)} ${upper.y.toFixed(2)} ${upper.z.toFixed(3)} to ${lower.y.toFixed(2)}`);
            }
          }
          posed += 1;
        }
      }
      expect([tier, posed > 1000, flattest < 0.0015, pressed < 0.02, inside.slice(0, 20), inside.length]).toEqual([tier, true, true, true, [], 0]);
      expect([tier, nearest > 0.007, farthest < 0.07]).toEqual([tier, true, true]);
      const position = geo.getAttribute("position"), marked = geo.getAttribute("aMark"), corner = (i: number): Vertex => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), mark: vec(marked, i) });
      // A hood (HOOD_ROPE): each end ring inside the shoulder it lies on, its point and every corner; and each ring between, over the
      // shoulders and round the back of the neck, on them, a corner of it touching them, and not through them, its point outside and
      // no corner 2 cm into them; and no thicker, from its deepest corner to its farthest, than the neck is broad at its foot (TORSO),
      // as a roll of cloth lies round it. At rest, as the hood's corners and the torso's go together with the body (RIG.BODY) and the
      // shoulders' breadth. (A hood's middle ring 9 cm round went 3 to 4 cm into the neck and stood 15 cm thick.)
      const hood = verts.filter((v) => v.mark.y === HOOD), { points, radii } = HOOD_ROPE as { points: number[][]; radii: number[] };
      points.forEach((point, k) => {
        const depth = hood.filter((v) => Math.abs(Math.hypot(v.x - point[0], v.y - point[1], v.z - point[2]) - radii[k]) < 1e-4).map((v) => into(xyz(v)));
        expect([tier, k, depth.length >= 4]).toEqual([tier, k, true]);
        if (k === 0 || k === points.length - 1) expect([tier, k, into(point) > 0, Math.min(...depth) > 0]).toEqual([tier, k, true, true]);
        else expect([tier, k, into(point) < 0, Math.max(...depth) > 0, Math.max(...depth) < 0.02, Math.max(...depth) - Math.min(...depth) < 2 * (TORSO as { rx: number }[])[1].rx]).toEqual([tier, k, true, true, true, true]);
      });
      // A fringe: each tongue's two top corners on the poncho's hem, between two of the hem's corners, wherever the figure's build
      // and a shawl's raised hem put them; and its tip hanging a centimetre or more under the middle of them, though seated the hem
      // tips with the figure, one of its tops 6 cm under the other. Every fringed poncho's wearer of three shows' crowds, at rest.
      const tongues: Vertex[][] = [];
      for (let i = 0; i < position.count; i += 3) {
        const [a, tip, b] = [corner(i), corner(i + 1), corner(i + 2)];
        if (a.mark.y !== PONCHO || formOfMark(a.mark.z) !== fringed) continue;
        if (Math.abs(tip.x - (a.x + b.x) / 2) < 1e-5 && Math.abs(tip.z - (a.z + b.z) / 2) < 1e-5 && tip.y < (a.y + b.y) / 2 - 0.01) tongues.push([a, tip, b]);
      }
      const hem = verts.filter((v) => v.mark.y === PONCHO && formOfMark(v.mark.z) === fringed && v.y < 1.3 && !tongues.some(([, tip]) => tip.x === v.x && tip.y === v.y && tip.z === v.z));
      const ponchos = SHOWS.flatMap(({ [of]: c }) => figuresOf(c)).filter((f) => carries(f, PONCHO, fringed));
      expect([tier, tongues.length >= 16, hem.length >= 8, ponchos.length > 5]).toEqual([tier, true, true, true]);
      let furthest = 0;
      for (const f of ponchos) {
        const still = { beat: 0, dance: 0, still: 1 }, loop = hem.map((v) => xyz(put(f, v, still))).sort((p, q) => Math.atan2(p[0], p[2]) - Math.atan2(q[0], q[2]));
        const offHem = (p: number[]) => Math.min(...loop.map((u, j) => { const w = loop[(j + 1) % loop.length], e = sub(w, u), t = dot3(e, e) > 0 ? clamp(dot3(e, sub(p, u)) / dot3(e, e), 0, 1) : 0; return Math.hypot(...p.map((q, k) => q - u[k] - t * e[k])); }));
        for (const [a, tip, b] of tongues) {
          const [pa, pt, pb] = [a, tip, b].map((v) => xyz(put(f, v, still)));
          furthest = Math.max(furthest, offHem(pa), offHem(pb));
          expect([tier, f.i, pt[1] < (pa[1] + pb[1]) / 2 - 0.01]).toEqual([tier, f.i, true]);
        }
      }
      expect([tier, furthest < 0.002]).toEqual([tier, true]);
    }
  }, 240000);

  it("keeps a hand at what it holds through every state: the pole of a flag, a balloon's string, the legs of a child on the shoulders, a drum", () => {
    // How far the middle of each holding hand stands from the nearest corner of the thing, through the eight beats of every state,
    // whichever way the figure moves. The build-up lifts every other arm overhead; these keep hold, as they do seated and while the
    // parting holds the figure still. A drummer's hands tap, so they come and go by a hand's breadth.
    const piece = (bit: number, of: (v: Vertex) => boolean = () => true) => rich.filter((v) => v.mark.y === bit && of(v));
    const HELD: [string, number[], Vertex[], number][] = [
      ["flag", [1], piece(PART.POLE as number), 0.08],
      ["balloon", [1], piece(PART.BALLOON as number, (v) => v.mark.w < 0.05), 0.08],
      ["rider", [0, 1], piece(PART.RIDER as number, (v) => v.mark.z === 1), 0.08],
      ["drum", [0, 1], piece(PART.DRUM as number), 0.15],
    ];
    const far: string[] = [], reach: Record<string, number> = {};
    for (const [prop, hands2, thing, most] of HELD) {
      expect([prop, thing.length >= 3]).toEqual([prop, true]);
      for (const move of MOVES as string[]) for (const [state, pose] of STATES) for (const beat of [0.2, 1.1, 2.4, 3.3, 5.0, 6.7]) for (const k of hands2) {
        const f = carrying(prop, move), hand = { ...mean(f, arms2[k].hand, { ...pose, beat }) };
        const d = Math.min(...thing.map((v) => { const p = put(f, v, { ...pose, beat }); return Math.hypot(p.x - hand.x, p.y - hand.y, p.z - hand.z); }));
        reach[prop] = Math.max(reach[prop] ?? 0, d);
        if (d > most) far.push(`${prop}, ${move}, ${state}, ${k === 0 ? "left" : "right"}: ${d.toFixed(3)}`);
      }
    }
    expect(far).toEqual([]);
    // Each is a real hold, the hand within its own breadth of the thing or a tap's swing of the drum, and not a bound nothing reaches.
    expect(Object.values(reach).every((d) => d > 0.02)).toBe(true);
    expect(reach.drum).toBeGreaterThan(reach.rider);
    // The finger is the hand's own, and is out only while the arm is up: as the parting brings the arm down it is tucked into the fist.
    const tip = rich.filter((v) => v.mark.y === PART.FINGER).reduce(lowest), fingered = carrying("finger", "watch");
    const out = (pose: Pose) => { const t = { ...put(fingered, tip, pose) }, h = mean(fingered, arms2[1].hand, pose); return Math.hypot(t.x - h.x, t.y - h.y, t.z - h.z); };
    for (const pose of [{ beat: 0, dance: 1.2 }, { beat: 0, dance: 1.2, sit: 1 }, { beat: 0, dance: 1.6, rise: 1 }]) expect(out(pose)).toBeGreaterThan(0.11);
    expect(out({ beat: 0, dance: 1.6, still: 1, rising: 0 })).toBeLessThan(0.05);
  });

  it("keeps every figure that carries something inside the parting's reaches whichever way it moves, on three shows' hills", () => {
    // The reaches are held for each figure of two crowds as its own way of moving has it. Here the 97 figures that carry a prop on
    // each of 1986-07-04, 1970-08-30 and 1990-12-09 (of 292, one in PROP_EVERY), and those that hold a cup, each made to move every one of the eight ways in turn
    // (a cup is held in a stance only one whose way of moving leaves its arms to it takes, so this goes past any crowd), at its own fitted
    // size: a rider's carrier's hands, kept at the child's legs while the parting holds it still, first reached past its hanging
    // arms here and on no figure of the two crowds.
    const carriers = SHOWS.flatMap(({ desktop }) => figuresOf(desktop).filter((f) => rich.some((v) => v.mark.y >= (PART.POLE as number) && v.mark.y !== PART.HOOD && wears(f, v))));
    const holdsCup = (f: Figure) => rich.some((v) => v.mark.y === PART.CUP && wears(f, v)), cups = carriers.filter(holdsCup).length;
    // And the cups held on the other two hills, whose landmarks take other seats: on the three shows' hills 15 are held.
    const otherCups = [hills[1], hills[2]].flatMap((c) => figuresOf(c).filter(holdsCup));
    expect([carriers.length - cups, cups + otherCups.length > 20]).toEqual([3 * Math.floor(292 / PROP_EVERY), true]);
    const most = { wide: 0, top: 0, hang: 0, sat: 0 };
    for (const own2 of [...carriers, ...otherCups]) for (const move of MOVES as string[]) {
      const f = { ...own2, wear: { ...own2.wear, y: own2.wear.y - (own2.wear.y % 8) + MOVES.indexOf(move) } }, worn = rich.filter((v) => wears(f, v));
      for (const v of worn) {
        for (const beat of [0.13, 1.1, 2.6, 3.9, 5.2, 6.4, 7.7]) for (const pose of [{ dance: 1.6 }, { dance: 1.6, rise: 0.5 }, { dance: 1.6, rise: 1 }]) {
          const p = put(f, v, { ...pose, beat });
          most.wide = Math.max(most.wide, f.across * Math.hypot(p.x, p.z)); most.top = Math.max(most.top, f.up * p.y);
        }
        // Held still, its arms hang, as one standing does; one that sits where it is seated (aFig.x) sits still with its feet out
        // before it and its knees apart, as far as the seated reach (KNEES) lets them, and never stands to hang its arms.
        const still = put(f, v, { beat: 1.7, dance: 1.6, rise: 1, still: 1, rising: 0 }), held = f.across * Math.hypot(still.x, still.z);
        if (own2.fig.x === 1) most.sat = Math.max(most.sat, held); else most.hang = Math.max(most.hang, held);
        most.top = Math.max(most.top, f.up * still.y);
        const sat = put(f, v, { beat: 0.9, dance: 1.6, sit: 1, still: 1, rising: 0 });
        most.sat = Math.max(most.sat, f.across * Math.hypot(sat.x, sat.z));
      }
    }
    expect(most.wide).toBeLessThanOrEqual(own.wide);
    expect(most.top).toBeLessThanOrEqual(own.top);
    expect(most.hang).toBeLessThanOrEqual(HANG * BIG);
    expect(most.sat).toBeLessThanOrEqual(KNEES * BIG);
    expect(most.top).toBeGreaterThan(0.97 * TOP * BIG);
  }, 60000);

  it("shapes a figure by each of its own numbers: every choice moves the corners it should, and what a head wears nods with the head", () => {
    // A figure that ignored one of its numbers would still fit every reach, being plainer. Each row is a pair of figures that differ
    // in one thing, and something measured on both, in the figure's own units, standing with no dance.
    const P = PART as Record<string, number>, C = CUT as Record<string, number>;
    const shaped = (o: { parts?: number; cuts?: number; move?: string; body?: Partial<Vec>; cut?: Partial<Vec>; stoop?: number; size?: number }): Figure => {
      const base = standard({ x: 0, y: 0, z: 0, w: 0 });
      return { ...base, body: { ...base.body, ...o.body }, cut: { ...base.cut, ...o.cut }, wear: { x: o.parts ?? 0, y: MOVES.indexOf(o.move ?? "watch") + 64 * (o.cuts ?? 0), z: o.stoop ?? 0, w: o.size ?? 1 } };
    };
    const still = { beat: 0, dance: 0 };
    const of = (bit: number, rig?: number) => rich.filter((v) => v.mark.y === bit && (rig === undefined || v.mark.x === rig));
    const each = (f: Figure, list: Vertex[], pose: Pose = still) => list.map((v) => ({ ...put(f, v, pose) }));
    const lowest2 = (f: Figure, list: Vertex[]) => Math.min(...each(f, list).map((p) => p.y)), highest = (f: Figure, list: Vertex[]) => Math.max(...each(f, list).map((p) => p.y));
    const widest = (f: Figure, list: Vertex[]) => Math.max(...each(f, list).map((p) => Math.hypot(p.x, p.z)));
    const head = of(0, 6), legs = of(0, 1), body = of(0, 0), belly = body.filter((v) => v.y > 0.9 && v.y < 1.2);
    // The shorts' hem ring on the legs, the sleeve's hem ring on the right arm, and the right leg's top ring, inside the hips.
    const [[legTop], [shortsHem]] = LEG_RINGS, [, [sleeveHem]] = ARM_RINGS;
    const hem = legs.filter((v) => Math.abs(v.y - shortsHem) < 0.001), cuff = of(0, 4).filter((v) => Math.abs(v.y - SHOULDER_Y + sleeveHem) < 0.001);
    const across = (f: Figure, list: Vertex[]) => { const xs = each(f, list).map((p) => p.x); return Math.max(...xs) - Math.min(...xs); };
    const inner = (f: Figure) => Math.min(...each(f, legs.filter((v) => v.x > 0 && v.y > legTop - 0.001)).map((p) => p.x));
    // How far the hips come down on the beat, for one that bobs, by how hard it dances.
    const dip = (size2: number) => mean(shaped({ move: "bob", size: size2 }), seat, { beat: 2.5, dance: 1.2 }).y - mean(shaped({ move: "bob", size: size2 }), seat, { beat: 0, dance: 1.2 }).y;
    const rows: [string, number, number, number][] = [
      ["long hair hangs lower than a bob", lowest2(shaped({ parts: P.HAIR, cut: { x: 0.75 } }), of(P.HAIR)), lowest2(shaped({ parts: P.HAIR, cut: { x: 1.3 } }), of(P.HAIR)), -0.15],
      ["a long tail hangs lower than a short one", lowest2(shaped({ parts: P.TAIL, cut: { x: 0.8 } }), of(P.TAIL)), lowest2(shaped({ parts: P.TAIL, cut: { x: 1.4 } }), of(P.TAIL)), -0.2],
      ["one tail hangs at the middle, two to either side", Math.max(...each(shaped({ parts: P.TAIL }), of(P.TAIL)).map((p) => p.x)), Math.max(...each(shaped({ parts: P.TAIL + P.TAIL2 }), of(P.TAIL)).map((p) => p.x)), 0.05],
      ["a top hat's crown stands higher", highest(shaped({ parts: P.BRIM + P.CROWN }), of(P.CROWN)), highest(shaped({ parts: P.BRIM + P.CROWN, cut: { z: 2.5 } }), of(P.CROWN)), 0.14],
      ["a floppy hat's brim is wider", widest(shaped({ parts: P.BRIM + P.CROWN }), of(P.BRIM)), widest(shaped({ parts: P.BRIM + P.CROWN, cut: { w: 1.4 } }), of(P.BRIM)), 0.08],
      ["and its rim droops", lowest2(shaped({ parts: P.BRIM + P.CROWN }), of(P.BRIM)), lowest2(shaped({ parts: P.BRIM + P.CROWN, cut: { w: 1.4 } }), of(P.BRIM)), -0.04],
      ["a dress's hem stands higher than a long skirt's", lowest2(shaped({ parts: P.SKIRT, cut: { y: 0.1 } }), of(P.SKIRT)), lowest2(shaped({ parts: P.SKIRT, cut: { y: 0.55 } }), of(P.SKIRT)), 0.35],
      ["and is narrower", widest(shaped({ parts: P.SKIRT, cut: { y: 0.55 } }), of(P.SKIRT)), widest(shaped({ parts: P.SKIRT, cut: { y: 0.1 } }), of(P.SKIRT)), 0.04],
      ["a stout figure's belly stands out", Math.max(...each(shaped({}), belly).map((p) => p.z)), Math.max(...each(shaped({ body: { x: 1.5 } }), belly).map((p) => p.z)), 0.06],
      ["and its legs are thicker", Math.max(...each(shaped({}), legs).map((p) => p.z)), Math.max(...each(shaped({ body: { x: 1.5 } }), legs).map((p) => p.z)), 0.015],
      ["broad shoulders are wider than slight ones", Math.max(...each(shaped({ body: { y: 0.82 } }), body).map((p) => p.x)), Math.max(...each(shaped({ body: { y: 1.04 } }), body).map((p) => p.x)), 0.05],
      ["long legs stand the head higher", highest(shaped({ body: { z: 0.93 } }), head), highest(shaped({ body: { z: 1.07 } }), head), 0.11],
      ["a child's head is bigger for its body", widest(shaped({}), head), widest(shaped({ body: { w: 1.3 } }), head), 0.03],
      ["flared trousers are wider at the foot", widest(shaped({}), legs.filter((v) => v.y < 0.01)), widest(shaped({ cuts: C.BELLS }), legs.filter((v) => v.y < 0.01)), 0.05],
      ["and no wider at the hip", widest(shaped({ cuts: C.BELLS }), legs.filter((v) => v.y > LEG - 0.01)), widest(shaped({}), legs.filter((v) => v.y > LEG - 0.01)), 0],
      ["shorts stand open at the hem round the thigh", widest(shaped({}), hem), widest(shaped({ cuts: C.SHORTS }), hem), 0.012],
      ["and the ankle under them is bare and narrower", widest(shaped({}), legs.filter((v) => v.y < 0.01)), widest(shaped({ cuts: C.SHORTS }), legs.filter((v) => v.y < 0.01)), -0.01],
      ["a short or rolled sleeve stands open at its hem round the arm", across(shaped({}), cuff), across(shaped({ cuts: C.BARE }), cuff), 0.012],
      ["a stout figure's thighs meet at the top, where a standard figure's stand apart", inner(shaped({})), inner(shaped({ body: { x: 1.5 } })), -0.006],
      ["a big round head of hair stands out from the head", widest(shaped({}), head), widest(shaped({ cuts: C.AFRO }), head), 0.08],
      ["a shawl is a poncho cut short", lowest2(shaped({ parts: P.PONCHO }), of(P.PONCHO)), lowest2(shaped({ parts: P.PONCHO, cuts: C.SHAWL }), of(P.PONCHO)), 0.15],
      ["a stoop carries the head forward", Math.min(...each(shaped({}), head).map((p) => p.z)), Math.min(...each(shaped({ stoop: 0.12 }), head).map((p) => p.z)), 0.08],
      ["one that dances harder comes down further on its count", dip(0.62), dip(1), 0.03],
    ];
    for (const [name, a, b, by] of rows) expect([name, by > 0 ? b - a > by : by < 0 ? b - a < by : b === a]).toEqual([name, true]);
    expect(inner(shaped({}))).toBeGreaterThan(0.003);
    // And the crowd's figures do differ in each number: no two of the fixed day's in how hard they dance, but a friend whose arm is
    // round the other's waist, who dances as the other does, where the day has one; and a spread of the rest.
    const real = figuresOf(SHOWS[0].desktop), led = real.filter((f) => (STANDS as string[])[Math.floor(f.wear.y / 16384) % 16].startsWith("waist"));
    expect(new Set(real.map((f) => f.wear.w)).size).toBe(real.length - led.length);
    expect([Math.min(...real.map((f) => f.wear.w)) < 0.66, Math.max(...real.map((f) => f.wear.w)) > 0.96]).toEqual([true, true]);
    for (const read of [(f: Figure) => f.body.x, (f: Figure) => f.body.y, (f: Figure) => f.body.z, (f: Figure) => f.body.w, (f: Figure) => f.wear.z, (f: Figure) => f.cut.x, (f: Figure) => f.cut.y]) {
      expect(new Set(real.map(read)).size).toBeGreaterThan(30);
    }
    // What a head wears is on the head: as one that nods bows its head, each of them goes with it, as one piece with it.
    const nodding = shaped({ move: "nod", parts: P.BRIM + P.CROWN + P.BILL + P.BAND + P.KNOT + P.WREATH + P.HAIR + P.TAIL + P.TAIL2 });
    const crown = head.reduce((a, b) => (b.y > a.y ? b : a)), bowed = (v: Vertex) => [{ ...put(nodding, v, { beat: 2.5, dance: 1.2 }) }, { ...put(nodding, v, { beat: 0, dance: 1.2 }) }];
    const [crownUp, crownDown] = bowed(crown);
    expect(crownDown.z - crownUp.z).toBeGreaterThan(0.04);
    for (const name of ["BRIM", "CROWN", "BILL", "BAND", "KNOT", "WREATH", "HAIR", "TAIL", "TAIL2"]) {
      const v = of(P[name]).reduce((a, b) => (b.y < a.y ? b : a)), [up, down] = bowed(v), apart = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
      expect([name, v.mark.x, Math.abs(apart(up, crownUp) - apart(down, crownDown)) < 1e-9, apart(up, down) > 1e-3]).toEqual([name, 6, true, true]);
    }
    // And how a figure is cut colours it: a shin under shorts and a forearm under short sleeves are its skin, a long shirt's tail is
    // its top's colour, and a bald scalp its skin and not its hair. The top's colour is its first number (its corner's red).
    const eighties = dressOn("1986-07-04");
    const tones2 = { x: tone(eighties.legs[0]), y: tone(HAIRS[4]), z: tone(SKIN[1]), w: tone(eighties.thing[0]) }, shirt = tone(eighties.top[6][0]);
    const coloured = (tint: number, cuts: number) => {
      const out = { r: shirt, g: 0, b: 0 };
      runTones(null, out, { x: 0, y: 0, z: tint, w: 0 }, null, null, 1, null, { x: 0, y: MOVES.indexOf("bob") + 64 * cuts, z: 0, w: 1 }, null, tones2, 0, 0, 0, 0);
      return [out.r, out.g, out.b].map((c) => Math.round(c * 1e4) / 1e4).join();
    };
    const [legsTone, hairTone, selfTone, top] = [coloured(1, 0), coloured(2, 0), coloured(3, 0), coloured(0, 0)];
    expect(new Set([legsTone, hairTone, selfTone, top]).size).toBe(4);
    expect([coloured(5, 0), coloured(5, C.SHORTS)]).toEqual([legsTone, selfTone]);
    expect([coloured(6, 0), coloured(6, C.BARE)]).toEqual([top, selfTone]);
    expect([coloured(7, 0), coloured(7, C.TUNIC)]).toEqual([legsTone, top]);
    expect([coloured(8, 0), coloured(8, C.BALD)]).toEqual([hairTone, selfTone]);
  });

  it("ends shorts and a short sleeve at their hems, open: the lowest ring of a desktop figure's shorts and of its short sleeve is their widest, and under it is skin", () => {
    // The cloth on a limb is its faces of the cloth's tint (TINT.LEGS on a leg, TINT.TOP on an arm), and under the hem the shin's and
    // the forearm's, which shorts and short sleeves bare (sourceOf). On a figure dealt both, standing at rest, each ring of the cloth
    // round the limb's own middle as the shader stands it: the hem, opened (OPEN), stands out past every ring over it, so that the
    // cloth ends at its widest. The band under the hem was the cloth's, and so the cloth went on past the open ring and in again, to
    // end at the knee's ring and the elbow's. A phone and a television leave the hems out (LEG_RINGS, ARM_RINGS): theirs end at the joint.
    const C = CUT as Record<string, number>, base = standard({ x: 0, y: 0, z: 0, w: 0 });
    const bared = { ...base, wear: { ...base.wear, y: MOVES.indexOf("watch") + 64 * (C.SHORTS + C.BARE) } }, still = { beat: 0, dance: 0 };
    for (const [limb, rig, tint, bare, by] of [["leg", 1, TINT.LEGS, TINT.SHIN, 0.005], ["arm", 4, TINT.TOP, TINT.FOREARM, 0.003]] as const) {
      // The limb's faces, each its corners' heights and its tint (a corner on a ring between two colours is each face's own).
      const position = crowd.figure.getAttribute("position"), marked = crowd.figure.getAttribute("aMark"), faces: { ys: number[]; tint: number }[] = [];
      for (let t = 0; t < position.count; t += 3) {
        if (marked.getX(t) !== rig || marked.getY(t) !== 0 || position.getX(t) <= 0) continue;
        faces.push({ ys: [0, 1, 2].map((k) => Math.round(position.getY(t + k) * 1e5) / 1e5), tint: marked.getZ(t) % TINTS });
      }
      const ys = [...new Set(faces.filter((face) => face.tint === tint).flatMap((face) => face.ys))].sort((a, b) => a - b);
      const mine = rich.filter((v) => v.mark.x === rig && v.mark.y === 0 && v.x > 0), width = (y: number) => {
        const at = mine.filter((v) => Math.abs(v.y - y) < 1e-5).map((v) => ({ ...put(bared, v, still) }));
        const mx = at.reduce((sum, p) => sum + p.x, 0) / at.length, mz = at.reduce((sum, p) => sum + p.z, 0) / at.length;
        return Math.max(...at.map((p) => Math.hypot(p.x - mx, p.z - mz)));
      };
      const widths = ys.map(width), under = faces.filter((face) => Math.max(...face.ys) < ys[0] + 1e-5 && face.tint !== tint);
      expect([limb, ys.length >= 2, widths[0] - Math.max(...widths.slice(1)) > by]).toEqual([limb, true, true]);
      expect([limb, under.length > 10, under.every((face) => [bare, TINT.SELF].includes(face.tint)), faces.every((face) => face.tint !== tint || Math.min(...face.ys) > ys[0] - 1e-5)])
        .toEqual([limb, true, true, true]);
    }
  });

  it("bends a limb at its joint and never folds a ring of it past the next: no ring of a leg or an arm passes the one under it, on any figure of three shows' crowds, desktop and phone, in any stance at any beat", () => {
    // The shader mitres the ring at the knee and at the elbow, its corners out along the line halfway between the limb's two parts
    // and by up to 1 / 0.4 of how far they stand off its middle, so the crease's side of the ring goes up the limb as the joint bends.
    // 4 cm over the knee, the shorts' hem's ring had the knee's fold up past it by up to 12.6 cm, seated; 3 cm over the elbow, the
    // sleeve's had the elbow's by 2.7 cm. Each ring's corners are matched round the limb, at rest, and each must stay over the one
    // under it along the line between the two rings' middles, by 2 cm. And a flared cuff's inner corner, past the middle as it opens,
    // is its own leg's (legSide): taken for the other's, it went across with the other shin, 18 cm, as a figure sat cross-legged.
    const limbsOf = (verts: Vertex[]) => ([[1, -1], [1, 1], [3, -1], [4, 1]] as const).map(([rig, side]) => {
      const mine = verts.filter((v) => v.mark.x === rig && v.mark.y === 0 && v.mark.z % TINTS !== TINT.SELF && (rig !== 1 || side * v.x > 0));
      const middle = rig === 1 ? side * HIP_X : side * SHOULDER_X;
      return [...new Set(mine.map((v) => Math.round(v.y * 1e5) / 1e5))].sort((a, b) => b - a).map((y) => {
        const seen = new Map<string, Vertex>();
        for (const v of mine) if (Math.abs(v.y - y) < 1e-5 && Math.hypot(v.x - middle, v.z) > 1e-4) seen.set(`${v.x.toFixed(5)} ${v.z.toFixed(5)}`, v);
        return [...seen.values()].sort((a, b) => Math.atan2(a.z, a.x - middle) - Math.atan2(b.z, b.x - middle));
      }).filter((ring) => ring.length >= 5);
    });
    const poses: Omit<Pose, "beat">[] = [{ dance: 0 }, { dance: 0, sit: 1 }, { dance: 1.6, sit: 1 }, ...STATES.map(([, pose]) => pose)];
    let least = Infinity, where = "", looked = 0;
    for (const [tier, verts, of] of [["desktop", rich, "desktop"], ["phone", plain, "phone"]] as const) {
      const limbs = limbsOf(verts);
      expect([tier, limbs.map((rings) => rings.length)]).toEqual([tier, tier === "desktop" ? [5, 5, 4, 4] : [3, 3, 3, 3]]);
      for (const { [of]: c } of SHOWS) for (const f of figuresOf(c)) for (const pose of poses) for (const beat of beatsOf(f)) for (const rings of limbs) {
        const posed = rings.map((ring) => ring.map((v) => { const p = put(f, v, { beat, ...pose }); return [p.x, p.y, p.z]; }));
        for (let k = 0; k + 1 < posed.length; k++) {
          const over = posed[k], under = posed[k + 1], mid = (ring: number[][]) => [0, 1, 2].map((j) => ring.reduce((sum, p) => sum + p[j], 0) / ring.length);
          const [a, b] = [mid(over), mid(under)], length = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), way = [0, 1, 2].map((j) => (a[j] - b[j]) / length);
          looked += 1;
          for (let c = 0; c < over.length; c++) {
            const by = [0, 1, 2].reduce((sum, j) => sum + (over[c][j] - under[c][j]) * way[j], 0);
            if (by < least) { least = by; where = `${tier} figure ${f.i}, ${JSON.stringify(pose)} at ${beat.toFixed(2)}, ring ${k}`; }
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(500000);
    expect([least > 0.02, where]).toEqual([true, where]);
  }, 120000);

  it("keeps a seated figure's coat outside its thighs, every way of sitting", () => {
    // A coat's tail is the skirt's second form, which goes with the knees as a skirt does; but a skirt goes half as far at its sides,
    // and the coat's sides, which hang outside the thighs, went 3.6 cm inside them for one sitting cross-legged. Every coat wearer of
    // three shows' crowds (coatedOn), desktop and phone, sat each way of sitting, at rest and dancing: on each side the thigh's outermost corner
    // under the tail, at its top ring and, on a desktop, at the shorts' hem, stands no more than half a centimetre further out than the
    // coat's: as far as a hug's thighs, drawn up together, touch it.
    const coat = (FORMS.SKIRT as string[]).indexOf("coat");
    for (const [tier, verts, of] of [["desktop", rich, "desktop"], ["phone", plain, "phone"]] as const) {
      const wearers = coatedOn(of).flatMap((c) => figuresOf(c)).filter((f) => carries(f, PART.SKIRT as number, coat));
      const tail = verts.filter((v) => v.mark.y === PART.SKIRT && formOfMark(v.mark.z) === coat && v.y < 0.6);
      const thigh = verts.filter((v) => v.mark.x === 1 && v.mark.y === 0 && [LEG_RINGS[0][0], LEG_RINGS[1][0]].some((y) => Math.abs(v.y - y) < 1e-4));
      expect([tier, wearers.length > 20, tail.length > 0, thigh.length > 0]).toEqual([tier, true, true, true]);
      for (let sat = 0; sat < SITS.length; sat++) {
        let most = -Infinity;
        for (const one of wearers) {
          const f = { ...one, fig: { ...one.fig, x: 1 }, wear: { ...one.wear, y: (one.wear.y % 262144) + 262144 * sat } };
          for (const pose of [{ beat: 0.3, dance: 0, sit: 1 }, { beat: 1.7, dance: 1.2, sit: 1 }]) for (const side of [-1, 1]) {
            const out = (list: Vertex[]) => Math.max(...list.filter((v) => side * v.x > 0).map((v) => side * put(f, v, pose).x));
            most = Math.max(most, out(thigh) - out(tail));
          }
        }
        expect([tier, SITS[sat], most < 0.005]).toEqual([tier, SITS[sat], true]);
      }
    }
  });
});
