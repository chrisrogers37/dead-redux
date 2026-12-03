// Dress and colour: the rim, the lit and shadow sides, each era's clothes, the tones, the patterns and the faceless head. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it, vi } from "vitest";
import { Chosen, DRAWN_AGREE, EYES, FIXED, Figure, GIVES, Palette, Rgb, SEPARATE, SEVENTIES, SHOWS, Vertex, Xyz, carries, cross3, crowd, crowdOf, dot3, dressLines, dressedApart, figureNumbers, figures, figuresOf, flat, kitOf, lampAdds, light, peopleOf, phone, placedOf, put, rimLines, rimOf, ruleFor, runDress, runLamp, runRim, runTones, seenApart, sub, underSteep, unit3, vec, viewFrom, wears } from "./crowd-shared";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import {
  CLOTHS, COLOURS, CUT, DYE, FORMS, ARM_RINGS, LEG_RINGS, LEG, MOST, PART, dressOn, HAIRS, SKIN, DRESS, PATTERN, PATTERNS, SEEDS, seedOf, CLOTHES,
  RIM, RIM_SIDE, RIM_TINT, RIM_TO, LIT, HOUSE, HOUSE_LOW, LAMP_HALF, LAMP_TO, COVER, APART, stageTurn, standerOf, apartOf, dressFor, drawnOf,
  DRAWN_VIEWS, ENDS, MARGIN, AWAY, UNDRAWN, wholeOf, sourceOf, SOURCES, lightOf, topLight, TINT, RIG, DRESS_FINE, DRESS_EDGE, SHOULDER_Y, TALL,
  TINTS, tone,
} from "../../../public/world/crowd.js";
import { DEEP, lookAt, newLook } from "../../../public/world/night.js";
import { boomLength, HEAD } from "../../../public/world/avatar.js";
import { height, TEST_POSES } from "../../../public/world/ground.js";
import { budgetFor } from "../../../public/world/quality.js";

describe("the crowd's shader", () => {
  it("lights a face's rim as it stands edge-on to the eye and as the stage stands behind the figure: all round from behind, the stage's side alone from the side, and none within 60 degrees of the stage's way", () => {
    // The shader's own line, given the three dot products. A unit way `v` to the eye; faces edge-on to it, and one turned to it.
    const v = [0, 0, 1], up = [0, 1, 0], right = [1, 0, 0], left = [-1, 0, 0], back = [0, 0, -1];
    // The stage straight behind the figure, as from the hill: every face edge-on to the eye takes the whole rim, whichever way it
    // looks, and a face turned to the eye none.
    for (const n of [up, right, left, [0, -1, 0], [Math.SQRT1_2, Math.SQRT1_2, 0]]) expect(rimOf(n, v, back)).toBeCloseTo(RIM, 12);
    expect(rimOf(v, v, back)).toBe(0);
    // It falls off fast as a face turns toward the eye, so that a broad face near edge-on, a cape's or a hat's crown, takes little:
    // turned a third of the way, between a fortieth and a twelfth of the rim (RIM_EDGE 4: under a twentieth, where 3 gave nearly a
    // tenth); halfway, under a hundredth.
    const turned = (a: number) => [Math.sin(a), 0, Math.cos(a)];
    expect(rimOf(turned(Math.PI / 3), v, back)).toBeLessThan(RIM / 12);
    expect(rimOf(turned(Math.PI / 3), v, back)).toBeGreaterThan(RIM / 40);
    expect(rimOf(turned(Math.PI / 4), v, back)).toBeLessThan(RIM / 100);
    // From the side, the stage to the eye's right: the edge toward the stage takes RIM_SIDE of the rim, and the far edge none.
    expect(RIM_SIDE).toBeGreaterThan(0.2);
    expect(RIM_SIDE).toBeLessThan(0.75);
    expect(rimOf(right, v, right)).toBeCloseTo(RIM * RIM_SIDE, 12);
    expect(rimOf(left, v, right)).toBe(0);
    expect(rimOf(up, v, right)).toBe(0);
    // With the eye within 60 degrees of the stage's way from the figure, as from the stage or beside it, no face takes any: tried for
    // every face the eye sees, from a sphere of ways.
    let most = 0;
    for (let a = 0; a <= 60; a += 5) for (let k = 0; k < 400; k++) {
      const t = (Math.PI * a) / 180, toStage = [Math.sin(t), 0, Math.cos(t)];
      const z = 1 - (2 * (k + 0.5)) / 400, r = Math.sqrt(1 - z * z), phi = k * 2.399963, n = [r * Math.cos(phi), r * Math.sin(phi), z];
      if (dot3(n, v) >= 0) most = Math.max(most, rimOf(n, v, toStage));
    }
    expect(most).toBe(0);
    // And it is as bright as uRim, which the night sets (crowd.rim), whatever the face.
    for (const share of [0, 0.45, 0.6, 1]) expect(rimOf(up, v, back, RIM * share)).toBeCloseTo(RIM * share, 12);
  });

  it("brightens an edge by at most a tenth of white's luminance, and at night by more than the brightest colour a figure wears sends back there by the sky's and the house lights", () => {
    // The rim is added light, so it is at its brightest where a face is edge-on and the stage straight behind; its colour is
    // RIM_TINT, as the shader writes it. At most it adds under a tenth of full white's luminance to a pixel, a small step that holds
    // still with the music.
    expect(rimLines).toContain(`vec3(${RIM_TINT.map((c: number) => c.toFixed(4)).join(", ")})`);
    let most = 0;
    for (let facing = 0; facing <= 1; facing += 0.05) for (let stageward = -1; stageward <= 1; stageward += 0.05) for (let behind = -1; behind <= 1; behind += 0.05) {
      most = Math.max(most, runRim(RIM, facing, stageward, behind));
    }
    expect(most).toBeCloseTo(RIM, 12);
    const brightest = most * light({ r: RIM_TINT[0], g: RIM_TINT[1], b: RIM_TINT[2] });
    expect(brightest).toBeLessThan(0.1);
    // And it shows at night: at the deep of the night it adds more than the brightest colour a figure may wear (MOST) sends back on
    // an upright face, by the sky's light (half its sky colour and half its ground's, the hemisphere's 1.1 pi at the hour's gain, over
    // pi) and the house lights (HOUSE, half turned up), so even a white shirt's outline is lit from behind.
    const deep = lookAt(DEEP, newLook()), srgb = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const sky = light({ r: srgb(deep.ambient[0]), g: srgb(deep.ambient[1]), b: srgb(deep.ambient[2]) }), ground = light({ r: srgb(deep.ground[0]), g: srgb(deep.ground[1]), b: srgb(deep.ground[2]) });
    const fill = MOST * ((0.5 * (sky + ground) * 1.1 * deep.ambientGain) + HOUSE * deep.dark * (HOUSE_LOW + 0.5 * (1 - HOUSE_LOW)));
    expect(deep.dark).toBe(1);
    expect(brightest).toBeGreaterThan(1.5 * fill);
  });

  it("gives each body a lit side and a shadow side at night: the side turned to the stage takes LIT_SIDE times the light of the side turned away, at every figure's distance", () => {
    // An upright face of a figure at the deep of the night, turned to the stage or away from it: the sky's light on it (half its sky
    // colour and half its ground's, the hemisphere's 1.1 pi at the hour's gain, over pi), the house lights, half turned up, and the
    // stage's light as the shader's own lines weigh it and add it, for every figure of the fixed day's crowd, at its middle's
    // distance from the stage's light. Every figure's stage side is lit at least LIT_SIDE times as brightly as its far side, so the
    // stage, not the sky, models each body; the nearest, by more.
    const LIT_SIDE = 1.5, deep = lookAt(DEEP, newLook()), srgb = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const sky = 0.5 * (light({ r: srgb(deep.ambient[0]), g: srgb(deep.ambient[1]), b: srgb(deep.ambient[2]) }) + light({ r: srgb(deep.ground[0]), g: srgb(deep.ground[1]), b: srgb(deep.ground[2]) })) * 1.1 * deep.ambientGain;
    const adds = (lampLit: number, houseLit: number) => light({ r: lampAdds[0](1, lampLit, houseLit), g: lampAdds[1](1, lampLit, houseLit), b: lampAdds[2](1, lampLit, houseLit) });
    const ratios = figuresOf(SHOWS[0].desktop).map((f) => {
      const far = Math.hypot(f.place!.x - LAMP_TO[0], f.place!.y + 0.5 * TALL * f.size!.y - LAMP_TO[1], f.place!.z - LAMP_TO[2]) / LAMP_HALF;
      const [lit, house] = runLamp(LIT * deep.dark, HOUSE * deep.dark, 1, far, 0), [unlit] = runLamp(LIT * deep.dark, HOUSE * deep.dark, -1, far, 0);
      return (sky + adds(lit, house)) / (sky + adds(unlit, house));
    });
    expect(deep.dark).toBe(1);
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(LIT_SIDE);
    expect(Math.max(...ratios)).toBeGreaterThan(4);
  });

  it("draws each figure's rim as an edge: from the hill its outline is lit and its middle barely, and from the side the stage's side alone", () => {
    // Every figure of the fixed day's crowds, desktop and phone, at rest, drawn alone by a depth-tested raster that culls the faces
    // turned away, as the GPU's front side does, each pixel the rim its face takes, the face flat as three's flat shading has it.
    // The eye at the hill's test pose (?pose=crowd), FIRST_EYE high, and the stage at RIM_TO: each figure's ways to them. A pixel of
    // the outline has a neighbour that shows none of the figure.
    const [hx, hz] = [TEST_POSES.crowd.x, TEST_POSES.crowd.z], eye = [hx, height(hx, hz) + 3.2, hz];
    const unit = (a: number[]) => { const l = Math.hypot(...a); return a.map((c) => c / l); };
    const cross3 = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const N = 64;
    const drawn = (c: typeof crowd, side: boolean) => {
      const position = c.figure.getAttribute("position"), mark = c.figure.getAttribute("aMark"), corners: Vertex[] = [];
      for (let k = 0; k < position.count; k++) corners.push({ x: position.getX(k), y: position.getY(k), z: position.getZ(k), mark: vec(mark, k) });
      return figuresOf(c).map((f) => {
        const s = f.size!, p = f.place!, middle = [p.x, p.y + 0.5 * s.y, p.z], toStage = unit(RIM_TO.map((q: number, j: number) => q - middle[j]));
        // From the side: the eye level with the figure, square to the stage's way across the ground.
        const toEye = side ? unit([-toStage[2], 0, toStage[0]]) : unit(eye.map((q, j) => q - middle[j]));
        const ahead = toEye.map((q) => -q), across = unit(cross3(ahead, [0, 1, 0])), over = cross3(across, ahead);
        const toWorld = (q: Xyz) => {
          const cc = Math.cos(s.z), ss = Math.sin(s.z), wide = q.x * s.x, deep = q.z * s.x;
          return [cc * wide + ss * deep, s.y * q.y, -ss * wide + cc * deep];
        };
        const tris: { at: number[][]; rim: number }[] = [];
        for (let k = 0; k < corners.length; k += 3) {
          if (!wears(f, corners[k])) continue;
          const tri = [0, 1, 2].map((j) => toWorld({ ...put(f, corners[k + j], { beat: 0, dance: 0 }) }));
          const n = cross3(tri[1].map((q, j) => q - tri[0][j]), tri[2].map((q, j) => q - tri[0][j])), length = Math.hypot(...n);
          if (length < 1e-12 || dot3(n, toEye) <= 0) continue;
          tris.push({ at: tri.map((q) => [dot3(q, across), dot3(q, over), dot3(q, ahead)]), rim: rimOf(n.map((q) => q / length), toEye, toStage) });
        }
        const xs = tris.flatMap((t) => t.at.map((q) => q[0])), ys = tris.flatMap((t) => t.at.map((q) => q[1]));
        const x0 = Math.min(...xs), y0 = Math.min(...ys), span = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) * 1.02, px = N / span;
        const depth = new Float64Array(N * N).fill(Infinity), rim = new Float64Array(N * N);
        for (const t of tris) {
          const on = t.at.map((q) => [(q[0] - x0) * px, (q[1] - y0) * px, q[2]]);
          const area = (a: number[], b: number[], c2: number[]) => (b[0] - a[0]) * (c2[1] - a[1]) - (b[1] - a[1]) * (c2[0] - a[0]), whole = area(on[0], on[1], on[2]);
          if (Math.abs(whole) < 1e-12) continue;
          const bx0 = Math.max(0, Math.floor(Math.min(...on.map((q) => q[0])))), bx1 = Math.min(N - 1, Math.ceil(Math.max(...on.map((q) => q[0]))));
          const by0 = Math.max(0, Math.floor(Math.min(...on.map((q) => q[1])))), by1 = Math.min(N - 1, Math.ceil(Math.max(...on.map((q) => q[1]))));
          for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
            const at2 = [x + 0.5, y + 0.5], b = [area(on[1], on[2], at2) / whole, area(on[2], on[0], at2) / whole, area(on[0], on[1], at2) / whole];
            if (b[0] < 0 || b[1] < 0 || b[2] < 0) continue;
            const d = b[0] * on[0][2] + b[1] * on[1][2] + b[2] * on[2][2];
            if (d < depth[y * N + x]) { depth[y * N + x] = d; rim[y * N + x] = t.rim; }
          }
        }
        // The outline's pixels and the rest; and, from the side, the outline on the stage's side of the figure's middle and on the
        // far side.
        const seen = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && depth[y * N + x] < Infinity;
        const towardStage = dot3(toStage, across) > 0, mid = -x0 * px;
        const sums = { edge: [0, 0], inner: [0, 0], near: [0, 0], far: [0, 0], patch: 0 };
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (!seen(x, y)) continue;
          const r = rim[y * N + x] / RIM, outline = !seen(x - 1, y) || !seen(x + 1, y) || !seen(x, y - 1) || !seen(x, y + 1);
          const bin = outline ? sums.edge : sums.inner;
          bin[0] += r; bin[1] += 1;
          if (!outline && r > 0.25) sums.patch += 1;
          if (outline) { const which = (x + 0.5 > mid) === towardStage ? sums.near : sums.far; which[0] += r; which[1] += 1; }
        }
        const mean = ([sum, count]: number[]) => (count ? sum / count : 0);
        return { edge: mean(sums.edge), inner: mean(sums.inner), patch: sums.patch / sums.inner[1], near: mean(sums.near), far: mean(sums.far) };
      });
    };
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const { desktop, phone: small } = SHOWS[0];
    for (const [tier, c] of [["desktop", desktop], ["phone", small]] as const) {
      const hill = drawn(c, false), side = drawn(c, true);
      const edge = median(hill.map((h) => h.edge)), inner = median(hill.map((h) => h.inner));
      // From the hill the middle figure's outline takes over three times what the rest of it does, and 5.5 % of the rim on the mean
      // (measured 6.9 % on a desktop and 6.1 % on a phone, against 1.2 % within on both). Its flat faces light whole, but those that
      // light are the ones the eye sees edge-on, so narrow: of the pixels within the outline, a figure has a median of under 1 % at
      // over a quarter of the rim (0.5 % and 0.4 %), and the most 12 % and 5.5 %. At RIM_EDGE 3 the outline took 9.5 %, but the
      // middle 2.1 % and the most 16 %; at 5, the outline only 5.2 %.
      expect([tier, edge > 3 * inner, edge > 0.055]).toEqual([tier, true, true]);
      expect([tier, median(hill.map((h) => h.patch)) < 0.01, Math.max(...hill.map((h) => h.patch)) < 0.15]).toEqual([tier, true, true]);
      // From the side, the outline on the stage's side takes over ten times what the far side's does (measured 4.9 % and 4.5 % of
      // the rim, against 0.1 %), and less than the outline from the hill.
      const near = median(side.map((h) => h.near)), far = median(side.map((h) => h.far));
      expect([tier, near > 10 * far, near < edge, median(side.map((h) => h.edge)) < edge]).toEqual([tier, true, true, true]);
    }
  }, 60000);

  it("dresses each show's crowd in its era's clothes, by the stage's rule for a date: its tops, trousers and things from the era's palette, its skin and hair anyone's, none brighter than MOST", () => {
    // The eras, as the stage reads its table (lineup.js eraOn): each row from its first date to its last, in date order, none
    // overlapping, from the line-up table's first day to the band's last show, every palette as long as COLOURS says.
    type Palette = { top: number[][]; legs: number[]; thing: number[] };
    const era = (k: number) => DRESS[k][2] as Palette, day = (date: unknown) => Date.parse(`${date}T00:00:00Z`) / 86400000;
    expect(DRESS[0][0]).toBe("1965-06-01");
    expect(DRESS[DRESS.length - 1][1]).toBe("1995-07-09");
    for (let k = 0; k < DRESS.length; k++) {
      if (k > 0) expect(day(DRESS[k][0])).toBe(day(DRESS[k - 1][1]) + 1);
      expect([era(k).top.length, era(k).legs.length, era(k).thing.length]).toEqual([COLOURS.top, COLOURS.legs, COLOURS.thing]);
    }
    expect([SKIN.length, HAIRS.length]).toEqual([COLOURS.self, COLOURS.hair]);
    // The five shows of the brief, one of each era, and a show with no date, which dresses as the eighties do.
    const eras = { "1969-04-17": 0, "1972-05-03": 1, "1977-05-08": 1, "1986-07-04": 2, "1993-03-24": 3 } as Record<string, number>;
    for (const [date, k] of Object.entries(eras)) expect([date, dressOn(date)]).toEqual([date, DRESS[k][2]]);
    expect(dressOn(null)).toBe(DRESS[2][2]);
    // What each era wears: the sixties prints and vests, the seventies checks, the eighties tie-dye most of all, the nineties tie-dye and
    // checks (flannel). Every era has tops of plain colour too.
    const kinds = (k: number) => era(k).top.map(([, pattern]) => pattern);
    const count = (k: number, pattern: number) => kinds(k).filter((p: number) => p === pattern).length;
    expect([count(0, PATTERN.PRINT) >= 2, count(0, PATTERN.VEST) >= 2]).toEqual([true, true]);
    expect(count(1, PATTERN.CHECK)).toBeGreaterThanOrEqual(3);
    expect(count(2, PATTERN.TIE)).toBeGreaterThanOrEqual(5);
    expect([count(3, PATTERN.TIE) >= 3, count(3, PATTERN.CHECK) >= 3]).toEqual([true, true]);
    for (let k = 0; k < DRESS.length; k++) expect(count(k, PATTERN.PLAIN)).toBeGreaterThanOrEqual(4);
    // No colour anyone wears in any era is brighter than MOST in any channel, so no shirt is white under the stage's light, and none is
    // near black but a few dark tees, trousers and black hair: under 1 % relative luminance only those.
    const rgb = (hex: number) => new THREE.Color(hex);
    for (const hex of [...CLOTHES, ...SKIN, ...HAIRS] as number[]) expect([hex.toString(16), Math.max(rgb(hex).r, rgb(hex).g, rgb(hex).b) <= MOST]).toEqual([hex.toString(16), true]);
    expect(MOST).toBeLessThanOrEqual(0.8);
    // Each figure of three shows' crowds, desktop and phone, coloured as the shader leaves each vertex: its top its era's top (or, where
    // a pattern is drawn on it, the pattern's two colours and its seed), its legs and things its era's, its skin and hair anyone's, to
    // a hundredth of MOST, the tone's rounding; and the dyes held up as before (the skyline's tests).
    const near = (out: Rgb, hex: number) => { const c = rgb(hex); return Math.max(Math.abs(out.r - c.r), Math.abs(out.g - c.g), Math.abs(out.b - c.b)) < 0.01 * MOST; };
    const out: Rgb = { r: 0, g: 0, b: 0 }, dress = { x: 0, y: 0, z: 0, w: 0 }, second = { x: 0, y: 0, z: 0, w: 0 };
    let looked = 0, moved = 0, vests = 0;
    const patterned = new Set<number>(), skins = new Set<number>(), hairs = new Set<number>();
    for (const { date, desktop, phone: small } of SHOWS) for (const c of [desktop, small]) {
      const palette = dressOn(date) as Palette, list = figuresOf(c), who = peopleOf(c);
      for (const f of list) {
        const p = who[f.i], worn = c.each.colours[f.i] as { top: number; legs: number; thing: number };
        const [shirt, pattern, two] = palette.top[worn.top];
        const at = (tint: number, wear = f.wear) => {
          out.r = f.top.r; out.g = f.top.g; out.b = f.top.b; dress.w = 0;
          runTones(null, out, { x: 0, y: 0, z: tint, w: 0 }, f.fig, null, 1, f.body, wear, f.cut, f.tone, 0, 0, 0, 0, f.place, f.size, dress, second);
          return out;
        };
        expect([f.i, near(at(0), shirt), dress.w, Math.round(f.top.b) % PATTERNS]).toEqual([f.i, true, pattern, pattern]);
        if (pattern !== PATTERN.PLAIN) {
          expect(near({ r: second.x, g: second.y, b: second.z }, two)).toBe(true);
          expect(second.w).toBeCloseTo(seedOf(f.i) / (SEEDS - 1), 6);
          patterned.add(pattern);
        }
        // The pattern runs down the sleeves too, but for a vest's: those are its shirt's, plain.
        out.r = f.top.r; out.g = f.top.g; out.b = f.top.b; dress.w = 0;
        runTones(null, out, { x: RIG.ARM_L, y: 0, z: TINT.TOP, w: 0 }, f.fig, null, 1, f.body, f.wear, f.cut, f.tone, 0, 0, 0, 0, f.place, f.size, dress, second);
        expect([f.i, near(out, shirt), dress.w]).toEqual([f.i, true, pattern === PATTERN.VEST ? 0 : pattern]);
        vests += pattern === PATTERN.VEST ? 1 : 0;
        // Its top, its trousers and its things are the era's, as dressFor chose them from those it was dealt (the test below).
        expect([f.i, near(at(1), palette.legs[worn.legs]), near(at(4), palette.thing[worn.thing])]).toEqual([f.i, true, true]);
        moved += worn.legs === p.colour.legs && worn.thing === p.colour.thing && worn.top === p.colour.top ? 0 : 1;
        expect([f.i, near(at(3), SKIN[p.colour.self]), near(at(2), HAIRS[p.colour.hair])]).toEqual([f.i, true, true]);
        skins.add(p.colour.self); hairs.add(p.colour.hair);
        looked += 1;
      }
    }
    expect(looked).toBeGreaterThan(1000);
    expect(vests).toBeGreaterThan(10);
    expect(moved).toBeGreaterThan(looked / 10);
    expect(moved).toBeLessThan(0.75 * looked);
    expect([skins.size, hairs.size]).toEqual([SKIN.length, HAIRS.length]);
    expect(patterned.size).toBeGreaterThanOrEqual(4);
    // A tone comes back from its number as the colour that went in, to a hundredth of MOST, for every colour of every list.
    for (const hex of [...CLOTHES, ...SKIN, ...HAIRS] as number[]) {
      out.r = tone(hex); out.g = 0; out.b = 0;
      runTones(null, out, { x: 0, y: 0, z: 0, w: 0 }, null, null, 1, null, { x: 0, y: 0, z: 0, w: 1 }, null, { x: 0, y: 0, z: 0, w: 0 }, 0, 0, 0, 0);
      expect([hex.toString(16), near(out, hex)]).toEqual([hex.toString(16), true]);
    }
    // Skin runs from light to deep, a step apart, and hair from black to grey through browns, auburn and blond.
    const lum = (hex: number) => light(rgb(hex));
    for (let k = 1; k < SKIN.length; k++) expect(lum(SKIN[k]) / lum(SKIN[k - 1])).toBeLessThan(0.8);
    expect(lum(SKIN[0]) / lum(SKIN[SKIN.length - 1])).toBeGreaterThan(8);
    expect(Math.min(...HAIRS.map(lum))).toBeLessThan(0.01);
    expect(Math.max(...HAIRS.map(lum))).toBeGreaterThan(0.25);
  });

  it("dresses every figure so that from every side the lightest quarter of it as the eye sees it stands APART times lighter than its darkest, whatever it wears: where the colours it was dealt fall short, it takes the nearest of its era's that do and that no one dressed before it wears whole, and where none bring a quarter apart, colours within a margin of its era's best at the fifth or the tenth", () => {
    // So that on any ground the one end of it or the other stands off it: a quarter, more than twice the tenth the tests that stand
    // every figure apart take, so that the light, which falls on some faces of a colour more than on others, and a side the views fall
    // between leave that tenth in it; a fifth where no colours of its era can bring a quarter apart; and the tenth itself where none
    // can bring a fifth, which before fell to the colours that stand apart from the most sides, and guarantee nothing. Below the
    // quarter a figure keeps within a margin of its era's best that bring that end apart, and never takes the first that scrapes
    // through: the first that scraped through at the tenth stood under the eye's bar where the best stood well over it, and so did
    // colours that stand much less far apart than the best (the test of the days that fell under it, below).
    expect(APART).toBeGreaterThanOrEqual(3);
    expect(ENDS).toEqual([0.25, 0.2, 0.1]);
    // apartOf: the colour at which, from the lightest, a quarter, a fifth or a tenth of the figure is reached (the last of ENDS where
    // none is given), over the one at which it is from the darkest.
    expect(apartOf([0.5, 0.3, 0.2, 0, 0, 0], [0.3, 0.1, 0.03, 9, 9, 9])).toBeCloseTo(0.3 / 0.03, 9);
    expect(apartOf([0.5, 0.3, 0.15, 0, 0, 0.05], [0.3, 0.1, 0.03, 9, 9, 0.02], 0.2)).toBeCloseTo(0.3 / 0.03, 9);
    expect(apartOf([0.5, 0.35, 0.1, 0, 0, 0.05], [0.3, 0.1, 0.03, 9, 9, 0.02], 0.2)).toBeCloseTo(0.3 / 0.1, 9);
    expect(apartOf([0.5, 0.35, 0.1, 0, 0, 0.05], [0.3, 0.1, 0.03, 9, 9, 0.02])).toBeCloseTo(0.3 / 0.03, 9);
    expect(apartOf([0.85, 0.15, 0, 0, 0, 0], [0.3, 0.1, 9, 9, 9, 9], 0.2)).toBeCloseTo(1, 9);
    expect(apartOf([0.85, 0.15, 0, 0, 0, 0], [0.3, 0.1, 9, 9, 9, 9])).toBeCloseTo(3, 9);
    expect(apartOf([0.5, 0.28, 0.22, 0, 0, 0], [0.3, 0.1, 0.03, 9, 9, 9], 0.2)).toBeCloseTo(0.3 / 0.03, 9);
    expect(apartOf([0.5, 0.28, 0.22, 0, 0, 0], [0.3, 0.1, 0.03, 9, 9, 9], 0.25)).toBeCloseTo(0.3 / 0.1, 9);
    // A top's light is its colour's, or on the whole its pattern's two (COVER), as the tone draws them.
    for (const [, , d] of DRESS) for (const top of (d as Palette).top) {
      const [shirt, pattern, second] = top;
      expect(topLight(top)).toBeCloseTo(second === undefined ? lightOf(shirt) : (1 - COVER[pattern as keyof typeof COVER]) * lightOf(shirt) + COVER[pattern as keyof typeof COVER] * lightOf(second), 9);
    }
    const out: Rgb = { r: 0, g: 0, b: 0 };
    for (const hex of [...CLOTHES, ...SKIN, ...HAIRS] as number[]) {
      out.r = tone(hex);
      runTones(null, out, { x: 0, y: 0, z: 0, w: 0 }, null, null, 1, null, { x: 0, y: 0, z: 0, w: 1 }, null, { x: 0, y: 0, z: 0, w: 0 }, 0, 0, 0, 0);
      expect(lightOf(hex)).toBeCloseTo(light(out), 9);
    }
    // The shader draws each pattern's second colour over as much of the top on the whole as COVER says, which is what topLight reads.
    for (const pattern of [PATTERN.TIE, PATTERN.VEST, PATTERN.PRINT]) expect(dressLines).toContain(`cover = ${COVER[pattern as keyof typeof COVER].toFixed(4)}`);
    expect([PATTERN.TIE, PATTERN.STRIPE, PATTERN.CHECK].map((pattern) => COVER[pattern as keyof typeof COVER])).toEqual([0.5, 0.5, 0.5]);
    expect(dressLines.match(/cover = /g)?.length).toBe(3);
    // And far off, as its bands come nearer than DRESS_FINE of a pixel, a pattern turns to that colour on the whole (the test after
    // this one runs it).
    expect(dressLines).toContain(`diffuseColor.rgb = mix(vColor.rgb, vSecond.rgb, mix(share, cover, smoothstep(${DRESS_FINE[0].toFixed(4)}, ${DRESS_FINE[1].toFixed(4)}, fine)));`);
    // The rule, for figures that show their colours in many ways (the fixed day's crowd's first 40, each from every side drawnOf
    // draws it from), each dealt every colour of each list in turn and every skin and hair, on the fixed day's palette, with a top
    // close by (`worn`), three colours others wear whole (`taken`) and a draw of its own (`pick`): dressFor gives what ruleFor (above)
    // says. It wears the colours it was dealt where from every side those stand apart; else the nearest that do (AWAY), passing by
    // those others wear whole where it can; and below the quarter, of those within MARGIN of the best, the nearest, as its draw picks.
    expect([MARGIN, AWAY]).toEqual([0.8, { top: [1.5, 2.5, 3.5], worn: 4, spread: 1 }]);
    // wholeOf counts each set of three colours of a palette as a number of its own, in every era's palette and in one with more
    // legs and things than ten.
    const big = { top: Array.from({ length: 14 }, () => [0, PATTERN.PLAIN]), legs: Array(12).fill(0), thing: Array(11).fill(0) };
    for (const p of [...DRESS.map(([, , d]) => d as Palette), big]) {
      const keys = new Set<number>();
      for (let top = 0; top < p.top.length; top++) for (let legs = 0; legs < p.legs.length; legs++) for (let thing = 0; thing < p.thing.length; thing++) keys.add(wholeOf(p, { top, legs, thing }));
      expect(keys.size).toBe(p.top.length * p.legs.length * p.thing.length);
    }
    const palette = dressOn(FIXED) as Palette, kit = kitOf(crowd), whole = (one: Chosen) => wholeOf(palette, one);
    let tried = 0;
    const kinds: Record<string, number> = {};
    for (const f of figures.slice(0, 40)) {
      const drawn = drawnOf(kit, figureNumbers(f)) as number[][];
      for (let dealt = 0; dealt < 14; dealt++) for (let self = 0; self < SKIN.length; self++) for (let hair = 0; hair < HAIRS.length; hair += 2) {
        const colour = { top: dealt % palette.top.length, legs: (dealt + 3) % palette.legs.length, thing: (dealt + 5) % palette.thing.length, self, hair };
        const start: Chosen = { top: colour.top, legs: colour.legs, thing: colour.thing }, worn = new Set([(dealt + 1) % palette.top.length]);
        const taken = new Set([{ ...start, legs: (start.legs + 1) % 8 }, { ...start, legs: (start.legs + 2) % 8 }, { ...start, thing: (start.thing + 1) % 10 }].map(whole));
        const pick = ((7 * dealt + 3 * self + hair) % 10) / 10 + 0.05, want = ruleFor(palette, colour, drawn, worn, taken, pick);
        const lightsOf = (one: Chosen) => [topLight(palette.top[one.top]), lightOf(palette.legs[one.legs]), lightOf(HAIRS[hair]), lightOf(SKIN[self]), lightOf(palette.thing[one.thing]), 0.02];
        const got = dressFor(palette, { colour }, drawn, worn, taken, pick) as Chosen;
        if (want) {
          expect([f.i, dealt, self, hair, got]).toEqual([f.i, dealt, self, hair, want.chosen]);
          const moved = GIVES.filter((name) => got[name] !== start[name]).join(" ") || "dealt";
          kinds[moved] = (kinds[moved] ?? 0) + 1;
          if (want.ends !== ENDS[0]) kinds.fifth = (kinds.fifth ?? 0) + 1;
          if (taken.has(whole(got))) kinds.taken = (kinds.taken ?? 0) + 1;
        } else {
          kinds.short = (kinds.short ?? 0) + 1;
          expect(drawn.filter((shares) => apartOf(shares, lightsOf(got)) >= APART).length).toBeLessThan(drawn.length);
          if (drawn.some((shares, k) => underSteep(k) && apartOf(shares, lightsOf(got)) < APART)) kinds.under = (kinds.under ?? 0) + 1;
        }
        tried += 1;
      }
    }
    expect(tried).toBe(40 * 14 * SKIN.length * Math.ceil(HAIRS.length / 2));
    // Each way of giving comes up, and some of these, 3 %, stand apart from every side only at the fifth or the tenth (a tenth did
    // when fewer of the 40 went bareheaded). A figure no
    // colours of its era bring apart from every side even at the tenth is one that from over STEEP shows little but one colour, a hat
    // and a poncho, which four of the 40 are in; and at the tenth none of these is. Few wear what others wear whole: only those the
    // nearest that stand apart are all taken from.
    for (const kind of ["dealt", "legs", "thing", "top"]) expect([kind, (kinds[kind] ?? 0) > 20]).toEqual([kind, true]);
    expect(Object.keys(kinds).filter((kind) => kind.includes(" ")).reduce((sum, kind) => sum + kinds[kind], 0)).toBeGreaterThan(0);
    expect((kinds.fifth ?? 0) / tried).toBeGreaterThan(0.05);
    expect((kinds.short ?? 0) / tried).toBeLessThan(0.005);
    expect((kinds.under ?? 0) / tried).toBeLessThan(0.005);
    expect((kinds.taken ?? 0) / tried).toBeLessThan(0.1);
    // And as the shader colours them, on the three shows' crowds, desktop and phone (dressedApart, above; the test of other days'
    // gatherings also runs it on theirs): most figures wear the colours they were dealt or move one, a few move two, and all but a
    // few in hats and ponchos stand apart from every side, and those from every side under STEEP.
    const counted: Record<string, number> = {};
    for (const { date, desktop, phone: small } of SHOWS) for (const c of [desktop, small]) dressedApart(c, date, counted);
    const total = Object.values(counted).reduce((sum, n) => sum + n, 0), at = (kind: string) => counted[kind] ?? 0;
    expect(total).toBeGreaterThan(1000);
    expect(at("dealt 0.25") + at("one 0.25")).toBeGreaterThan(0.75 * total);
    expect(at("two 0.25")).toBeGreaterThan(0);
    expect(at("short")).toBeLessThan(0.04 * total);
    expect(at("short under")).toBe(0);
    // The tenth is for such as figure 42 of seed 15's crowd in the nineties' clothes: leaning back on its hands in a skirt, it shows
    // its skirt over seven tenths of it seen from the stage's side, and no colours of its era bring its lightest quarter or fifth
    // apart from every side; its tenth, they do, and dressed at the tenth it stands apart from what is seen past it from the stage at
    // hour 0.25 (HOURS). (Figure 90 of seed 661's crowd was such a one before the crowd's hair and hats were dealt anew, and figure
    // 227 before they were dealt by era.)
    const nineties = crowdOf("1990-12-09", false, 350, 15), reclining = figuresOf(nineties)[42], skirt = drawnOf(kitOf(nineties), figureNumbers(reclining)) as number[][];
    expect([figureNumbers(reclining).seat, carries(reclining, PART.SKIRT as number), Math.max(...skirt.map((shares) => shares[SOURCES.indexOf("legs")])) > 0.7]).toEqual(["back", true, true]);
    expect(dressedApart(nineties, "1990-12-09", {})[42]).toMatch(/ 0\.1$/);
    const fromStage = seenApart(nineties, ["stage"], [0.25]).each.find(({ i }) => i === 42)!;
    expect(fromStage.by).toBeGreaterThanOrEqual(SEPARATE);
    placedOf.delete(nineties);
  }, 150000);

  it("takes each face's colour from the figure as the shader's tones do, whatever it bares or covers: sourceOf", () => {
    // A figure whose every colour is its own: its top, its legs, its hair, its skin and its things each a tone no other is. For each
    // tint and each way it is cut that bares or covers a part (SHORTS, BARE, TUNIC, BALD), the shader's tones give a face the colour
    // of the one sourceOf names: a shoe's near black where it names the shoe, and a dye where it names none, what is held up.
    const own = [0x803020, 0x208030, 0x302080, 0x808020, 0x208080].map((hex) => tone(hex));
    const decoded = own.map((q) => [q % 128, Math.floor(q / 128) % 128, Math.floor(q / 16384)].map((n) => MOST * (n / 127) ** 2));
    const ways = [0, CUT.SHORTS, CUT.BARE, CUT.TUNIC, CUT.BALD];
    let tried = 0;
    for (let mask = 0; mask < 16; mask++) for (let tint = 0; tint < TINT.CLOTH3 + 1; tint++) {
      const cut = ways.slice(1).filter((_, k) => mask & (1 << k)).reduce((sum, bit) => sum + bit, 0);
      const out: Rgb = { r: own[0], g: 0, b: 0 };
      runTones(null, out, { x: 0, y: 0, z: tint, w: 0 }, { x: 0, y: 0, z: 0, w: 0 }, null, 1, null, { x: 0, y: 64 * cut, z: 0, w: 0 }, null, { x: own[1], y: own[2], z: own[3], w: own[4] }, 0, 0, 0, 0);
      const rgb = [out.r, out.g, out.b], is = (want: number[]) => want.every((q, j) => Math.abs(q - rgb[j]) < 1e-9);
      const named = sourceOf(tint, cut), shown = is([0.02, 0.02, 0.02]) ? SOURCES.indexOf("shoe") : decoded.findIndex(is);
      expect([tint, cut, named]).toEqual([tint, cut, named < 0 ? -1 : shown]);
      if (named < 0) expect([tint, shown]).toEqual([tint, -1]);
      tried += 1;
    }
    expect(tried).toBe(16 * 13);
    // SOURCES names them in the order the figure's colours are taken: its top, and its four tones (aTone), and the shoe's black.
    expect(SOURCES).toEqual(["top", "legs", "hair", "self", "thing", "shoe"]);
  });

  it("draws what of each figure shows in each colour from each side as the shader draws it: drawnOf's shares are the shader's within a few per cent on the whole and on seated figures alone, no colour's share leans either way, and where they are not, its verdict on the figure's fifths standing apart is the shader's on nearly every side of every figure", () => {
    // Each figure of the three shows' crowds, desktop and phone, as seenApart draws it from far off each way DRAWN_VIEWS looks at it,
    // turned with the figure (aSize.z), its pixels by whose colour each face shows (sourceOf); and as drawnOf draws it, from its
    // tier's own figure and the numbers it carries (figureNumbers), its vertex shader's shaping of it at rest mirrored (crowd.js),
    // but for the ground's slope under it and what it holds, and the shader's without the poles drawnOf leaves out (the next test). A seated figure is held to it apart, for there are fewer of them, and so is
    // each colour's share on average, over the sides that show it, for a colour drawn too little or too much moves every figure's ends.
    const far = (f: Figure, middle: number[]) => DRAWN_VIEWS.map(([turn, tilt]: number[]) => {
      const round = stageTurn(f.place!.x, f.place!.z, f.size!.z) + turn, c = Math.cos(f.size!.z), s = Math.sin(f.size!.z), dx = Math.sin(round) * Math.cos(tilt), dz = Math.cos(round) * Math.cos(tilt);
      return [middle[0] + 300 * (c * dx + s * dz), middle[1] + 300 * Math.sin(tilt), middle[2] + 300 * (-s * dx + c * dz)];
    });
    const errors: number[] = [], seatedErrors: number[] = [], tally = { same: 0, differ: 0 }, leans = [false, true].map(() => SOURCES.map(() => ({ sum: 0, n: 0 })));
    for (const { date, desktop, phone: small } of SHOWS) for (const c of [desktop, small]) {
      const kit = kitOf(c), { each } = seenApart(c, [], [], far, { without: UNDRAWN }), d = dressOn(date) as Palette, who = peopleOf(c);
      for (const f of figuresOf(c)) {
        const drawn = drawnOf(kit, figureNumbers(f)) as number[][], views = each.filter((one) => one.i === f.i), chosen = c.each.colours[f.i] as Chosen;
        const p = who[f.i] as { colour: Record<string, number> };
        const lights = [topLight(d.top[chosen.top]), lightOf(d.legs[chosen.legs]), lightOf(HAIRS[p.colour.hair]), lightOf(SKIN[p.colour.self]), lightOf(d.thing[chosen.thing]), 0.02];
        expect(views.length).toBe(DRAWN_VIEWS.length);
        views.forEach(({ shares }, k) => {
          errors.push(...shares.map((share, j) => Math.abs(share - drawn[k][j])));
          if (f.fig.x > 0.5) seatedErrors.push(...shares.map((share, j) => Math.abs(share - drawn[k][j])));
          for (const lean of [leans[0], ...(f.fig.x > 0.5 ? [leans[1]] : [])]) {
            shares.forEach((share, j) => { if (share > 0 || drawn[k][j] > 0) { lean[j].sum += share - drawn[k][j]; lean[j].n += 1; } });
          }
          tally[(apartOf(shares, lights, ENDS[1]) >= APART) === (apartOf(drawn[k], lights, ENDS[1]) >= APART) ? "same" : "differ"] += 1;
        });
      }
    }
    expect(tally.same + tally.differ).toBeGreaterThan(1000 * DRAWN_VIEWS.length);
    expect(tally.differ / (tally.same + tally.differ)).toBeLessThan(DRAWN_AGREE.differ);
    const meanOf = (list: number[]) => list.reduce((sum, e) => sum + e, 0) / list.length;
    expect([meanOf(errors) < DRAWN_AGREE.mean, seatedErrors.length > 1000, meanOf(seatedErrors) < DRAWN_AGREE.seated]).toEqual([true, true, true]);
    const leaning = leans.flatMap((each, seated) => each.map(({ sum, n }, j) => ({ seated, colour: SOURCES[j], n, by: sum / n }))).filter(({ n, by }) => !(n > 100 && Math.abs(by) < DRAWN_AGREE.lean));
    expect(leaning).toEqual([]);
  }, 120000);

  it("draws each figure from further under it than the stage looks up at one and further over it than the walk's camera looks down on one: DRAWN_VIEWS reach past every eye's tilt at both ends, no two of them more than 0.4 rad apart up or down", () => {
    // How far an eye looks up (-) or down (+) at a figure's middle, in the figure's own frame (drawnOf draws it at its standard size):
    // the rise and the run, each over the figure's own height and breadth (aSize).
    const middleOf = (f: Figure) => [f.place!.x, f.place!.y + 0.5 * TALL * f.size!.y, f.place!.z];
    const tilt = (f: Figure, eye: number[]) => { const m = middleOf(f); return Math.atan2((eye[1] - m[1]) / f.size!.y, Math.hypot(eye[0] - m[0], eye[2] - m[2]) / f.size!.x); };
    // From the stage and the hill (EYES), where seenApart and the sweep look from, at every figure of the three shows' crowds.
    const crowds = SHOWS.flatMap(({ desktop, phone: small }) => [[desktop, "desktop"], [small, "phone"]] as const);
    const eyes = crowds.flatMap(([c]) => figuresOf(c).flatMap((f) => [tilt(f, EYES.stage), tilt(f, EYES.hill)]));
    // And from the walk's camera at each test pose (TEST_POSES), on its boom as avatar.js hangs it: boomLength behind the bear's head
    // point and 0.35 rad over it, less the pose's pitch, aimed 6 m past the head; at each figure in its tier's frame, no further over
    // or under its aim than half its field of view (budgetFor). The steepest is at the foot of the frame, and no further to a side
    // looks steeper. The crowd lifts the boom over a figure near it (crowd.js `over`), which this leaves out, so it looks a little less
    // steeply than the world's camera does.
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    const fovOf = Object.fromEntries(["desktop", "phone"].map((tier) => [tier, (budgetFor(tier) as { fov: number }).fov]));
    vi.unstubAllGlobals();
    const framed = crowds.flatMap(([c, tier]) => (Object.values(TEST_POSES) as { x: number; z: number; heading: number; pitch: number }[]).flatMap((pose) => {
      const R = boomLength(tier === "phone"), e = 0.35 - pose.pitch, fx = -Math.sin(pose.heading), fz = -Math.cos(pose.heading), head = height(pose.x, pose.z) + HEAD;
      const cam = [pose.x - fx * R * Math.cos(e), head + R * Math.sin(e), pose.z - fz * R * Math.cos(e)], aim = unit3(sub([pose.x + fx * 6, head, pose.z + fz * 6], cam));
      const up = unit3(cross3(unit3(cross3(aim, [0, 1, 0])), aim)), half = Math.tan((fovOf[tier] * Math.PI) / 360);
      return figuresOf(c).filter((f) => { const to = sub(middleOf(f), cam), ahead = dot3(to, aim); return ahead > 0 && Math.abs(dot3(to, up)) <= ahead * half; }).map((f) => tilt(f, cam));
    }));
    const lowest = Math.min(...eyes), highest = Math.max(...eyes), steepest = Math.max(...framed);
    const levels = [...new Set((DRAWN_VIEWS as number[][]).map(([, down]) => down))].sort((a, b) => a - b);
    // The stage looks up 0.29 rad at the front rows' middles, the hill down 0.56 on the nearest, and the walk's camera down 0.97 on
    // those at the foot of its frame.
    expect([lowest < -0.25, highest > 0.5, steepest > highest]).toEqual([true, true, true]);
    expect([levels[0] < lowest, levels[levels.length - 1] > steepest, levels.every((down, k) => k === 0 || down - levels[k - 1] <= 0.4 + 1e-9)]).toEqual([true, true, true]);
  });

  it("leaves out of drawnOf the pole a figure holds a flag, a pennant, a star or a parasol up on, and a taper's stand: from the stage and the hill, each holder's shares are the shader's for it without them within a few per cent, for the eye's test, which draws a figure 40 pixels across, catches a pole from some sides and misses it on others", () => {
    // The thin black parts a figure holds up or stands by, named here so that the shader's figure below leaves out these two and
    // only these, whatever drawnOf leaves out.
    const thin = (PART.POLE as number) | (PART.STAND as number);
    expect(UNDRAWN).toBe(thin);
    // Each figure that holds a pole or stands by a stand in the three shows' crowds, desktop and phone, and in the gatherings of two
    // days a television drew, where one leaned on the pole's black and fell under the bar from the stage (705 and 806; the test of
    // the days that fell under it, above): drawnOf from where the stage and the hill see it (viewFrom) and the shader's figure
    // without them from there.
    const crowds = [...SHOWS.flatMap(({ desktop, phone: small }) => [desktop, small]), crowdOf("1990-12-09", true, 250, 705), crowdOf(SEVENTIES, true, 250, 806)];
    const gaps: number[] = [], worst: number[] = [];
    for (const c of crowds) {
      const kit = kitOf(c), holders = figuresOf(c).filter((f) => (f.wear.x & thin) !== 0);
      const { each } = seenApart(c, ["stage", "hill"], [], undefined, { without: thin, only: holders.map((f) => f.i) });
      for (const f of holders) {
        const drawn = drawnOf(kit, figureNumbers(f), [viewFrom(f, EYES.stage), viewFrom(f, EYES.hill)]) as number[][];
        (["stage", "hill"] as const).forEach((view, k) => {
          const off = each.find((one) => one.i === f.i && one.view === view)!.shares.map((share, j) => Math.abs(share - drawn[k][j]));
          gaps.push(...off);
          worst.push(Math.max(...off));
        });
      }
    }
    const meanOf = (list: number[]) => list.reduce((sum, e) => sum + e, 0) / list.length;
    worst.sort((a, b) => a - b);
    expect([worst.length > 500, meanOf(gaps) < 0.02, worst[Math.floor(0.9 * worst.length)] < 0.075, worst[worst.length - 1] < 0.15]).toEqual([true, true, true, true]);
    // Why: 806's figure 110 holds a flag up in a television's gathering (as 705's figure 166 did, before the crowd's hair and hats were
    // dealt by era). Drawn finely, 320 pixels across, its pole fills a tenth or more of it from the stage, black as a shoe; drawn as
    // the eye's test draws it, under a twentieth. So drawnOf leaves it out, and the rule asks its own colours to stand it apart.
    const c = crowds[7], holder = figuresOf(c)[110], shoe = SOURCES.indexOf("shoe");
    const fine = seenApart(c, ["stage"], [], undefined, { n: 320, only: [110] }).each[0].shares[shoe], coarse = seenApart(c, ["stage"], [], undefined, { only: [110] }).each[0].shares[shoe];
    expect([carries(holder, PART.FLAG as number), fine > 0.1, coarse < 0.05, (drawnOf(kitOf(c), figureNumbers(holder), [viewFrom(holder, EYES.stage)]) as number[][])[0][shoe] < 0.05]).toEqual([true, true, true, true]);
    for (const one of crowds.slice(6)) placedOf.delete(one);
  }, 120000);

  it("draws each figure the same whichever figure it drew before: drawnOf clears each cell it drew on as it counts it", () => {
    // drawnOf counts each view over only the box its figure drew in, and clears it as it counts. A cell left drawn on, or a depth
    // left near, would count for, or hide, the next figure whose box takes it in; drawn in one order and then in the other, every
    // figure of a crowd comes out the same.
    for (const c of [SHOWS[0].desktop, SHOWS[0].phone]) {
      const kit = kitOf(c), figures = figuresOf(c), draw = (f: Figure) => drawnOf(kit, figureNumbers(f)) as number[][];
      const forth = figures.map(draw), back = [...figures].reverse().map(draw).reverse();
      expect([figures.length > 100, back]).toEqual([true, forth]);
    }
  });

  it("stands each corner as the shader does at rest, its hems opened as the shader opens them: standing, each ring of a desktop figure's legs, and of its arms from where a short sleeve ends up, is as broad in drawnOf's figure as in the shader's, seated, each of a skirt's and a coat's as deep, and each corner of a bag and its strap where the shader stands it", () => {
    // drawnOf stands its corners with standerOf, which leaves out how a figure stands, what it holds and how it moves, so a corner
    // may stand somewhere else than the shader stands it at rest; but a stance moves the rings that the hems open whole, or, a leg's,
    // only up and down as the ground under its foot has it. So on every standing figure of the three shows' desktop crowds, ground
    // level under it and unstooped (aWear.z), as standerOf leaves out the stoop from the hips as it leaves out the ground (a stoop
    // leans what is over the hips forward by its height, which broadens a ring only where it is tilted, as a drummer's shoulder
    // rings are, round its drum: 15 % of the stoop, 1.45 % for figure 53's 0.098), each ring of each leg is as broad across, level,
    // in the one as in the other (its corners' widest pair apart),
    // and each of an arm's rings at its shoulder and a short sleeve's hem as broad across, to under a percent: the shader's shorts'
    // hem and short sleeve's are 18 % and 20 % broader than ones left closed in drawnOf (OPEN), and a bare ankle 28 % narrower than
    // one left as a trouser's, which moves some figures' colours.
    const [[shoulder], [sleeveHem]] = ARM_RINGS, out = [0, 0, 0], hems: Record<string, number> = {};
    const broadest = (list: number[][], level: boolean) => Math.max(...list.flatMap((p) => list.map((q) => Math.hypot(p[0] - q[0], level ? 0 : p[1] - q[1], p[2] - q[2]))));
    let rings = 0;
    for (const { desktop } of SHOWS) {
      const body = kitOf(desktop).get("0 0") as { position: Float32Array; mark: Float32Array };
      for (const f of figuresOf(desktop).filter((f) => f.fig.x <= 0.5)) {
        const stand = standerOf(figureNumbers(f)), level = { ...f, wear: { ...f.wear, z: 0 }, place: { ...(f.place ?? flat), w: 0 } }, cut = figureNumbers(f).cut, each = new Map<string, number[][][]>();
        for (let k = 0; k < body.position.length / 3; k++) {
          const rig = body.mark[4 * k], [x, y, z] = body.position.subarray(3 * k, 3 * k + 3);
          const ring = rig === RIG.LEG && LEG_RINGS.some(([at]) => Math.abs(y - at) < 1e-4) ? `leg ${x > 0} ${y.toFixed(2)}`
            : (rig === RIG.ARM_L || rig === RIG.ARM_R) && [shoulder, sleeveHem].some((at) => Math.abs(SHOULDER_Y - y - at) < 1e-4) ? `arm ${rig} ${y.toFixed(2)}` : null;
          if (!ring) continue;
          stand(body, k, 0, 0, out);
          const q = put(level, { x, y, z, mark: { x: rig, y: 0, z: body.mark[4 * k + 2], w: body.mark[4 * k + 3] } }, { beat: 0, dance: 0, still: 1 });
          const both = each.get(ring) ?? [[], []];
          both[0].push([...out]); both[1].push([q.x, q.y, q.z]); each.set(ring, both);
        }
        for (const [ring, [drawn, shaded]] of each) {
          const leg = ring.startsWith("leg"), by = broadest(shaded, leg) / broadest(drawn, leg) - 1;
          const hem = leg ? (!(cut & CUT.SHORTS) ? "trousers" : ring.endsWith(" 0.00") ? "bare ankle" : ring.endsWith(` ${LEG_RINGS[1][0].toFixed(2)}`) ? "shorts' hem" : "shorts") : cut & CUT.BARE ? "short sleeve's hem" : "sleeve";
          expect([f.i, ring, drawn.length > 3, Math.abs(by) < 0.01]).toEqual([f.i, ring, true, true]);
          hems[hem] = (hems[hem] ?? 0) + 1; rings += 1;
        }
      }
    }
    // Fourteen rings a figure, over some 700 standing figures, and a few hundred hems among them each way.
    expect(rings).toBeGreaterThan(9000);
    expect([hems["shorts' hem"] > 300, hems["bare ankle"] > 300, hems["short sleeve's hem"] > 300]).toEqual([true, true, true]);
    // And seated, on a desktop and a phone, the rings of a skirt and a coat's tail from the hips down, which both lay over the thighs
    // and under them, flatter than they hang standing (COAT_SAT): each as deep, from over the thighs to under them, in the one as in the
    // other, its corners' widest pair apart but for how far apart they stand across. Not the ring at the knee, which each mitres by
    // the knee's bend; nor a ring the ground holds up in the shader, a kneeling figure's hem, which drawnOf, leaving out the ground,
    // stands as far as 13 cm under it.
    const laps: Record<string, number> = {};
    for (const c of SHOWS.flatMap(({ desktop, phone }) => [desktop, phone])) {
      const kit = kitOf(c);
      for (const f of figuresOf(c).filter((f) => f.fig.x > 0.5 && Math.floor(f.wear.x / (PART.SKIRT as number)) % 2 === 1)) {
        const form = f.forms?.[PART.SKIRT as number] ?? 0, piece = kit.get(`${PART.SKIRT} ${form}`) as { position: Float32Array; mark: Float32Array };
        const stand = standerOf(figureNumbers(f)), level = { ...f, fig: { ...f.fig, w: 0 }, place: { ...(f.place ?? flat), w: 0 } }, each = new Map<number, number[][][]>();
        const hem = f.cut.y, mid = hem < 0.5 ? 0.5 : 0.5 * (1 + hem);
        for (let k = 0; k < piece.position.length / 3; k++) {
          const [x, y, z] = piece.position.subarray(3 * k, 3 * k + 3);
          if (y > LEG + 0.01 || Math.abs((y < 0.2 ? hem : mid) - 0.5) < 0.02) continue;
          stand(piece, k, PART.SKIRT as number, form, out);
          const q = put(level, { x, y, z, mark: { x: piece.mark[4 * k], y: PART.SKIRT as number, z: piece.mark[4 * k + 2], w: piece.mark[4 * k + 3] } }, { beat: 0, dance: 0, still: 1 });
          const both = each.get(y) ?? [[], []];
          both[0].push([0, out[1], out[2]]); both[1].push([0, q.y, q.z]); each.set(y, both);
        }
        for (const [y, [drawn, shaded]] of each) {
          if (Math.min(...shaded.map((q) => q[1])) < 0.013) continue;
          const by = broadest(shaded, false) / broadest(drawn, false) - 1, name = `${(FORMS.SKIRT as string[])[form]} ${y < 0.2 ? "hem" : y > LEG - 0.01 ? "hips" : "thigh"}`;
          expect([f.i, name, drawn.length > 3, Math.abs(by) < 0.01]).toEqual([f.i, name, true, true]);
          laps[name] = (laps[name] ?? 0) + 1;
        }
      }
    }
    expect([laps["coat hem"] > 5, laps["coat thigh"] > 5, laps["coat hips"] > 2, laps["skirt hem"] > 20, laps["skirt thigh"] > 20, laps["skirt hips"] > 20]).toEqual([true, true, true, true, true, true]);
    // And a bag and its strap, which the shader widens with the torso's belly and its shoulders (strapped), as standerOf does: on every
    // figure of the three shows' crowds that wears one, on a desktop and a phone, unstooped, each corner stands where the shader
    // stands it at rest, to a tenth of a millimetre, once the two are laid on one middle (a stance may move the body whole).
    const BAG = (FORMS.PACK as string[]).indexOf("bag"), mean = (list: number[][]) => [0, 1, 2].map((j) => list.reduce((sum, q) => sum + q[j], 0) / list.length);
    let bagged = 0, shouldered = 0, stout = 0;
    for (const c of SHOWS.flatMap(({ desktop, phone }) => [desktop, phone])) {
      const piece = kitOf(c).get(`${PART.PACK} ${BAG}`) as { position: Float32Array; mark: Float32Array };
      for (const f of figuresOf(c).filter((f) => carries(f, PART.PACK as number, BAG))) {
        const stand = standerOf(figureNumbers(f)), level = { ...f, wear: { ...f.wear, z: 0 }, place: { ...(f.place ?? flat), w: 0 } }, drawn: number[][] = [], shaded: number[][] = [];
        for (let k = 0; k < piece.position.length / 3; k++) {
          const m = piece.mark;
          stand(piece, k, PART.PACK as number, BAG, out);
          const q = put(level, { x: piece.position[3 * k], y: piece.position[3 * k + 1], z: piece.position[3 * k + 2], mark: { x: m[4 * k], y: m[4 * k + 1], z: m[4 * k + 2], w: m[4 * k + 3] } }, { beat: 0, dance: 0, still: 1 });
          drawn.push([...out]); shaded.push([q.x, q.y, q.z]);
        }
        const [a, b] = [mean(drawn), mean(shaded)], off = Math.max(...drawn.map((p, k) => Math.hypot(...p.map((v, j) => v - a[j] - (shaded[k][j] - b[j])))));
        expect([f.i, off < 1e-4]).toEqual([f.i, true]);
        bagged += 1; shouldered += Math.abs(f.body.y - 1) > 0.05 ? 1 : 0; stout += f.body.x > 1.05 ? 1 : 0;
      }
    }
    // 52 bags over the six crowds: 29 of them on shoulders more than 5 % off the standard's, and 25 on a figure over 5 % stouter.
    expect([bagged > 40, shouldered > 20, stout > 20]).toEqual([true, true, true]);
  });

  it("turns a top's pattern to its colour on the whole wherever a pixel spans two of its bands, along every way they change, and softens a band's edge by a width that never comes to nothing", () => {
    // The fragment shader's one derivative is how far a pixel spans on the figure along each way. Every width it softens an edge by
    // comes from that in the lines the tests run, and is half a width each side of the edge, never less than DRESS_EDGE, so that
    // smoothstep's two ends stay apart, as GLSL needs, on a face the bands do not cross; every other edge is two numbers apart.
    expect(dressLines.match(/fwidth|dFdx|dFdy/g)).toEqual(["fwidth"]);
    expect(dressLines).toContain("vec3 at = vDress.xyz, pixel = fwidth(vDress.xyz);");
    expect(DRESS_EDGE).toBeGreaterThan(0);
    const floored = new Set([...dressLines.matchAll(/(\w+) = max\([^;]*?, (\d+\.\d+)\)/g)].filter((m) => Number(m[2]) === DRESS_EDGE).map((m) => m[1]));
    const edges = [...dressLines.matchAll(/smoothstep\(([^,]+), ([^,]+),/g)].map((m) => [m[1], m[2]]);
    let softened = 0;
    for (const [low, high] of edges) {
      const [, middle, width] = low.match(/^(\d+\.\d+) - (\w+)$/) ?? [];
      if (width === undefined) { expect([low, high].map(Number).every(Number.isFinite)).toBe(true); expect(Number(low)).toBeLessThan(Number(high)); continue; }
      expect([low, high, floored.has(width)]).toEqual([low, `${middle} + ${width}`, true]);
      softened += 1;
    }
    expect([edges.length, softened]).toEqual([6, 3]);
    // Run, the patterns, on figures of four seeds (a tie-dye of two arms, three and four, turning either way), at places across a top
    // from the waist to the shoulders, front, side and back, and close round the tie-dye's centre, where its arms meet; and pixels
    // from a near one's span to many bands', along each way alone.
    // Along a pixel's span the pattern as a point shows it flips between the top's colour and the second so many times; where it
    // flips four times or more, the pixel holds two of its bands, and the face shows none of them, but the top's colour on the whole.
    // A stripe's, a check's and a vest's opening are straight, so where one flips twice the pixel holds a band whole, and the face
    // has begun to turn to that colour; a tie-dye's and a print's bands curve, so a pixel may just graze one.
    const shown = (at: Xyz, pattern: number, seed: number, pixel: Xyz = { x: 0, y: 0, z: 0 }) => runDress({ w: pattern }, { w: seed }, at, pixel)!;
    const point = (at: Xyz, pattern: number, seed: number, pixel?: Xyz) => shown(at, pattern, seed, pixel)[0];
    const places: Xyz[] = [];
    for (const x of [-0.21, -0.13, -0.05, 0.02, 0.09, 0.17]) for (const y of [0.98, 1.1, 1.19, 1.31, 1.43]) for (const z of [-0.12, 0.03, 0.11]) places.push({ x, y, z });
    for (const r of [0, 0.0002, 0.001, 0.004, 0.015]) for (const turn of [0.3, 2.1, 4]) places.push({ x: r * Math.cos(turn), y: 1.24 + r * Math.sin(turn), z: 0.11 });
    const SPANS = [0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.32], STEPS = 200, ways = ["x", "y", "z"] as const;
    const patterns = [PATTERN.TIE, PATTERN.STRIPE, PATTERN.CHECK, PATTERN.VEST, PATTERN.PRINT] as number[];
    const coverOf = (pattern: number) => COVER[pattern as keyof typeof COVER];
    const wrong: unknown[] = [], spanned = new Set<string>(), flipping = new Set<string>();
    let held = 0, whole = 0;
    for (const pattern of patterns) for (const seed of [0.2, 0.45, 0.7, 0.95]) for (const at of places) for (const way of ways) for (const span of SPANS) {
      const along = (k: number) => ({ ...at, [way]: at[way] + span * (k / STEPS - 0.5) });
      let flips = 0, was = Math.round(point(along(0), pattern, seed));
      for (let k = 1; k <= STEPS; k++) { const now = Math.round(point(along(k), pattern, seed)); flips += now === was ? 0 : 1; was = now; }
      const [drawn, fine] = shown(at, pattern, seed, { x: 0, y: 0, z: 0, [way]: span });
      if (flips > 0) flipping.add(`${pattern} ${way}`);
      if (flips >= 2 && [PATTERN.STRIPE, PATTERN.CHECK, PATTERN.VEST].includes(pattern) && !(fine > DRESS_FINE[0])) wrong.push({ pattern, seed, at, way, span, flips, fine });
      whole += flips >= 2 && pattern === PATTERN.VEST ? 1 : 0;
      if (flips < 4) continue;
      spanned.add(`${pattern} ${way}`);
      held += 1;
      if (!(Math.abs(drawn - coverOf(pattern)) < 1e-12)) wrong.push({ pattern, seed, at, way, span, flips, drawn });
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect([held > 1000, whole > 100]).toEqual([true, true]);
    // Which reaches every way each pattern's bands change: the tie-dye's two across its chest, the stripes' one round the body, the
    // checks' and the print's all three. A vest has the one band, its opening, across the chest, which a pixel holds once at most.
    const T = PATTERN.TIE, S = PATTERN.STRIPE, C = PATTERN.CHECK, P = PATTERN.PRINT;
    expect([...spanned].sort()).toEqual([`${T} x`, `${T} y`, `${S} y`, `${C} x`, `${C} y`, `${C} z`, `${P} x`, `${P} y`, `${P} z`].sort());
    // And a pixel's span along a way a pattern never changes in fades none of it: stripes seen round, not across, keep their bands.
    for (const pattern of patterns) for (const way of ways) {
      if (flipping.has(`${pattern} ${way}`)) continue;
      for (const seed of [0, 0.7]) for (const at of places) expect(point(at, pattern, seed, { x: 0, y: 0, z: 0, [way]: 0.32 })).toBe(point(at, pattern, seed));
    }
    expect(patterns.flatMap((pattern) => ways.filter((way) => !flipping.has(`${pattern} ${way}`)).map((way) => `${pattern} ${way}`)).sort()).toEqual([`${T} z`, `${S} x`, `${S} z`].sort());
    // A plain top draws no pattern at all.
    expect(runDress({ w: PATTERN.PLAIN }, { w: 0.5 }, { x: 0.02, y: 1.31, z: 0.11 }, { x: 0, y: 0, z: 0 })).toBeUndefined();
  }, 30000);

  it("packs every number a corner carries into what a float holds exactly: each tone in 21 bits, a dye over the things' tone and a seed over the pattern under 2 to the 24th", () => {
    // A float holds every whole number up to 2^24 exactly, and no further: one over it rounds, and its unpacking reads another colour,
    // or another dye, without a word. Each packed number of every figure is whole, under its limit, and comes back from the mesh's own
    // arrays as it went in.
    const LIMIT = 2 ** 24, TONE = 128 ** 3;
    expect(tone(0xffffff, 1)).toBe(TONE - 1);
    expect(DYE).toBe(TONE);
    expect(DYE * CLOTHS.length).toBe(LIMIT);
    expect(PATTERNS * SEEDS).toBeLessThanOrEqual(LIMIT);
    expect(Object.values(PATTERN).every((p) => (p as number) < PATTERNS)).toBe(true);
    for (const c of [crowd, phone, ...SHOWS.map((s) => s.desktop)]) {
      const e = c.each, geo = c.mesh.geometry, color = geo.getAttribute("color").array as Float32Array, toneRow = geo.getAttribute("aTone").array as Float32Array;
      for (let i = 0; i < c.count; i++) {
        const numbers = [e.dress[3 * i], e.dress[3 * i + 1], e.dress[3 * i + 2], e.aTone[4 * i], e.aTone[4 * i + 1], e.aTone[4 * i + 2], e.aTone[4 * i + 3]];
        const limits = [TONE, TONE, PATTERNS * SEEDS, TONE, TONE, TONE, LIMIT];
        expect(numbers.map((v, k) => Number.isInteger(v) && v >= 0 && v < limits[k])).toEqual(numbers.map(() => true));
        const k = c.corners[i];
        expect([...color.subarray(3 * k, 3 * k + 3), ...toneRow.subarray(4 * k, 4 * k + 4)]).toEqual(numbers);
      }
    }
  });

  it("gives no figure a face: the front of every head is one smooth form in its skin, from any camera, with nothing on it", () => {
    // The head is the egg alone where a face would be: every face of it in front of the ears and under the brow takes the figure's skin
    // (SELF), one tone, so nothing marks eyes, a nose or a mouth by colour; and no part stands in front of it there but a cap's bill
    // over the brow, and no figure has a beard. The tones put no pattern on a head (only a top's faces take one).
    const marks = (geo: typeof crowd.figure) => { const m = geo.getAttribute("aMark"), p = geo.getAttribute("position"); return Array.from({ length: p.count }, (_, k) => ({ x: p.getX(k), y: p.getY(k), z: p.getZ(k), mark: vec(m, k) })); };
    for (const geo of [crowd.figure, phone.figure]) {
      const all = marks(geo), egg = all.filter((v) => v.mark.x === 6 && v.mark.y === 0);
      const brow = 1.655 + 0.06, chin = Math.min(...egg.map((v) => v.y)), mouth = chin + 0.05;
      for (let t = 0; t < egg.length; t += 3) {
        const mid = { y: (egg[t].y + egg[t + 1].y + egg[t + 2].y) / 3, z: (egg[t].z + egg[t + 1].z + egg[t + 2].z) / 3 };
        if (mid.z > 0.06 && mid.y < brow - 0.005) expect(egg[t].mark.z % TINTS).toBe(3);
      }
      const front = all.filter((v) => v.mark.y !== 0 && v.mark.x === 6 && v.z > 0.1 && v.y > mouth && v.y < brow - 0.02);
      const allowed = new Set([PART.BILL, PART.BRIM, PART.BAND, PART.CROWN, PART.WREATH, PART.HAIR]);
      expect([...new Set(front.map((v) => v.mark.y))].filter((bit) => !allowed.has(bit))).toEqual([]);
      // What may come near the face is over the brow (a bill, a brim, a band, a crown or a wreath) or round it (hair), never on it.
      for (const v of front.filter((w) => w.mark.y !== PART.HAIR)) expect(v.y).toBeGreaterThan(1.655 + 0.02);
    }
    const out: Rgb = { r: 0, g: 0, b: 0 }, dress = { w: 0 };
    for (const tint of [2, 3, 8]) {
      out.r = tone(0x806040); out.g = tone(0x204080); out.b = PATTERN.TIE + PATTERNS * 7;
      runTones(null, out, { x: 6, y: 0, z: tint, w: 0 }, null, null, 1, null, { x: 0, y: 0, z: 0, w: 1 }, null, { x: tone(0x404040), y: tone(0x303030), z: tone(0x907060), w: 0 }, 0, 0, 0, 0, null, null, dress, {});
      expect([tint, dress.w]).toEqual([tint, 0]);
    }
  });
});
