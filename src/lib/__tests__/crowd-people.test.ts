// People, what shows over the heads, and the hair and hats: the variety of the crowd and its near-alike pins. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it, vi } from "vitest";
import { BIG, BUILD_ENDS, Chosen, Day, ERA_SHOWS, FIXED, Figure, MIXES, Palette, Person, Pose, SEEDED, SEVENTIES, SHOWS, Seat, Tri, Vertex, befriended, carries, crowd, dateOf, dayOf, depth, dot3, figureNumbers, figures, figuresOf, flat, hills, kitOf, line, matrix, moveOf, nx, nz, own, path, peopleOf, phone, phones, placedOf, plain, plainDay, posed, put, rich, sub, trisOf, ux, uz, vec, wears } from "./crowd-shared";
// @ts-expect-error -- three ships no types
import * as THREE from "three";
import {
  backOf, BAG_BOX, bags, BEAR_LEGS, BRIM_OUT, buildCrowd, BUNCH, CHOICES, DYE_APART, dyeFor, hexApart, JESTER, LOOSE_FALL, CLOTHS, CREST, crestOf,
  CUT, CYCLE, DYE, DYED, DYED_PROPS, FORMS, formOfMark, formsOf, FRIEND_HAND, HANG, inView, LEG, LOW, MOVES, only, OUTLINE, outlineOf, OVERHEAD,
  PART, people, PLAIN_LEAVES_OUT, plainly, poseOf, PROP_EVERY, PROPS, QUIET, dressOn, HAIRS, standerOf, TINT, RIG, wardrobe, WARDROBE,
  SHARE, SHOULDER_X, SHOULDER_Y, SITS, STANDS, stances, TALL, tone, wearing, without, reaches,
} from "../../../public/world/crowd.js";
import {  } from "../../../public/world/avatar.js";
import { FACING, STAGE, STAGE_COLUMN, TEST_POSES } from "../../../public/world/ground.js";
import { budgetFor } from "../../../public/world/quality.js";
import { wholeGroups } from "../../../public/world/seats.js";

describe("the crowd's people", () => {
  const all = hills.map((c) => ({ who: peopleOf(c), placed: placedOf.get(c)! }));
  // How many of what makes an outline two people share.
  const shared = (a: Record<string, unknown>, b: Record<string, unknown>) => OUTLINE.filter((slot: string) => a[slot] === b[slot]).length;


  it("are every one a different person on every hill: no two figures of a crowd share an outline, on a desktop or as a phone draws them", () => {
    // An outline is a figure's stature, build, legs, top, hair, headwear, back and what it carries. Three hills, whose landmarks
    // take different seats: 292 figures where none stands near the crowd, which is every seat the path and the bears' line leave.
    expect(all.map(({ who }) => who.length)).toEqual([hills[0].count, 292, hills[2].count]);
    for (const { who, placed } of all) {
      expect(new Set(who.map((p) => outlineOf(p))).size).toBe(who.length);
      expect(new Set(who.map((p) => outlineOf(plainly(p)))).size).toBe(who.length);
      // And whole groups of the first 150, a phone's crowd, and of the half that the quality ladder leaves, a desktop's and a phone's,
      // are as varied: each still has at least four kinds of everything that makes an outline, and every way of moving; but a phone's
      // half, the first 75, seven of the eight. Clapping is dealt to 6 in 100 of the grown who stand with their arms free, of whom
      // each hill's first 75 hold 34, so one hill in ten has none clapping there: the second hill's 75 have none (they had one before
      // the hair and hats were dealt anew), and every other way of moving.
      for (const few of [150, Math.ceil(who.length / 2), 75].map((n) => who.slice(0, wholeGroups(placed, n)))) {
        for (const slot of OUTLINE as string[]) {
          const kinds = new Set(few.map((p) => (plainly(p) as Record<string, unknown>)[slot]));
          expect([slot, kinds.size >= (slot === "back" ? 2 : 4)]).toEqual([slot, true]);
        }
        expect(new Set(few.map((p) => p.move)).size).toBeGreaterThanOrEqual(few.length < 100 ? MOVES.length - 1 : MOVES.length);
      }
    }
  });

  it("gives no two figures one outline as a phone draws them, on a made-up hill of 2,000 seats: where two would be one, another person is drawn", () => {
    // A phone's figure leaves parts out, so two people who differ only in those would be one on a phone. Three shows' hills never
    // bring such a pair up, so a crowd that compared whole outlines alone would pass there by luck. Here 2,000 seats stand 20 m
    // apart, far from each other and from the stage, where nothing but that rule chooses between the people a seat's stream draws.
    const far = Array.from({ length: 2000 }, (_, i) => ({ x: 2000 + 20 * (i % 50), z: 2000 + 20 * Math.floor(i / 50), r: 0, sit: false }));
    const who = people(far);
    expect(new Set(who.map((p) => outlineOf(p))).size).toBe(2000);
    expect(new Set(who.map((p) => outlineOf(plainly(p)))).size).toBe(2000);
    // And the rule did choose: some figure's first draw was passed over for another, as its plain outline was taken.
    const first = people(far.slice(0, 1))[0];
    expect(outlineOf(who[0])).toBe(outlineOf(first));
  }, 30000);

  it("stand each figure among neighbours unlike it: no two within 8 m share more than five of the eight things that make an outline, none within 4 m more than four, and the two nearest never dress alike", () => {
    // Five of eight is the bar people() keeps (SHARE). It is a step looser than the five of nine it was while a beard was one of
    // them, when two figures without one, most pairs, shared at most four of the other eight; how alike near figures look is held
    // below, by their outlines (the crowd's shapes).
    expect(OUTLINE).toHaveLength(8);
    expect(SHARE).toEqual([4, 5]);
    for (const { who, placed } of all) {
      let most = 0, close = 0, pairs = 0, sameTop = 0, sameMove = 0;
      who.forEach((p, i) => {
        const near = who.map((q, j) => ({ q, d: Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z) })).filter((_, j) => j !== i).sort((a, b) => a.d - b.d);
        for (const { q, d } of near) {
          if (d >= 8) break;
          const s = shared(p as Record<string, unknown>, q as Record<string, unknown>);
          most = Math.max(most, s); pairs += 1;
          if (d < 4) close = Math.max(close, s);
        }
        // Within 4 m, none wears its top in its colour, and none moves its way with its legs and its hair.
        for (const { q, d } of near) if (d < 4) {
          if (q.colour.top === p.colour.top && q.top === p.top) sameTop += 1;
          if (q.move === p.move && q.legs === p.legs && q.hair === p.hair) sameMove += 1;
        }
      });
      expect(pairs).toBeGreaterThan(2000);
      expect(most).toBeLessThanOrEqual(5);
      expect(close).toBeLessThanOrEqual(4);
      expect(sameTop).toBe(0);
      expect(sameMove).toBe(0);
    }
  });

  it("wear their era's coats, hoods and fringes (WARDROBE), each its share of those it can go to: a coat over a shirt and trousers, a hood on a short or tied-back head of hair, a fringe on a poncho or a shawl", () => {
    type Worn = { stature: string; top: string; legs: string; prop: string; hair: string; back: string; coat: string; hood: string; fringe: boolean; hem: number };
    const F = FORMS as Record<string, string[]>, P = PART as Record<string, number>;
    const SHOW_OF: Record<string, string> = { "1965-06-01": "1970-08-30", "1971-01-01": SEVENTIES, "1980-01-01": "1986-07-04", "1990-01-01": "1990-12-09" };
    for (const [from, , shares] of WARDROBE as [string, string, Record<string, number>][]) {
      const dealt = all.flatMap(({ placed }) => wardrobe(people(placed), from)) as unknown as Worn[];
      const pooled = SEEDED.map((seed) => dayOf(seed, SHOW_OF[from]).who as unknown as Worn[]);
      const takes = {
        coat: (p: Worn) => p.stature !== "child" && p.top === "shirt" && ["jeans", "bells", "shorts"].includes(p.legs) && !["hoop", "drum", "stand"].includes(p.prop),
        hood: (p: Worn) => p.coat !== "coat" && ["shirt", "tee"].includes(p.top) && ["bald", "crop", "bun"].includes(p.hair) && !["roll", "both"].includes(p.back) && p.prop !== "rider",
        fringe: (p: Worn) => ["poncho", "shawl"].includes(p.top),
      };
      const wears = { coat: (p: Worn) => p.coat === "coat", hood: (p: Worn) => p.hood === "hood", fringe: (p: Worn) => p.fringe === true };
      for (const name of ["coat", "hood", "fringe"] as const) {
        // None wears one it cannot take, and of those who can, the era's share do: within 8 points, or two and a half times the spread a
        // share of so few has by chance. Each seat draws what it wears besides from a stream of its own, the same on every day
        // (wardrobe), so the share is taken over the fifteen days of SEEDED in the era's own show, and its spread is that of as many
        // draws as those days' seats make apart: each seat counted as often as one who can take it sits there, as many as (Σw)² / Σw².
        // On the three hills alone, which stand many of the same people at the same seats, the 110 who could take a coat in the
        // seventies were 84 draws apart, and 54 % of them wore one, past two and a half times that spread of the era's 40 %.
        for (const who of [dealt, ...pooled]) expect([from, name, who.filter((p) => wears[name](p) && !takes[name](p)).length]).toEqual([from, name, 0]);
        const seats = new Map<number, number>();
        let can = 0, wore = 0;
        for (const who of pooled) who.forEach((p, i) => { if (!takes[name](p)) return; can += 1; wore += wears[name](p) ? 1 : 0; seats.set(i, (seats.get(i) ?? 0) + 1); });
        const apart = can ** 2 / [...seats.values()].reduce((sum, w) => sum + w * w, 0), share = wore / can, want = shares[name];
        expect([from, name, apart > 50, Math.abs(share - want) <= Math.max(0.08, 2.5 * Math.sqrt((want * (1 - want)) / apart))]).toEqual([from, name, true, true]);
      }
      // What each wears is drawn: a coat is the skirt's second form, hemmed from 0.58 to 0.72 of the legs; a hood its own part; a
      // fringe the poncho's second form; and none of it changes who a person is (people() deals them first).
      for (const p of dealt.filter((q) => q.coat === "coat").slice(0, 20)) {
        expect([(formsOf(p) as Record<number, number>)[P.SKIRT], wearing(p).parts & P.SKIRT, p.hem >= 0.58 && p.hem <= 0.72]).toEqual([F.SKIRT.indexOf("coat"), P.SKIRT, true]);
      }
      for (const p of dealt.filter((q) => q.hood === "hood").slice(0, 20)) expect(wearing(p).parts & P.HOOD).toBe(P.HOOD);
      for (const p of dealt.filter((q) => q.fringe).slice(0, 20)) expect((formsOf(p) as Record<number, number>)[P.PONCHO]).toBe(F.PONCHO.indexOf("fringed"));
      const bare = (p: object, keys: string[]) => Object.fromEntries(Object.entries(p).filter(([k]) => !keys.includes(k)));
      expect(dealt.map((p) => bare(p, ["coat", "hood", "fringe", "hem"]))).toEqual(all.flatMap(({ placed }) => people(placed)).map((p) => bare(p, ["hem"])));
    }
    // The sixties and seventies wear no hoods; the nineties the most coats and hoods.
    expect((WARDROBE as [string, string, Record<string, number>][]).map(([, , w]) => w.hood)).toEqual([0, 0, 0.15, 0.35]);
  }, 240000);

  it("spread their heights and builds by seed, each within its stature's and its build's range, and every build and stature has its share", () => {
    // How tall each is beside the standard figure, by stature; its girth and shoulders by build (a child's its own); its legs' length
    // and its head's size: the ranges people() deals from, which the figure's aBody carries to the shader.
    const TALLS: Record<string, number[]> = { child: [0.52, 0.66], teen: [0.72, 0.82], short: [0.84, 0.92], mid: [0.93, 1.01], tall: [1.02, 1.08] };
    const GIRTHS: Record<string, number[]> = { slight: [0.82, 0.92], average: [0.95, 1.08], stout: [1.32, 1.6], broad: [1.0, 1.12], pear: [1.2, 1.4] };
    const WIDES: Record<string, number[]> = { slight: [0.8, 0.9], average: [0.92, 1.0], stout: [0.95, 1.04], broad: [1.02, 1.04], pear: [0.8, 0.88] };
    const within = (v: number, [lo, hi]: number[]) => v >= lo && v <= hi;
    const everyone = all.flatMap(({ who }) => who), out: string[] = [];
    for (const p of everyone) {
      const child = p.stature === "child";
      if (!within(p.tall, TALLS[p.stature])) out.push(`${p.stature} ${p.tall}`);
      if (!within(p.girth, child ? [0.9, 1.05] : GIRTHS[p.build])) out.push(`${p.build} girth ${p.girth}`);
      if (!within(p.wide, child ? [0.88, 0.96] : WIDES[p.build])) out.push(`${p.build} wide ${p.wide}`);
      if (!within(p.leg, child ? [0.86, 0.92] : [0.93, 1.07])) out.push(`legs ${p.leg}`);
      if (!within(p.big, child ? [1.22, 1.32] : p.stature === "teen" ? [1.08, 1.12] : [0.95, 1.05])) out.push(`head ${p.big}`);
    }
    expect(out).toEqual([]);
    // Spread across each range, not bunched: an adult's height fills the span from short to tall, and every build and stature is dealt
    // near its share (CHOICES), within half of it.
    const adults = everyone.filter((p) => !["child", "teen"].includes(p.stature)).map((p) => p.tall);
    expect([Math.min(...adults) < 0.85, Math.max(...adults) > 1.07]).toEqual([true, true]);
    // And as the statures share the adults out: on average a little under the standard figure, spread about it by some 6 % of it.
    const average = adults.reduce((sum, t) => sum + t, 0) / adults.length, spread = Math.sqrt(adults.reduce((sum, t) => sum + (t - average) ** 2, 0) / adults.length);
    expect([adults.length > 500, average > 0.955 && average < 0.985, spread > 0.055 && spread < 0.07]).toEqual([true, true, true]);
    for (const [slot, choices] of [["build", CHOICES.build], ["stature", CHOICES.stature]] as [string, [string, number][]][]) {
      const total = choices.reduce((sum, [, w]) => sum + w, 0);
      for (const [name, w] of choices) {
        const share = everyone.filter((p) => (p as unknown as Record<string, string>)[slot] === name).length / everyone.length;
        expect([slot, name, share > (0.5 * w) / total && share < (1.5 * w) / total]).toEqual([slot, name, true]);
      }
    }
    // And the figure is drawn as its person is built: its girth, shoulders, legs and head in aBody.
    const drawn = figuresOf(hills[1]), dealt = all[1].who;
    expect(drawn.map((f) => [f.body.x, f.body.y, f.body.z, f.body.w])).toEqual(dealt.map((p) => [p.girth, p.wide, p.leg, p.big].map(Math.fround)));
  });

  it("are the same people at the same seats for a smaller crowd as for a larger, and the same every time", () => {
    const { who, placed } = all[1];
    expect(wardrobe(people(placed))).toEqual(who);
    expect(wardrobe(people(placed.slice(0, 150)))).toEqual(who.slice(0, 150));
    expect(wardrobe(people(placed.slice(0, 40)))).toEqual(who.slice(0, 40));
    // A phone's crowd on the first hill is the desktop's first whole groups up to 150, each drawn plainly.
    expect(phone.count).toBe(wholeGroups(placedOf.get(crowd)!, 150));
    // Each wears what it is, as its stance has it, which its own numbers say (stances).
    const stanceOf = (f: Figure) => { const st = Math.floor(f.wear.y / 16384); return { stand: (STANDS as string[])[st % 16], sit: (SITS as string[])[Math.floor(st / 16)] }; };
    expect(phones.map((f) => f.wear.x)).toEqual(peopleOf(crowd).slice(0, phone.count).map((p, i) => wearing(plainly({ ...p, stance: stanceOf(phones[i]) })).parts));
    // A friend standing with a taller one dances as that one does (stances' `lead`, whose number each figure's aFig.y carries).
    const dealtTo = peopleOf(crowd), leadOf = (f: Figure) => dealtTo.findIndex((_, j) => Math.fround((j * 0.618034) % 1) === f.fig.y);
    expect(figures.map((f) => [f.wear.x, f.wear.y])).toEqual(dealtTo.map((p, i) => { const w = wearing({ ...p, move: dealtTo[leadOf(figures[i])].move, stance: stanceOf(figures[i]) }); return [w.parts, w.style]; }));
    // and a phone's first figures stand and sit as the desktop's do.
    expect(phones.map(stanceOf)).toEqual(figures.slice(0, phone.count).map(stanceOf));
  });

  it("carry a few of each thing across the hill, sparingly, and nothing overhead between a test pose and the band", () => {
    for (const { who, placed } of all) {
      const carried = (list: typeof who) => Object.fromEntries((PROPS as string[]).map((prop) => [prop, list.filter((p) => p.prop === prop).length]));
      // One figure in PROP_EVERY at the most carries something, each thing in its turn: three to seven of each on a desktop for each
      // time it comes in the turn, a child on the shoulders twice.
      const counts = carried(who), turns = (prop: string) => (PROPS as string[]).filter((other) => other === prop).length;
      expect(turns("rider")).toBe(2);
      for (const prop of PROPS as string[]) { expect([prop, counts[prop] >= 3 * turns(prop)]).toEqual([prop, true]); expect([prop, counts[prop] <= 7 * turns(prop)]).toEqual([prop, true]); }
      expect(who.filter((p) => p.prop !== "none").length).toBeLessThanOrEqual(Math.ceil(who.length / PROP_EVERY));
      // A phone's 150 have at least one of each that a phone draws, which is all but a hoop and a drum: what rises over the heads,
      // a child on the shoulders among it, is the skyline a phone keeps.
      const few = carried(who.slice(0, 150).map((p) => plainly(p)) as typeof who);
      for (const prop of (PROPS as string[]).filter((prop) => prop !== "hoop" && prop !== "drum")) expect([prop, few[prop] >= 1]).toEqual([prop, true]);
      expect([few.hoop, few.drum]).toEqual([0, 0]);
      // What stands over a head stands out of each test pose's view of the band.
      expect([...(OVERHEAD as string[])].sort()).toEqual((PROPS as string[]).filter((prop) => !["finger", "hoop", "drum"].includes(prop)).sort());
      who.forEach((p, i) => { if ((OVERHEAD as string[]).includes(p.prop)) expect([p.prop, i, inView(placed[i].x, placed[i].z)]).toEqual([p.prop, i, false]); });
      // And the strip each pose sees the band through is real: seats do stand in it.
      expect(placed.filter((s) => inView(s.x, s.z)).length).toBeGreaterThan(20);
    }
    // The strip runs from each pose to the stage's centre and takes in the band's width there.
    for (const pose of Object.values(TEST_POSES) as { x: number; z: number }[]) {
      expect(inView(pose.x + 0.5 * (STAGE[0] - pose.x), pose.z + 0.5 * (STAGE[1] - pose.z))).toBe(true);
      expect(inView(STAGE[0] - 12 * ux + 6 * nx, STAGE[1] - 12 * uz + 6 * nz)).toBe(false);
    }
    expect(inView(STAGE[0] + 12 * ux + 5 * nx, STAGE[1] + 12 * uz + 5 * nz)).toBe(true);
    expect(inView(STAGE[0] + 40 * ux + 30 * nx, STAGE[1] + 40 * uz + 30 * nz)).toBe(false);
  });

  it("move in a mix on any day: on thirty days' gatherings, no figure's four nearest all move its way, which people() rules out as it goes", () => {
    // And day 198's, where a hoop, which leaves its holder only to sway, once fell to a figure whose swaying made a patch.
    for (const seed of [...Array.from({ length: 30 }, (_, k) => k), 198]) {
      const { placed, who: dealt } = plainDay(seed), who = dealt as unknown as { move: string }[];
      const patches = who.filter((p, i) => {
        const near = who.map((q, j) => ({ q, d: Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z) })).filter((_, j) => j !== i).sort((a, b) => a.d - b.d).slice(0, 4);
        return near.every(({ q }) => q.move === p.move);
      }).length;
      expect([seed, patches]).toEqual([seed, 0]);
    }
  }, 30000);

  it("stand and sit each unlike its neighbours: no two within 1.6 m share a pose, standing or seated, and every way of standing and sitting has its share", () => {
    // A figure's pose standing is what its arms do and which leg its weight is on (poseOf); seated, how it sits and what it holds. Read
    // from each figure's own numbers on three hills, a desktop's whole crowd each.
    const stanceOf = (c: typeof crowd, i: number) => { const st = Math.floor(c.each.aWear[4 * i + 1] / 16384); return { stand: (STANDS as string[])[st % 16], sit: (SITS as string[])[Math.floor(st / 16)] }; };
    const share: Record<string, number> = {};
    let clashes = 0, crowded = 0, pairs = 0, standing = 0, seated = 0, friends = 0;
    for (const c of hills) {
      const placed = placedOf.get(c)!, who = peopleOf(c), dealt = placed.map((_, i) => stanceOf(c, i));
      placed.forEach((seat, i) => {
        const key = `${seat.sit ? "sit" : "stand"} ${seat.sit ? dealt[i].sit : dealt[i].stand}`;
        share[key] = (share[key] ?? 0) + 1;
        if (seat.sit) seated += 1; else standing += 1;
        if (["round", "roundLeft"].includes(dealt[i].stand)) friends += 1;
        for (let j = i + 1; j < placed.length; j++) {
          if (Math.hypot(placed[j].x - seat.x, placed[j].z - seat.z) >= 1.6) continue;
          pairs += 1;
          if (poseOf(who[i], dealt[i].stand) === poseOf(who[j], dealt[j].stand)) clashes += 1;
          if (`${dealt[i].sit} ${who[i].prop}` === `${dealt[j].sit} ${who[j].prop}`) { if (seat.sit || placed[j].sit) clashes += 1; else crowded += 1; }
        }
      });
    }
    expect(pairs).toBeGreaterThan(300);
    expect(clashes).toBe(0);
    // Friends are few as dealt, and these hills have one pair: the free-armed day's stand together too.
    const free = befriended();
    for (let i = 0; i < free.count; i++) {
      const { stand } = stanceOf(free, i);
      if (stand.startsWith("round") || stand.startsWith("waist")) share[`stand ${stand}`] = (share[`stand ${stand}`] ?? 0) + 1;
      if (stand.startsWith("round")) friends += 1;
    }
    // Two that stand sit only as the whole crowd does (uSit), and a few of them share a way of sitting where the ground or the bear
    // lets one of them sit only one way (stances): on forty days' crowds, 21 pairs of 8,024 neighbours (#207's text).
    expect(crowded).toBeLessThanOrEqual(pairs / 200);
    // Every way of standing and of sitting is there; on one leg or the other, about half of those that stand; none is over 40 % of its
    // kind, and the least is one in a hundred: the arm round a friend, in pairs, and lying back, on a blanket.
    for (const stand of STANDS as string[]) expect([stand, (share[`stand ${stand}`] ?? 0) > 0]).toEqual([stand, true]);
    for (const sit of SITS as string[]) expect([sit, (share[`sit ${sit}`] ?? 0) > 0]).toEqual([sit, true]);
    const of = (kind: string, names: string[]) => names.reduce((n, name) => n + (share[`${kind} ${name}`] ?? 0), 0) / (kind === "sit" ? seated : standing);
    expect(of("stand", ["left", "right"])).toBeGreaterThan(0.4);
    expect(of("stand", ["left", "right"])).toBeLessThan(0.65);
    expect(Math.max(...(STANDS as string[]).map((name) => of("stand", [name])), ...(SITS as string[]).map((name) => of("sit", [name])))).toBeLessThan(0.4);
    expect(of("sit", ["recline"])).toBeGreaterThan(0.005);
    expect(friends).toBeGreaterThan(1);
    // Friends stand in twos: as many hold the other round its waist as round its shoulders.
    expect((STANDS as string[]).filter((name) => name.startsWith("waist")).reduce((n, name) => n + (share[`stand ${name}`] ?? 0), 0)).toBe(friends);
  });

  it("deals no way of sitting to one it is not for, even where no way fits: no one in a full poncho hugs its knees or has them up, and no one with anything on its back leans back on its hands", () => {
    // From behind, a figure in a full poncho hid all but half a percent of its legs hugging its knees, and 2.19 % with them up (the
    // from-behind test below); and one leaning back with a pack or a bedroll on it reached past the seated reaches (the reach test).
    // Each figure's way of sitting, which it takes seated and, standing or not, when the whole crowd sits (uSit), against who it is:
    // on the fixed day's hill as a desktop and a phone draw it and on two more days', as dealt; on a desktop's and a phone's crowds
    // with every seated figure covered in turn (MIXES); and with every figure in a full poncho and every grown one stout, of whom the
    // broadest fit no way but kneeling, so that buildCrowd keeps them no broader than kneels clear of the visitor's bear.
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    const budgets = Object.fromEntries(["desktop", "phone"].map((tier) => [tier, budgetFor(tier) as { crowd: number; grid: number }]));
    vi.unstubAllGlobals();
    const ponchoed = (who: Person[]) => who.map((p, i) => ({ ...p, top: "poncho", ...(p.stature !== "child" ? { build: "stout", girth: 1.32 + 0.28 * ((i * 0.618) % 1), wide: 1.04 } : {}) }));
    const crowds: [typeof crowd, Person[]][] = [crowd, phone, hills[1], hills[2]].map((c) => [c, peopleOf(c)]);
    for (const [tier, small] of [["desktop", false], ["phone", true]] as const) for (const [mix, seed] of [[MIXES.covered, 3], [MIXES.covered, 4], [ponchoed, 5], [ponchoed, 6]] as const) {
      let who: Person[] = [];
      const c = buildCrowd(new THREE.Scene(), { count: budgets[tier].crowd, path, line, landmarks: [], plain: small, seed, mix: (w: Person[], placed: { sit: boolean }[]) => (who = mix(w, placed)) });
      crowds.push([c, who]);
    }
    let ponchos = 0, packed = 0, broadest = 0;
    for (const [c, who] of crowds) for (let i = 0; i < c.count; i++) {
      const sits = SITS[Math.floor(Math.floor(c.each.aWear[4 * i + 1] / 16384) / 16)], p = who[i];
      if (p.top === "poncho") {
        ponchos += 1;
        expect([i, p.top, ["knees", "hug"].includes(sits)]).toEqual([i, "poncho", false]);
        const kneels = c.each.aSize[4 * i] * (LOW.kneel[0] + LOW.kneel[1] * c.each.aBody[4 * i]);
        expect(kneels).toBeLessThanOrEqual(own.hang - BEAR_LEGS);
        broadest = Math.max(broadest, kneels);
      }
      if (p.back !== "none") packed += 1;
      if (sits === "back") expect([i, p.back]).toEqual([i, "none"]);
    }
    expect(ponchos).toBeGreaterThan(800);
    expect(packed).toBeGreaterThan(200);
    // Some are as broad as that lets them be: before, on forty days' crowds, 88 of 2,383 in ponchos were up to 2.4 cm broader at the
    // knee, and 70 of them, fitting no other way, had their knees up.
    expect(broadest).toBeGreaterThan(own.hang - BEAR_LEGS - 0.002);
    // And where nothing fits at all, one in a full poncho kneels and anyone else has its knees up (stances).
    const placed = placedOf.get(crowd)!, anyone = peopleOf(crowd).map((p, i) => (i % 2 ? { ...p, top: "poncho" } : p));
    (stances(placed, anyone, () => false) as { sit: string }[]).forEach(({ sit }, i) => expect([i, sit]).toEqual([i, anyone[i].top === "poncho" ? "kneel" : "knees"]));
  }, 30000);

  it("holds a friend: two friends stand side by side, each one's hand rests on the other's back, dancing or not, and they dance as one, on six more days", () => {
    // Each pair on the hills and the shows' own, and on three more days' gatherings as a desktop draws them, and two days' with every
    // standing figure free-armed: the one whose arm is round the other's waist and its friend, the taller, whose arm is round its
    // shoulders. Each hand's middle, where the shader puts it, against the other's body where the shader puts that (its torso, hips,
    // neck and shoulders), in the other's own units, through a cycle standing still and dancing. Paired by their seats' distance alone,
    // within 0.9 of the slighter one's own units across, a pair on a slope or of two sizes rested a hand on the other's thighs or over
    // its shoulders, 0.1 off its back standing still, and dancing each its own way took it 0.27 off (seed 62). On ten of seeds 75 to 99
    // a hand went past the bounds below, as far as 0.12 off (seed 84, here); and on 23 and 31, here, a sweep of sixty days found the
    // hands that go furthest in under the other's back and out from it. Friends are few: on sixty days' gatherings, 46 pairs, and none
    // on 29 of the days (#207's text). On 23, and on 95 free-armed, a gate that let a hand rest further across a back (ON_BACK.across
    // to [-0.2, 0.1]) took one 0.063 off it, and 0.071.
    // Each figure's friend is the one beside it facing the same way that dances at its phase, which is the one that leads it.
    const stanceOf = (c: typeof crowd, i: number) => (STANDS as string[])[Math.floor(c.each.aWear[4 * i + 1] / 16384) % 16];
    // A hand is a mitten, a ball 0.05 round drawn in to 0.6 of it across and to 0.95 of it ahead.
    const handOf = (side: number) => rich.filter((v) => v.mark.x === (side < 0 ? 3 : 4) && v.mark.y === 0 && Math.abs(Math.hypot((v.x - side * SHOULDER_X) / 0.6, v.y - (SHOULDER_Y - 0.565), v.z / 0.95) - 0.05) < 1e-4);
    const position = crowd.figure.getAttribute("position"), marks = crowd.figure.getAttribute("aMark"), body: Vertex[][] = [];
    for (let t = 0; t < position.count; t += 3) if (marks.getX(t) === 0 && marks.getY(t) === 0) body.push([0, 1, 2].map((k) => ({ x: position.getX(t + k), y: position.getY(t + k), z: position.getZ(t + k), mark: vec(marks, t + k) })));
    const m = new THREE.Matrix4(), triangle = new THREE.Triangle(), near = new THREE.Vector3(), normal = new THREE.Vector3();
    const gaps: Record<string, number[]> = { dealt: [], free: [] }, days = [23, 31, 84];
    let rested = 0, pairs = 0;
    for (const [c, mix] of [...[...hills, ...SHOWS.map((s) => s.desktop), ...days.map((seed) => buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [], seed }))].map((c) => [c, "dealt"]),
      [buildCrowd(new THREE.Scene(), { count: Infinity, path, line, landmarks: [], seed: 95, mix: MIXES.free }), "free"], [befriended(), "free"]] as [typeof crowd, string][]) {
      const figs = figuresOf(c), seats2 = c.ground.seats as Seat[];
      const at = (f: Figure, v: Vertex, pose: Pose) => { const p = put(f, v, pose); return new THREE.Vector3(p.x, p.y, p.z); };
      for (let i = 0; i < c.count; i++) {
        if (!stanceOf(c, i).startsWith("waist")) continue;
        const j = figs.map((f, q) => q).filter((q) => stanceOf(c, q).startsWith("round") && c.each.aSize[4 * q + 2] === c.each.aSize[4 * i + 2] && figs[q].fig.y === figs[i].fig.y)
          .reduce((a, q) => (a < 0 || Math.hypot(seats2[q].x - seats2[i].x, seats2[q].z - seats2[i].z) < Math.hypot(seats2[a].x - seats2[i].x, seats2[a].z - seats2[i].z) ? q : a), -1);
        expect(j).toBeGreaterThanOrEqual(0);
        pairs += 1;
        // Side by side, facing the same way: each stands straight out to the other's side, the side its stance says. And they dance
        // as one: the same way, at the same phase and as far.
        for (const [a, b] of [[i, j], [j, i]]) {
          const face = c.each.aSize[4 * a + 2], dx = seats2[b].x - seats2[a].x, dz = seats2[b].z - seats2[a].z;
          const across = Math.cos(face) * dx - Math.sin(face) * dz, ahead = Math.sin(face) * dx + Math.cos(face) * dz;
          expect(Math.abs(ahead)).toBeLessThan(1e-5);
          expect(Math.sign(across)).toBe(stanceOf(c, a).endsWith("Left") ? -1 : 1);
        }
        expect([figs[i].wear.y % 8, figs[i].fig.y, figs[i].wear.w]).toEqual([figs[j].wear.y % 8, figs[j].fig.y, figs[j].wear.w]);
        for (const [a, b] of [[i, j], [j, i]]) {
          const side = stanceOf(c, a).endsWith("Left") ? -1 : 1, hand = handOf(side), own = figs[a].body;
          for (const dance of [0, 1.2, 1.6]) for (let beat = 0.1; beat < CYCLE; beat += 0.5) {
            const pose = { beat, dance }, mid = hand.reduce((sum, v) => sum.add(at(figs[a], v, pose)), new THREE.Vector3()).multiplyScalar(1 / hand.length);
            // Standing still, the hand rests where FRIEND_HAND says, out and up with the figure's shoulders and legs: within 0.01. One
            // that shifts its weight rests its hand round a waist 0.05 lower and nearer (shifted), where the gate took it to rest where
            // the others' does, 0.043 to 0.05 from where it does (on the free-armed days).
            if (dance === 0 && beat === 0.1) {
              const [x0, y0, z0] = FRIEND_HAND[stanceOf(c, a).startsWith("round") ? "round" : MOVES[figs[a].wear.y % 8] === "shift" ? "shifted" : "waist"];
              expect(Math.hypot(side * mid.x - x0 - SHOULDER_X * (own.y - 1), mid.y - y0 - LEG * (own.z - 1), mid.z - z0)).toBeLessThan(0.01);
              rested += 1;
            }
            mid.applyMatrix4(m.fromArray(c.each.matrix, 16 * a)).applyMatrix4(m.fromArray(c.each.matrix, 16 * b).invert());
            // How far its middle stands out from the other's surface, or (below nought) in under it: by the nearest face, and the
            // way that face looks out.
            let gap = Infinity, out = 1;
            for (const t of body) {
              triangle.set(...t.map((v) => at(figs[b], v, pose)));
              triangle.closestPointToPoint(mid, near);
              if (near.distanceTo(mid) < gap) { gap = near.distanceTo(mid); out = Math.sign(triangle.getNormal(normal).dot(mid.clone().sub(near))) || 1; }
            }
            gaps[mix].push(gap * out);
          }
        }
      }
    }
    // Some pairs to look at, whatever the mix of people (22 on these crowds, 13 of them the free-armed days'). As the world deals
    // them, every hand's middle no further off the other's body than the hand's own half-breadth (0.05), and no more than 0.03 in
    // under it, so that the hand is on it and its half that faces out shows: on the sixty days, from 0.0241 in to 0.0425 out, and
    // here from 0.0151 in to 0.0395 out. A hand 0.05 in, buried to its back, fails. With every standing figure free-armed, which the
    // world never deals, on 460 days (0 to 99 and 300 to 659) 1,585 pairs went from 0.0385 in to 0.0616 out, past those on 17 days:
    // the furthest out (seed 577) stood 0.051 off standing still, where its friend's back is further from it than backOf has it. So
    // there, within 0.042 and 0.065: here from 0.022 in to 0.0423 out.
    expect(pairs).toBeGreaterThanOrEqual(3);
    expect(rested).toBe(2 * pairs);
    expect(Math.max(...gaps.dealt)).toBeLessThan(0.05);
    expect(Math.min(...gaps.dealt)).toBeGreaterThan(-0.03);
    expect(Math.max(...gaps.free)).toBeLessThan(0.065);
    expect(Math.min(...gaps.free)).toBeGreaterThan(-0.042);
    // The friend's back, as backOf has it, is the body's own: half its depth behind the spine, at the hips, the middle and under the
    // shoulders, for the standard figure.
    expect([backOf(0.93, 1), backOf(1.01, 1), backOf(1.4, 1)].map((v) => Math.round(v * 1000))).toEqual([124, 107, 160]);
  }, 30000);

  it("dance as far as each will: a third only a little, a quarter to a half as far as the rest, and the rest from 0.62 of the way to all of it", () => {
    // How far a figure dances is its aWear.w (DANCE), drawn with its person (QUIET).
    const sizes = [...SHOWS.flatMap(({ desktop }) => figuresOf(desktop)), ...figures].map((f) => f.wear.w);
    const quiet = sizes.filter((w) => w < 0.5);
    expect(sizes.length).toBeGreaterThan(900);
    expect(quiet.length / sizes.length).toBeGreaterThan(QUIET - 0.06);
    expect(quiet.length / sizes.length).toBeLessThan(QUIET + 0.06);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.25);
    expect(Math.min(...sizes.filter((w) => w >= 0.5))).toBeGreaterThanOrEqual(0.62);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(1);
    expect(QUIET).toBeCloseTo(1 / 3, 1);
  });

  it("move in a mix: no figure's four nearest all move its way, a few children stand among the adults, and no child carries more than a balloon", () => {
    for (const { who, placed } of all) {
      let patches = 0;
      who.forEach((p, i) => {
        const near = who.map((q, j) => ({ q, d: Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z) })).filter((_, j) => j !== i).sort((a, b) => a.d - b.d).slice(0, 4);
        if (near.every(({ q }) => q.move === p.move)) patches += 1;
      });
      expect(patches).toBe(0);
      const children = who.filter((p) => p.stature === "child");
      expect(children.length).toBeGreaterThanOrEqual(6);
      expect(children.length).toBeLessThan(0.08 * who.length);
      for (const child of children) { expect(["none", "balloon"]).toContain(child.prop); expect([child.hair, child.head].filter((name) => ["bald", "topper", "jester", "plumed", "loose"].includes(name))).toEqual([]); expect(child.tall).toBeLessThan(0.67); }
      // Whoever sits carries only what can be held seated, and moves a way a seated figure can, its arms down (the crowd's shader).
      who.forEach((p, i) => { if (placed[i].sit) { expect(["none", "stand", "finger"]).toContain(p.prop); expect(["bob", "sway", "nod", "watch"]).toContain(p.move); } });
      // So none seated turns on the spot, where buildCrowd looks only at a standing one's sweep over the ground.
      expect(who.filter((p, i) => placed[i].sit && p.move === "spin").length).toBe(0);
      // Whoever holds a thing up sways or stands, so that nothing held overhead jigs on every beat.
      for (const p of who) if (["flag", "balloon", "finger", "stand", "rider", "hoop"].includes(p.prop)) expect([p.prop, ["sway", "watch"].includes(p.move)]).toEqual([p.prop, true]);
    }
    // Where a flag falls to the seat of one who would have been a child, a short grown figure holds it. Here every seat but a child's
    // sits, so the flag, which no one seated holds, waits for that seat.
    const { who, placed } = all[1];
    const kid = who.findIndex((p, i) => i > 16 && p.stature === "child" && p.prop === "none" && !placed[i].sit && !inView(placed[i].x, placed[i].z));
    expect(kid).toBeGreaterThan(16);
    const holder = people(placed.map((seat, i) => ({ ...seat, sit: i !== kid })))[kid];
    expect([holder.prop, holder.stature]).toEqual(["flag", "short"]);
  });

  it("picks from a list of choices only those named, or all but those named, in the list's own order, and dresses whoever holds something so that it does not catch", () => {
    const list = [["a", 1], ["b", 2], ["c", 3]];
    expect(only(list, ["c", "a"])).toEqual([["a", 1], ["c", 3]]);
    expect(without(list, ["c", "a"])).toEqual([["b", 2]]);
    expect([only(list, []), without(list, [])]).toEqual([[], list]);
    // The rules made of them: a flag flies over no big round head of hair and no top hat, one beside a stand wears no skirt to the
    // ankle, a child rides on a head with little hair, and no child is bald.
    for (const { who } of all) for (const p of who) {
      if (p.prop === "flag") expect([p.hair !== "afro", p.head !== "topper"]).toEqual([true, true]);
      if (p.prop === "stand") expect(p.legs).not.toBe("maxi");
      if (p.prop === "rider") expect(["bald", "crop", "bob"]).toContain(p.hair);
      if (p.stature === "child") expect(p.hair).not.toBe("bald");
    }
  });

  it("wear what they are: each figure's parts and cut are its person's, a phone's without what its geometry leaves out", () => {
    const P = PART as Record<string, number>, C = CUT as Record<string, number>;
    const base = { stature: "mid", build: "average", legs: "jeans", top: "shirt", hair: "crop", head: "none", back: "none", prop: "none", move: "bob", akimbo: false };
    const worn = (p: Record<string, unknown>) => wearing({ ...base, ...p });
    const move = (name: string) => MOVES.indexOf(name);
    expect(worn({})).toEqual({ parts: 0, style: move("bob") });
    expect(worn({ head: "hat" }).parts).toBe(P.BRIM + P.CROWN);
    expect(worn({ head: "cap" }).parts).toBe(P.CROWN + P.BILL);
    expect(worn({ head: "bandana" }).parts).toBe(P.BAND + P.KNOT);
    expect(worn({ hair: "braids", beard: true }).parts).toBe(P.TAIL + P.TAIL2);
    // A new head or hair is a form of a part the figure had already: a beanie, a cowboy hat and a beret are crowns' (a cowboy hat's
    // brim a brim's), loose hair and bunches hair's, and a bag a pack's; no figure wears a beard, whatever it is handed.
    expect(["beanie", "cowboy", "beret"].map((head) => [worn({ head }).parts, formsOf({ ...base, head })])).toEqual([
      [P.CROWN, { [P.CROWN]: FORMS.CROWN.indexOf("beanie") }], [P.BRIM + P.CROWN, { [P.BRIM]: FORMS.BRIM.indexOf("cowboy"), [P.CROWN]: FORMS.CROWN.indexOf("cowboy") }],
      [P.CROWN, { [P.CROWN]: FORMS.CROWN.indexOf("beret") }]]);
    expect(["loose", "pigtails"].map((hair) => formsOf({ ...base, hair }))).toEqual([{ [P.HAIR]: FORMS.HAIR.indexOf("loose") }, { [P.HAIR]: FORMS.HAIR.indexOf("pigtails") }]);
    expect([worn({ back: "bag" }).parts, formsOf({ ...base, back: "bag" })]).toEqual([P.PACK, { [P.PACK]: FORMS.PACK.indexOf("bag") }]);
    expect(P.BEARD).toBeUndefined();
    expect(worn({ hair: "afro" })).toEqual({ parts: 0, style: move("bob") + 64 * C.AFRO });
    expect(worn({ legs: "tunic", top: "shawl" })).toEqual({ parts: P.SKIRT + P.PONCHO, style: move("bob") + 64 * (C.TUNIC + C.SHAWL) });
    expect(worn({ legs: "dress", top: "tee", hair: "bald" })).toEqual({ parts: P.SKIRT, style: move("bob") + 64 * (C.SHORTS + C.BARE + C.BALD) });
    expect(worn({ legs: "bells", back: "both", move: "spin" })).toEqual({ parts: P.PACK + P.ROLL, style: move("spin") + 64 * C.BELLS });
    expect(worn({ legs: "shorts", back: "roll", hair: "long", top: "poncho" })).toEqual({ parts: P.ROLL + P.HAIR + P.PONCHO, style: move("bob") + 64 * C.SHORTS });
    expect(worn({ legs: "maxi", hair: "mane", head: "floppy", prop: "drum" })).toEqual({ parts: P.SKIRT + P.HAIR + P.BRIM + P.CROWN + P.DRUM, style: move("bob") + 8 * 4 });
    expect(worn({ hair: "tail", head: "wreath", back: "pack", prop: "hoop", move: "sway" })).toEqual({ parts: P.TAIL + P.WREATH + P.PACK + P.HOOP, style: move("sway") + 8 * 5 });
    expect(worn({ head: "topper", prop: "finger", move: "watch" })).toEqual({ parts: P.BRIM + P.CROWN + P.FINGER, style: move("watch") + 8 * 2 });
    expect(worn({ head: "band", hair: "bob", prop: "stand", move: "watch" }).parts).toBe(P.BAND + P.HAIR + P.STAND);
    expect(worn({ prop: "balloon" })).toEqual({ parts: P.BALLOON, style: move("bob") + 8 });
    expect(worn({ prop: "flag", move: "sway" })).toEqual({ parts: P.POLE + P.FLAG, style: move("sway") + 8 });
    expect(worn({ prop: "rider", move: "sway" })).toEqual({ parts: P.RIDER, style: move("sway") + 8 * 3 });
    // A part in another of its forms (FORMS) is the same part, its bit once, and its form is the person's own (formsOf).
    const formed = (p: Record<string, unknown>) => [worn(p).parts, formsOf({ ...base, ...p })];
    expect(formed({ head: "knit" })).toEqual([P.CROWN, { [P.CROWN]: 1 }]);
    expect(formed({ head: "jester", hair: "dreads" })).toEqual([P.CROWN + P.HAIR, { [P.CROWN]: 2, [P.HAIR]: 1 }]);
    expect(formed({ head: "plumed", hair: "bun" })).toEqual([P.BRIM + P.CROWN + P.HAIR, { [P.CROWN]: 3, [P.HAIR]: 2 }]);
    expect(formed({ head: "flowers", prop: "pennant", move: "sway" })).toEqual([P.WREATH + P.POLE + P.FLAG, { [P.WREATH]: 1, [P.FLAG]: 2 }]);
    expect(formed({ prop: "puppet", move: "watch" })).toEqual([P.POLE + P.FLAG, { [P.POLE]: 1, [P.FLAG]: 7 }]);
    expect(formed({ prop: "bunch" })).toEqual([P.BALLOON, { [P.BALLOON]: 1 }]);
    expect(formed({ prop: "tambourine", move: "watch" })).toEqual([P.FINGER, { [P.FINGER]: 2 }]);
    expect(formed({ head: "hat", prop: "flag" })).toEqual([P.BRIM + P.CROWN + P.POLE + P.FLAG, {}]);
    expect(worn({ prop: "aloft", move: "watch" }).style).toBe(move("watch") + 8 * 2);
    expect(worn({ prop: "moon", move: "watch" }).style).toBe(move("watch") + 8);
    // A stance goes above the cut: how it stands in the ones of STANCE, how it sits in its sixteens; a cup is a part.
    const STANCE = 16384, stance = (stand: string, sit: string) => STANCE * ((STANDS as string[]).indexOf(stand) + 16 * (SITS as string[]).indexOf(sit));
    expect(worn({ move: "watch", stance: { stand: "akimbo", sit: "knees" } }).style).toBe(move("watch") + stance("akimbo", "knees"));
    expect(worn({ move: "watch", prop: "finger", stance: { stand: "left", sit: "kneel" } }).style).toBe(move("watch") + 8 * 2 + stance("left", "kneel"));
    expect(worn({ move: "nod", legs: "bells", stance: { stand: "folded", sit: "recline" } }).style).toBe(move("nod") + 64 * C.BELLS + stance("folded", "recline"));
    expect(worn({ move: "watch", stance: { stand: "cup", sit: "hug" } })).toEqual({ parts: P.CUP, style: move("watch") + stance("cup", "hug") });
    // and the whole of it is a whole number a 32-bit float holds exactly, at the most.
    expect(worn({ legs: "bells", hair: "afro", top: "shawl", prop: "hoop", move: "shift", stance: { stand: "pockets", sit: "recline" } }).style).toBeLessThan(2 ** 24);
    // A phone's: a wreath or flowers a band, braids one tail, a bedroll a pack, and no hoop or drum, so its arms hold none;
    // a child on the shoulders it keeps, which rises over the heads round it.
    const lean = plainly({ ...base, head: "wreath", hair: "braids", beard: true, back: "roll", prop: "rider", move: "sway" });
    expect(wearing(lean)).toEqual({ parts: P.BAND + P.TAIL + P.PACK + P.RIDER, style: move("sway") + 8 * 3 });
    expect(wearing(plainly({ ...base, head: "flowers", prop: "hoop", move: "sway" }))).toEqual({ parts: P.BAND, style: move("sway") });
    expect(wearing(plainly({ ...base, prop: "drum" }))).toEqual({ parts: 0, style: move("bob") });
    const kept2 = plainly({ ...base, prop: "balloon", back: "both" });
    expect(wearing(kept2).parts).toBe(P.PACK + P.BALLOON);
    // No phone's figure wears a part its geometry lacks.
    const missing = (PLAIN_LEAVES_OUT as string[]).reduce((sum, name) => sum + P[name], 0);
    for (const f of phones) expect(Math.floor(f.wear.x) & missing).toBe(0);
  });
});

describe("the crowd's skyline", () => {
  const crowds = [crowd, hills[2], SHOWS[1].desktop];
  const HEAD = 6, OVER = [PART.FLAG, PART.BALLOON, PART.POLE, PART.FINGER] as number[];
  const POSES: [string, Pose][] = [["standing", { beat: 0, dance: 0 }], ...[0.4, 1.3, 2.6, 3.5, 5.1, 6.7].flatMap((beat): [string, Pose][] => [["dancing", { beat, dance: 1.2 }], ["dancing hard", { beat, dance: 1.6 }]]),
    ["risen", { beat: 2.2, dance: 1.6, rise: 1 }], ["seated", { beat: 1.1, dance: 1.2, sit: 1 }], ["held still", { beat: 0.7, dance: 1.6, still: 1, rising: 0 }]];
  // Each triangle of a crowd's figure, its corners and its marks.
  const trianglesOf = (c: typeof crowd) => {
    const position = c.figure.getAttribute("position"), mark = c.figure.getAttribute("aMark"), out: Vertex[][] = [];
    for (let t = 0; t < position.count; t += 3) out.push([0, 1, 2].map((k) => ({ x: position.getX(t + k), y: position.getY(t + k), z: position.getZ(t + k), mark: vec(mark, t + k) })));
    return out;
  };
  const carriesOver = (f: Figure) => OVER.some((bit) => Math.floor(f.wear.x / bit) % 2 === 1);


  it("keeps a crest of one of a kind on every head: no two standing figures within CREST m share what shows over their shoulders, on a desktop or as a phone draws them", () => {
    // A crest is what rises over a figure's shoulders against the screen, the sea or the hill, from where a visitor stands: what it
    // wears on its head, its hair, what it holds up (a hoop and a drum stay down at its body) and how tall it stands. Three hills,
    // a desktop's whole crowd each and a phone's first 150, plainly.
    expect(CREST).toBe(8);
    const all = hills.map((c) => ({ who: peopleOf(c), placed: placedOf.get(c)! }));
    const counts: string[] = [];
    for (const { who, placed } of all) for (const phoneOnly of [false, true]) {
      const n = phoneOnly ? wholeGroups(placed, 150) : who.length, crest = who.slice(0, n).map((p) => crestOf(phoneOnly ? plainly(p) : p));
      const standing = Array.from({ length: n }, (_, i) => i).filter((i) => !placed[i].sit);
      let pairs = 0, same = 0, nearest = Infinity;
      for (const i of standing) for (const j of standing) {
        if (j <= i) continue;
        const d = Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z);
        if (d < CREST) { pairs += 1; if (crest[i] === crest[j]) same += 1; }
        if (crest[i] === crest[j]) nearest = Math.min(nearest, d);
      }
      expect([phoneOnly, same]).toEqual([phoneOnly, 0]);
      expect(pairs).toBeGreaterThan(phoneOnly ? 500 : 1500);
      expect(nearest).toBeGreaterThanOrEqual(CREST);
      const kinds = new Set(standing.map((i) => crest[i])).size;
      expect(kinds).toBeGreaterThan(0.7 * standing.length);
      counts.push(`${kinds}/${standing.length}`);
    }
    // And they are many: on the first hill, of 195 standing on a desktop, 170 crests; of the phone's 117, 106 (on main, 160 and 96).
    expect(counts.slice(0, 2)).toEqual(["170/195", "106/117"]);
    // What makes a crest has its kinds: fifteen heads, twelve heads of hair (a beanie, a cowboy hat, a beret, loose hair and bunches
    // among them), eighteen things held up and five heights, each worn standing.
    const who = all[0].who.filter((_, i) => !all[0].placed[i].sit);
    expect([new Set(who.map((p) => p.head)).size, new Set(who.map((p) => p.hair)).size, new Set(who.map((p) => p.prop)).size, new Set(who.map((p) => p.stature)).size]).toEqual([15, 12, 18, 5]);
  });

  it("holds what it holds up clear of its own head, its hat and its hair, standing, dancing, risen, seated and held still", () => {
    // Each figure that holds something up, its pole, what flies or stands on it and its balloons, against the triangles of its head,
    // what it wears there and its hair, as the shader puts both: no edge of the one passes through a face of the other, and no
    // corner of the one comes within a centimetre of the other.
    const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), triangle = new THREE.Triangle(), near = new THREE.Vector3();
    const v3 = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);
    const hits: string[] = [];
    let carriers = 0, least = Infinity;
    for (const c of crowds) {
      const all2 = trianglesOf(c), named = (f: Figure) => `${f.i} (${Object.entries(PART).filter(([, bit]) => carries(f, bit as number, f.forms?.[bit as number] ?? 0)).map(([name, bit]) => `${name}${f.forms?.[bit as number] ? `.${FORMS[name as keyof typeof FORMS][f.forms[bit as number]]}` : ""}`).join(" ")}, head ${f.body.w.toFixed(2)})`;
      for (const f of figuresOf(c).filter(carriesOver)) {
        carriers += 1;
        const worn = all2.filter((t) => wears(f, t[0]));
        const heads = worn.filter((t) => t[0].mark.x === HEAD), held = worn.filter((t) => OVER.includes(t[0].mark.y) && t[0].mark.x !== HEAD);
        for (const [state, pose] of POSES) {
          const H = heads.map((t) => t.map((v) => v3(put(f, v, pose)))), O = held.map((t) => t.map((v) => v3(put(f, v, pose))));
          const what = (k: number, j: number) => ` [${heads[k][0].mark.y}.${formOfMark(heads[k][0].mark.z)} by ${held[j][0].mark.y}.${formOfMark(held[j][0].mark.z)} at ${O[j][0].y.toFixed(2)}]`;
          const box = new THREE.Box3().setFromPoints(H.flat()).expandByScalar(0.02);
          for (const [j, o] of O.entries()) {
            if (!box.intersectsBox(new THREE.Box3().setFromPoints(o))) continue;
            for (const [k, h] of H.entries()) {
              triangle.set(h[0], h[1], h[2]);
              for (const p of o) { triangle.closestPointToPoint(p, near); least = Math.min(least, near.distanceTo(p)); if (near.distanceTo(p) < 0.01) hits.push(`${named(f)} ${state}: a corner ${near.distanceTo(p).toFixed(3)} off${what(k, j)}`); }
              for (let k = 0; k < 3; k++) {
                a.copy(o[k]); b.copy(o[(k + 1) % 3]);
                const length = a.distanceTo(b);
                if (length < 1e-9) continue;
                ray.set(a, b.clone().sub(a).normalize());
                if (ray.intersectTriangle(h[0], h[1], h[2], false, q) && q.distanceTo(a) <= length) hits.push(`${named(f)} ${state}: an edge through it${what(k, j)}`);
              }
            }
          }
        }
      }
    }
    expect([...new Set(hits)].slice(0, 10)).toEqual([]);
    expect(carriers).toBeGreaterThan(150);
    expect(least).toBeLessThan(0.1);
  }, 120000);

  it("holds what it holds up clear of every head round it: nothing held up passes through a neighbour's head, its hat or its hair, or comes within a centimetre of it", () => {
    // Each figure that holds something up, and each figure within 2 m of it, both as the shader puts them in the world through the same
    // beats: no edge of what is held up (its pole, what flies or stands on it, its balloons and their strings, and what a raised hand
    // holds) passes through a face of the other's head, what it wears there or its hair, and no corner of it comes within a centimetre
    // of one. And they come near: what is held up stands within 0.5 m across of a neighbour's head's reach.
    const hits: string[] = [];
    let pairs = 0, closest = Infinity;
    const m = new THREE.Matrix4(), ray = new THREE.Ray(), q = new THREE.Vector3(), b = new THREE.Vector3(), triangle = new THREE.Triangle(), near = new THREE.Vector3();
    for (const c of crowds) {
      const figs = figuresOf(c), seats2 = c.ground.seats as Seat[], all2 = trianglesOf(c);
      // Each figure's head and what it holds up, as triangles in the world in each pose, worked out once.
      const placed = new Map<string, THREE.Vector3[][]>();
      const inWorld = (f: Figure, which: string, k: number) => {
        const key = `${f.i} ${which} ${k}`;
        if (!placed.has(key)) {
          m.fromArray(c.each.matrix, 16 * f.i);
          const mine = all2.filter((t) => wears(f, t[0]) && (which === "head" ? t[0].mark.x === HEAD : OVER.includes(t[0].mark.y) && t[0].mark.x !== HEAD));
          placed.set(key, mine.map((t) => t.map((v) => { const p = put(f, v, POSES[k][1]); return new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(m); })));
        }
        return placed.get(key)!;
      };
      for (const f of figs.filter(carriesOver)) for (const g of figs) {
        if (g.i === f.i || Math.hypot(seats2[g.i].x - seats2[f.i].x, seats2[g.i].z - seats2[f.i].z) > 2) continue;
        pairs += 1;
        for (const [k, [state]] of POSES.entries()) {
          const H = inWorld(g, "head", k), O = inWorld(f, "held", k), corners = H.flat(), box = new THREE.Box3().setFromPoints(corners).expandByScalar(0.02);
          const skull = corners.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / corners.length);
          const out = Math.max(...corners.map((p) => Math.hypot(p.x - skull.x, p.z - skull.z)));
          for (const o of O) {
            for (const p of o) closest = Math.min(closest, Math.hypot(p.x - skull.x, p.z - skull.z) - out);
            if (!box.intersectsBox(new THREE.Box3().setFromPoints(o))) continue;
            for (const h of H) {
              triangle.set(h[0], h[1], h[2]);
              for (const p of o) if (triangle.closestPointToPoint(p, near).distanceTo(p) < 0.01) hits.push(`${f.i} by ${g.i}, ${state}: a corner ${near.distanceTo(p).toFixed(3)} off`);
              for (let e = 0; e < 3; e++) {
                const a = o[e], length = a.distanceTo(o[(e + 1) % 3]);
                if (length < 1e-9) continue;
                ray.set(a, b.copy(o[(e + 1) % 3]).sub(a).normalize());
                if (ray.intersectTriangle(h[0], h[1], h[2], false, q) && q.distanceTo(a) <= length) hits.push(`${f.i} by ${g.i}, ${state}: an edge through it`);
              }
            }
          }
        }
      }
    }
    expect([...new Set(hits)].slice(0, 10)).toEqual([]);
    expect(pairs).toBeGreaterThan(100);
    expect(closest).toBeLessThan(0.5);
  }, 240000);

  it("holds things up well over the heads, from the hill: a sixth of those who stand hold something 90 cm over every head within 2 m, children on the shoulders among them, on a desktop and nearly as many on a phone", () => {
    // Each standing figure, as the shader stands it still, and the highest point of what it holds up (a pole and what flies or stands
    // on it, its balloons and a child on its shoulders) against the highest head within 2 m of it, its own among them: the fixed day's
    // whole crowd and another hill's on a desktop, and the fixed day's on a phone, where a figure stands 3.15 m (PERSON). The crowd
    // before this held a few things up, none of them 90 cm over the heads round it: the top of a pole stood no higher than the hands'
    // own reach up (TOP was 2.08), which the tallest stood within.
    const UP = [PART.FLAG, PART.BALLOON, PART.POLE, PART.RIDER] as number[], pose = { beat: 0, dance: 0 };
    const m = new THREE.Matrix4(), w = new THREE.Vector3();
    const shares: string[] = [];
    for (const [c, vertices] of [[crowd, rich], [hills[1], rich], [phone, plain]] as const) {
      const figs = figuresOf(c), seats2 = c.ground.seats as Seat[];
      const highest = (f: Figure, which: (v: Vertex) => boolean) => {
        m.fromArray(c.each.matrix, 16 * f.i);
        let y = -Infinity;
        for (const v of vertices) if (which(v) && wears(f, v)) { const p = put(f, v, pose); y = Math.max(y, w.set(p.x, p.y, p.z).applyMatrix4(m).y); }
        return y;
      };
      const heads = figs.map((f) => highest(f, (v) => v.mark.x === HEAD)), held = figs.map((f) => highest(f, (v) => UP.includes(v.mark.y)));
      const standing = figs.filter((f) => f.fig.x !== 1), riders = standing.filter((f) => carries(f, PART.RIDER as number)).length;
      const over = standing.filter((f) => held[f.i] - Math.max(...figs.filter((g) => Math.hypot(seats2[g.i].x - seats2[f.i].x, seats2[g.i].z - seats2[f.i].z) <= 2).map((g) => heads[g.i])) >= 0.9);
      expect(over.length).toBeGreaterThan((c === phone ? 0.15 : 0.165) * standing.length);
      expect(riders).toBeGreaterThanOrEqual(c === phone ? 4 : 8);
      shares.push(`${over.length}/${standing.length} ${riders}`);
    }
    // On the fixed day's hill 33 of 195 standing on a desktop, nine children on the shoulders among them; on the other hill 50 of 237,
    // one more than before a jester's points hung down, where they stood up over the cap; and on a phone 19 of 117, four.
    expect(shares).toEqual(["33/195 9", "50/237 10", "19/117 4"]);
  }, 60000);

  it("flies a flag from the top of its straight pole, which reaches down past the hand that holds it, on a desktop and a phone", () => {
    // A flag's cloth hangs from the top of its pole, and the pole goes on through the hand (at the hand's middle, SHOULDER_Y less
    // 0.565, as it hangs), so that no cloth reads as flying off a pole's end.
    for (const list of [rich, plain]) {
      const of = (bit: number, form: number) => list.filter((v) => v.mark.y === bit && formOfMark(v.mark.z) === form).map((v) => v.y);
      const pole = of(PART.POLE as number, FORMS.POLE.indexOf("straight")), cloth = of(PART.FLAG as number, FORMS.FLAG.indexOf("oblong"));
      expect(pole.length).toBeGreaterThan(0);
      expect(cloth.length).toBeGreaterThan(0);
      expect(Math.max(...pole)).toBeGreaterThanOrEqual(Math.max(...cloth) - 1e-6);
      expect(Math.min(...pole)).toBeLessThan(SHOULDER_Y - 0.565);
    }
  });

  it("spreads what is held up across the hill: nine in ten of those who stand out of the test poses' view of the band have something held up within 4.5 m, or 5.5 m on a phone", () => {
    // Where things stand over the heads, rather than in a clump of them: the fixed day's and two other hills' crowds, and the fixed
    // day's on a phone, from each standing figure's seat to the nearest seat whose figure holds something up over its head.
    for (const [c, far] of [[crowd, 4.5], [hills[1], 4.5], [hills[2], 4.5], [phone, 5.5]] as const) {
      const who = peopleOf(c), placed = placedOf.get(c)!;
      const up = placed.map((_, i) => i).filter((i) => !placed[i].sit && (OVERHEAD as string[]).includes(who[i].prop));
      const gaps = placed.map((_, i) => i).filter((i) => !placed[i].sit && !inView(placed[i].x, placed[i].z))
        .map((i) => Math.min(...up.filter((j) => j !== i).map((j) => Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z)))).sort((a, b) => a - b);
      expect(gaps.length).toBeGreaterThan(c === phone ? 80 : 120);
      expect(gaps[Math.floor(0.9 * (gaps.length - 1))]).toBeLessThan(far);
    }
  });

  it("dyes what is held up so that no two within DYED m of each other hold up the same colour, and every colour is held up; and a jester's cap and a bunch's ties apart from what they lie against", () => {
    expect(DYED).toBe(6);
    const dyes = new Set<number>();
    const ties = { n: 0, none: 0, least: 1 }, jesters = { n: 0, none: 0, least: 1 };
    // A figure carries its dye over its things' tone in aTone.w, a float: it holds every whole number to 2^24 exactly, and the most a
    // figure carries is the last dye over the brightest tone, 2^24 - 1. A ninth dye, or a wider tone, would not fit.
    expect(tone(0xffffff, 1e-6)).toBe(DYE - 1);
    expect(DYE - 1 + DYE * (CLOTHS.length - 1)).toBe(2 ** 24 - 1);
    expect([Math.fround(2 ** 24 - 1), Math.fround(2 ** 24 + 1)]).toEqual([2 ** 24 - 1, 2 ** 24]);
    for (const c of [crowd, hills[1], hills[2], phone]) {
      const who = peopleOf(c), placed = placedOf.get(c)!;
      const up = placed.map((_, i) => i).filter((i) => (DYED_PROPS as string[]).includes(who[i].prop));
      for (const i of up) {
        expect(who[i].colour.cloth).toBe(Math.floor(c.each.aTone[4 * i + 3] / DYE));
        const same = up.filter((j) => j !== i && who[j].colour.cloth === who[i].colour.cloth && Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z) < DYED);
        expect([i, same]).toEqual([i, []]);
      }
      expect(new Set(up.map((i) => who[i].colour.cloth)).size).toBe(CLOTHS.length);
      // And no one else carries a dye but one in a jester's cap or bunches, whose cap or ties are dyed (dyeFor). A bunch's tie is in
      // one that stands DYE_APART from its hair and its top as it wears them, or where none does, in the one that stands furthest. A
      // jester's cap is in two, the dye and the one three on from it (CLOTH2), that stand DYE_APART from each other and from its hair
      // and its top; or where no two do, from each other and its hair; or where none do, in the two that stand furthest from those.
      // None of them holds anything up (people), which would take the one dye it carries.
      const d = dressOn(dateOf.get(c) ?? null) as Palette, folk = who as unknown as { head: string; hair: string; colour: Record<string, number> }[];
      const tied = placed.map((_, i) => i).filter((i) => folk[i].head === "jester" || folk[i].hair === "pigtails");
      expect(tied.filter((i) => up.includes(i))).toEqual([]);
      expect(placed.map((_, i) => i).filter((i) => !up.includes(i) && !tied.includes(i) && c.each.aTone[4 * i + 3] >= DYE)).toEqual([]);
      for (const i of tied) {
        const dye = Math.floor(c.each.aTone[4 * i + 3] / DYE), worn = c.each.colours[i] as Chosen, [shirt, , second] = d.top[worn.top];
        const hair = HAIRS[folk[i].colour.hair], shirts = second === undefined ? [shirt] : [shirt, second], jester = folk[i].head === "jester";
        const on = jester ? [0, 3] : [0], ways = jester ? [[hair, ...shirts], [hair]] : [[hair, ...shirts]], last = ways[ways.length - 1];
        const apartOf = (k: number, hexes: number[]) => {
          const pair = on.map((n) => CLOTHS[(k + n) % CLOTHS.length]);
          return Math.min(...pair.flatMap((cloth, j) => [...hexes, ...pair.slice(j + 1)].map((hex) => hexApart(cloth, hex))));
        };
        const met = ways.find((hexes) => CLOTHS.some((_, k) => apartOf(k, hexes) >= DYE_APART));
        const furthest = Math.max(...CLOTHS.map((_, k) => apartOf(k, last)));
        expect([i, met ? apartOf(dye, met) >= DYE_APART : apartOf(dye, last) === furthest]).toEqual([i, true]);
        const kind = jester ? jesters : ties;
        kind.n += 1;
        if (!met) { kind.none += 1; kind.least = Math.min(kind.least, furthest); }
        dyes.add(dye);
      }
    }
    // Caps and ties come in most of the dyes, not one. Few ties have none that stands apart. Of the jesters' caps, many have no two
    // apart from the top as well, and some, on auburn or mid-brown hair, no two apart from the hair: there the furthest stand at least
    // 0.18 apart.
    expect([ties.n > 40, jesters.n > 10, dyes.size >= 6, ties.none <= ties.n / 20, jesters.least >= 0.18]).toEqual([true, true, true, true, true]);
    // dyeFor takes the first dye on from where it starts that stands apart from each colour, and the furthest when none does; for a
    // pair, the first whose two stand apart from those and from each other (the blue's pair, three on, is the teal, too near it); and
    // the first apart from the colours it would rather keep from as well, where one is (from a green top, the ochre and the purple).
    expect([dyeFor([CLOTHS[0]], 0), dyeFor([0x161210], 3), dyeFor(CLOTHS, 5), dyeFor([0x161210], 2, [0, 3]), dyeFor([0x161210], 0, [0, 3]),
      dyeFor([0x161210], 0, [0, 3], [CLOTHS[3]]), dyeFor([0x161210], 0, [0, 3], [CLOTHS[0]])]).toEqual([2, 3, 5, 3, 0, 1, 0]);
  });

  it("keeps what is held up and what shows over the shoulders apart on sixty days' gatherings: no two within 6 m hold up one dye, no two within 4 m carry one thing, and no two standing within 8 m share a crest, on a desktop or as a phone draws them; and none in a jester's cap or bunches holds up a dye", () => {
    // The hills above are four; these rules are kept as people() deals, a figure at a time, so a hill where a figure is left no way
    // to keep one looks like any other. Where all eight dyes were held up within 6 m, a flag once took a dye one of them held: on 58
    // of a thousand days' gatherings, five of these sixty. The deal now passes such a figure over for what is dyed. A rule broken on
    // one gathering in fourteen goes unseen on sixty about one time in eighty.
    expect([DYED, CREST]).toEqual([6, 8]);
    const broken: string[] = [], pairs = { dye: 0, prop: 0, crest: 0 };
    for (let seed = 0; seed < 60; seed++) {
      const { placed, who: dealt } = plainDay(seed), who = dealt as unknown as { prop: string; colour: { cloth?: number } }[];
      const up = who.map((p) => (DYED_PROPS as string[]).includes(p.prop)), crest = who.map((p) => [crestOf(p), crestOf(plainly(p))]);
      // A figure carries one dye (aTone.w), for what it holds up or for a jester's cap and a bunch's ties: none is dealt both.
      for (const [i, p] of (dealt as unknown as { head: string; hair: string; prop: string }[]).entries()) {
        if (up[i] && (p.head === "jester" || p.hair === "pigtails")) broken.push(`day ${seed}: ${i}, ${p.head} and ${p.hair}, holds up ${p.prop}`);
      }
      for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) {
        const d = Math.hypot(placed[j].x - placed[i].x, placed[j].z - placed[i].z);
        if (d < 6 && up[i] && up[j]) { pairs.dye += 1; if (who[i].colour.cloth === who[j].colour.cloth) broken.push(`day ${seed}: ${i} and ${j}, ${d.toFixed(2)} m, one dye`); }
        if (d < 4 && who[i].prop !== "none" && who[j].prop !== "none") { pairs.prop += 1; if (who[i].prop === who[j].prop) broken.push(`day ${seed}: ${i} and ${j}, ${d.toFixed(2)} m, both ${who[i].prop}`); }
        if (d < 8 && !placed[i].sit && !placed[j].sit) {
          pairs.crest += 1;
          if (crest[i][0] === crest[j][0] || crest[i][1] === crest[j][1]) broken.push(`day ${seed}: ${i} and ${j}, ${d.toFixed(2)} m, crest ${crest[i][1]}`);
        }
      }
    }
    expect(broken).toEqual([]);
    // And there were many such pairs to keep apart.
    expect(pairs.dye).toBeGreaterThan(5000);
    expect(pairs.prop).toBeGreaterThan(7000);
    expect(pairs.crest).toBeGreaterThan(150000);
  }, 60000);
});

describe("the crowd's shapes", () => {
  // The hair and the hats this deals besides those it dealt before: loose hair and bunches, a beanie, a cowboy hat, a beret, and a bag.
  const NEW_HAIR = ["loose", "pigtails"], NEW_HEADS = ["beanie", "cowboy", "beret"];
  const NEW_FORMS: [string, string][] = [["HAIR", "loose"], ["HAIR", "pigtails"], ["CROWN", "beanie"], ["CROWN", "cowboy"], ["BRIM", "cowboy"], ["CROWN", "beret"], ["PACK", "bag"]];
  const P = PART as Record<string, number>, F = FORMS as Record<string, string[]>;
  const NECK_Y = 1.56, HEAD_Y = 1.655;
  // A figure's pieces of `kit`, its body or the parts given ([bit, form] each), as the shader stands them at rest (standerOf) at the
  // standard figure's numbers but its head's size (`big`) and its hair's length: drawn level and from far off (orthographic), turned
  // `turn` from before it (Math.PI: from behind), LOOK_PX pixels a metre over LOOK_BOX; each pixel the tint of the nearest face over
  // it, or -1 where none is.
  const LOOK_PX = 400, LOOK_BOX = { x: [-0.45, 0.45], y: [1.05, 1.95] };
  type Piece = { position: Float32Array; mark: Float32Array; index: number[]; tints: Int8Array };
  const look = (kit: ReturnType<typeof kitOf>, parts: [number, number][], turn: number, big = 1, hair = 1) => {
    const across = Math.round((LOOK_BOX.x[1] - LOOK_BOX.x[0]) * LOOK_PX), up = Math.round((LOOK_BOX.y[1] - LOOK_BOX.y[0]) * LOOK_PX);
    const tint = new Int8Array(across * up).fill(-1), depth = new Float64Array(across * up).fill(-Infinity), cc = Math.cos(turn), ss = Math.sin(turn);
    const stand = standerOf({ parts: parts.reduce((sum, [bit]) => sum | bit, 0), cut: 0, shape: [hair, 0.093, 1, 1], body: [1, 1, 1, big] }), out = [0, 0, 0];
    for (const [bit, form] of parts) {
      const piece = kit.get(`${bit} ${form}`) as Piece, at: number[][] = [];
      for (let k = 0; k < piece.position.length / 3; k++) {
        stand(piece, k, bit, form, out);
        at.push([(cc * out[0] - ss * out[2] - LOOK_BOX.x[0]) * LOOK_PX, (out[1] - LOOK_BOX.y[0]) * LOOK_PX, ss * out[0] + cc * out[2]]);
      }
      for (let t = 0; t < piece.index.length / 3; t++) {
        const [a, b, d] = [0, 1, 2].map((m) => at[piece.index[3 * t + m]]), whole = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        if (Math.abs(whole) < 1e-12) continue;
        for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))); y <= Math.min(up - 1, Math.ceil(Math.max(a[1], b[1], d[1]))); y++)
          for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))); x <= Math.min(across - 1, Math.ceil(Math.max(a[0], b[0], d[0]))); x++) {
            const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (d[1] - Y) - (b[1] - Y) * (d[0] - X)) / whole, v = ((d[0] - X) * (a[1] - Y) - (d[1] - Y) * (a[0] - X)) / whole;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const z = u * a[2] + v * b[2] + (1 - u - v) * d[2];
            if (z > depth[y * across + x]) { depth[y * across + x] = z; tint[y * across + x] = piece.tints[t]; }
          }
      }
    }
    return { tint, across, up };
  };


  it("gives no figure a face, its new hair and hats among what it wears: from any camera nothing stands before the egg's face, and nothing but hair beside it, at the longest, broadest and biggest any is dealt", () => {
    // Every form of every part a head wears, posed as the shader stands it (standerOf) at the ends of what a figure is dealt: its
    // hair's length from a bob's to a mane's, its crown from a knit cap's least to a top hat's most, its brim from a top hat's to a
    // floppy hat's, and its head from the standard figure's to a child's, each taken back into the head's own place (about the neck,
    // as aBody.w scales it). The face is the egg's front from the mouth to under the eyes, as broad as the cheeks (a floppy hat's
    // brim, drooped at its broadest, comes down over the eyes, as such a brim does, and shapes nothing of a face):
    // no corner of any part, and no middle of any of its faces, stands before it, so from no side does anything show on it but the
    // egg. Hair may come round its sides (loose hair, which falls past the temples), behind its front; a hat sits over the brow.
    const heads = ["BRIM", "CROWN", "BILL", "BAND", "KNOT", "WREATH", "HAIR", "TAIL", "TAIL2"];
    const FACE = { x: 0.085, front: 0.05, mouth: HEAD_Y - 0.075, brow: HEAD_Y - 0.02 };
    for (const geo of [crowd.figure, phone.figure]) {
      const kit = kitOf(geo === crowd.figure ? crowd : phone);
      for (const name of heads) for (let form = 0; form < (F[name] ?? ["one"]).length; form++) {
        const piece = kit.get(`${P[name]} ${form}`);
        if (!piece) continue;
        for (const [hair, crown, brim, big] of [[0.72, 0.85, 0.72, 0.95], [2.05, 2.7, 1.45, 1.32], [1, 1, 1, 1]]) {
          const stand = standerOf({ parts: P[name], cut: 0, shape: [hair, 0.093, crown, brim], body: [1, 1, 1, big] }), out = [0, 0, 0];
          const corners: number[][] = [];
          for (let k = 0; k < piece.position.length / 3; k++) {
            stand(piece, k, P[name], form, out);
            corners.push([out[0] / big, NECK_Y + (out[1] - NECK_Y) / big, out[2] / big]);
          }
          const inFace = ([x, y, z]: number[]) => Math.abs(x) < FACE.x && y > FACE.mouth && y < FACE.brow && z > FACE.front;
          const points = [...corners, ...Array.from({ length: piece.index.length / 3 }, (_, t) => [0, 1, 2].map((m) => (corners[piece.index[3 * t]][m] + corners[piece.index[3 * t + 1]][m] + corners[piece.index[3 * t + 2]][m]) / 3))];
          expect([name, F[name]?.[form] ?? form, big, points.filter(inFace).length]).toEqual([name, F[name]?.[form] ?? form, big, 0]);
          // And hair beside the face stays behind its front: none comes round in front of the cheeks.
          if (name === "HAIR") for (const [x, y, z] of corners) if (y > FACE.mouth && y < FACE.brow && Math.abs(x) < 0.12) expect([F.HAIR[form], z < 0.04]).toEqual([F.HAIR[form], true]);
        }
      }
    }
    // No figure of any crowd wears a beard, whatever it is dealt: the bit a beard had is no part's, and the figure has none.
    expect(Object.values(PART)).not.toContain(512);
    for (const c of [crowd, phone, ...SHOWS.flatMap((s) => [s.desktop, s.phone])]) for (let i = 0; i < c.count; i++) expect(Math.floor(c.each.aWear[4 * i] / 512) % 2).toBe(0);
  });

  it("hangs each bunch from its tie, low behind the ear, down toward the shoulder in the hair's colour, tapering to its end: no part of it stands over its tie or the head's crown, at the smallest head and the largest, and its tie shows from behind and before it", () => {
    // BUNCH is the right one, from its tie down: the tie behind the head's middle and under its height (HEAD_Y), each point lower
    // than the one before, the end at least 10 cm under the tie, and from its fullest the bunch narrows to its end.
    const { at, r } = BUNCH as { at: number[][]; r: number[] }, CROWN_FOOT = 1.7076, tie = at[0][1] + r[0];
    expect([at[0][2] < 0, at[0][1] < HEAD_Y]).toEqual([true, true]);
    for (let k = 1; k < at.length; k++) expect([k, at[k][1] < at[k - 1][1]]).toEqual([k, true]);
    expect(at[0][1] - at[at.length - 1][1]).toBeGreaterThan(0.1);
    const full = r.indexOf(Math.max(...r));
    for (let k = full + 1; k < r.length; k++) expect([k, r[k] < r[k - 1]]).toEqual([k, true]);
    // And as built and stood at rest (standerOf), on a desktop and a phone, at the smallest head a figure is dealt and the largest,
    // each taken back into the head's own place (about the neck, as aBody.w scales it): no corner over the tie's top, nor so high as
    // the foot of a hat's crown, under the head's crown; the lowest at least 10 cm under it, and as stood over the shoulders' ring
    // (TORSO, at 1.445). Every face of it is the hair's but its tie's, from its root to its second point, which is dyed (CLOTH). Every
    // corner is behind the head's middle (z under 0), and so behind the face, and within the 0.268 of the head's size that reaches()
    // counts for bunches, out from the head's axis. The bunch is thick enough to show: its thickest ring at least 4 cm across as
    // stood (it is 10 cm across at the standard head, 9.5 at the smallest), a ring's corners as far from the bunch's line as its
    // radius. And a phone's and a TV's bunch, which leave out the fourth point (plainly), end as low as a desktop's, within the end's
    // own thickness: the point they leave out is not the end.
    const form = F.HAIR.indexOf("pigtails"), lows = new Map<string, number>();
    // How far a corner is from the bunch's line: the right one's points as its tier builds them, the corner taken on that side.
    const fromLine = (q: number[], line: number[][]) => Math.min(...line.slice(1).map((b, k) => {
      const a = line[k], ab = b.map((v, j) => v - a[j]);
      const t = Math.min(Math.max(ab.reduce((s, v, j) => s + v * (q[j] - a[j]), 0) / ab.reduce((s, v) => s + v * v, 0), 0), 1);
      return Math.hypot(...q.map((v, j) => v - (a[j] + t * ab[j])));
    }));
    for (const c of [crowd, phone]) {
      const piece = kitOf(c).get(`${P.HAIR} ${form}`) as { position: Float32Array; index: number[]; tints: Int8Array };
      const tier = c === crowd ? "desktop" : "phone", line = at.filter((_, k) => c === crowd || k !== 3);
      expect([...new Set(piece.tints)].sort((a, b) => a - b)).toEqual([TINT.HAIR, TINT.CLOTH]);
      for (const big of [0.95, 1.32]) {
        const stand = standerOf({ parts: P.HAIR, cut: 0, shape: [1, 0.093, 1, 1], body: [1, 1, 1, big] }), out = [0, 0, 0];
        let high = -Infinity, low = Infinity, least = Infinity, ahead = -Infinity, far = 0, thick = 0;
        for (let k = 0; k < piece.position.length / 3; k++) {
          stand(piece, k, P.HAIR, form, out);
          const q = [Math.abs(out[0]) / big, NECK_Y + (out[1] - NECK_Y) / big, out[2] / big];
          [high, low, least] = [Math.max(high, q[1]), Math.min(low, q[1]), Math.min(least, out[1])];
          [ahead, far, thick] = [Math.max(ahead, q[2]), Math.max(far, Math.hypot(q[0], q[2])), Math.max(thick, fromLine(q, line))];
        }
        expect([tier, big, high <= tie + 1e-6, high < CROWN_FOOT, high < TALL, tie - low > 0.1, least > 1.445, ahead < 0, far <= 0.268, 2 * thick * big >= 0.04])
          .toEqual([tier, big, true, true, true, true, true, true, true, true]);
        lows.set(`${tier} ${big}`, low);
      }
    }
    for (const big of [0.95, 1.32]) expect([big, Math.abs(lows.get(`phone ${big}`)! - lows.get(`desktop ${big}`)!) < r[r.length - 1]]).toEqual([big, true]);
    // And each tie shows, past the head and the hair, so the bunches show where the hair is as dark as what is worn under it: drawn
    // with the body (look), from behind and from before it, at the smallest head and the largest, on a desktop and a phone, at least
    // TIE_SHOWN of either tie is in view (from before it, 12 to 27 cm2 of each; from behind, 22 to 47).
    const TIE_SHOWN = 0.0004;
    for (const c of [crowd, phone]) for (const turn of [0, Math.PI]) for (const big of [0.95, 1.32]) {
      const { tint, across } = look(kitOf(c), [[0, 0], [P.HAIR, form]], turn, big), sides = [0, 0];
      tint.forEach((t, k) => { if (t === TINT.CLOTH) sides[k % across < across / 2 ? 0 : 1] += 1; });
      expect([c === crowd ? "desktop" : "phone", turn, big, ...sides.map((n) => n / LOOK_PX ** 2 >= TIE_SHOWN)]).toEqual([c === crowd ? "desktop" : "phone", turn, big, true, true]);
    }
  });

  it("droops a jester's cap's three points, none rising over the cap, reaching out past a hat's brim or coming forward of the head's middle, the cap, its points and its bells in two dyes, each point the other from the cap under it and each bell the other from its point: at the ends of the crowns and the heads a figure is dealt, on a desktop and a phone", () => {
    // JESTER's points as built: each lower than the one before, from where it leaves the cap to its end, so it droops from the cap
    // and does not curl up and out as a horn does.
    const { cap, points, bell, hang } = JESTER as { cap: number[][]; points: number[][][]; bell: number; hang: number }, CROWN_FOOT = 1.7076;
    points.forEach((point, k) => { for (let j = 1; j < point.length; j++) expect([k, j, point[j][1] < point[j - 1][1]]).toEqual([k, j, true]); });
    // And as built and stood at rest (standerOf), at a jester's least crown and its most (0.95 and 1.1) and the smallest head and
    // the largest, each corner taken back into the head's own place (about the neck): none stands over the cap's top, raised as the
    // crown is, and none further out from the head's middle than a hat's brim (BRIM_OUT); and no corner of a point or a bell comes
    // forward of the head's middle by more than a third of the way to the front of its face (the head's skin, stood alike), so that
    // none hangs by the face; a bell may hang out past the brim, but not past the narrowest shoulders dealt (reaches, with nothing
    // worn, at 0.8 as wide), so that it makes no figure broader. Its faces are its two dyes' (CLOTH and CLOTH2, which dyeFor finds apart from each other, its hair and
    // its top), none a shoe's black: the cap halved between them, each face of a point out of it the other from the half of the cap
    // it leaves (the one behind halved as the cap is), and each face of a bell the other from the point's faces nearest it.
    const form = F.CROWN.indexOf("jester"), DYES = [TINT.CLOTH, TINT.CLOTH2];
    for (const c of [crowd, phone]) {
      const kit = kitOf(c), piece = kit.get(`${P.CROWN} ${form}`) as { position: Float32Array; index: number[]; tints: Int8Array }, tier = c === crowd ? "desktop" : "phone";
      const body = kit.get("0 0") as Piece;
      expect([tier, [...new Set(piece.tints)].sort((a, b) => a - b)]).toEqual([tier, DYES]);
      const corner = (k: number) => [0, 1, 2].map((j) => piece.position[3 * k + j]), onCap = (k: number) => cap.some(([y]) => Math.abs(corner(k)[1] - y) < 1e-6);
      const bells = points.map((point) => [point[point.length - 1][0], point[point.length - 1][1] - hang, point[point.length - 1][2]]);
      const inBell = (k: number) => bells.some((b) => Math.abs(Math.hypot(...corner(k).map((v, j) => v - b[j])) - bell) < 1e-5);
      const middle = (t: number) => [0, 1, 2].map((j) => (corner(piece.index[3 * t])[j] + corner(piece.index[3 * t + 1])[j] + corner(piece.index[3 * t + 2])[j]) / 3);
      const faces = Array.from({ length: piece.index.length / 3 }, (_, t) => t), corners = (t: number) => [0, 1, 2].map((m) => piece.index[3 * t + m]);
      const rung = faces.filter((t) => corners(t).every(inBell)), capped = faces.filter((t) => corners(t).every(onCap));
      const pointed = faces.filter((t) => !rung.includes(t) && !capped.includes(t));
      const closest = (t: number, among: number[]) => among.reduce((a, b) => (Math.hypot(...sub(middle(b), middle(t))) < Math.hypot(...sub(middle(a), middle(t))) ? b : a));
      // The cap's halves, left and right; each point's faces against the half of the cap on their side; each bell's against its point's.
      const side = (t: number) => (middle(t)[0] < 0 ? "left" : "right"), halves = [...new Set(capped.map((t) => `${side(t)} ${piece.tints[t]}`))].sort();
      const half = (t: number) => (side(t) === "left" ? TINT.CLOTH2 : TINT.CLOTH);
      const clash = [...pointed.filter((t) => piece.tints[t] === half(t)), ...rung.filter((t) => piece.tints[t] === piece.tints[closest(t, pointed)])];
      expect([tier, rung.length, halves, clash]).toEqual([tier, 3 * (c === crowd ? 8 : 4), [`left ${TINT.CLOTH2}`, `right ${TINT.CLOTH}`], []]);
      for (const crown of [0.95, 1.1]) for (const big of [0.95, 1.32]) {
        const stand = standerOf({ parts: P.CROWN, cut: 0, shape: [1, 0.093, crown, 1], body: [1, 1, 1, big] }), at = [0, 0, 0];
        const shoulders = reaches({ girth: 1, wide: 0.8, big, crown, brim: 1, stoop: 0, hair: "crop", hairLength: 1, hem: 0.093, leg: 1, prop: "none" } as never, { parts: 0, style: 0 } as never, {}).out;
        let high = -Infinity, far = 0, rang = 0, ahead = -Infinity, face = -Infinity;
        for (let k = 0; k < piece.position.length / 3; k++) {
          stand(piece, k, P.CROWN, form, at);
          high = Math.max(high, NECK_Y + (at[1] - NECK_Y) / big);
          if (inBell(k)) rang = Math.max(rang, Math.hypot(at[0], at[2]));
          else far = Math.max(far, Math.hypot(at[0], at[2]) / big);
          if (!onCap(k)) ahead = Math.max(ahead, at[2]);
        }
        for (let k = 0; k < body.position.length / 3; k++) if (body.mark[4 * k] === RIG.HEAD) { stand(body, k, 0, 0, at); face = Math.max(face, at[2]); }
        const top = CROWN_FOOT + (cap[0][0] - CROWN_FOOT) * crown;
        expect([tier, crown, big, high <= top + 1e-6, far <= (BRIM_OUT as number) + 1e-6, rang <= shoulders, ahead <= face / 3]).toEqual([tier, crown, big, true, true, true, true]);
      }
    }
  });

  it("hangs a jester's points and bells clear of all it is worn with: of every hair, hood, poncho, shawl, strap and pack the deal gives one who wears it, and of the head and the body, at the ends of the builds, the heads, the crowns and the hair's lengths it is dealt, standing and nodding, on a desktop and a phone", () => {
    // What the deal gives those in a jester's cap, on SEEDED's gatherings on each era's show (dayOf): each part worn on the head or
    // the body, in its form, and a shawl's cut, and the ends of their heads, their crowns, and each hair's lengths as anyone is
    // dealt it. It gives no jester's cap with dreadlocks (NO_JESTER), which stand out from under the cap all
    // round the head, 7 cm into the point behind, nor with a bun or an afro; and it does with bunches, whose ties the side bells
    // hung 4.7 cm into before the points were raised over the rim.
    const JF = F.CROWN.indexOf("jester"), HEAD_OR_BODY = [RIG.HEAD, RIG.BODY] as number[], CLEAR = 0.005;
    const worn = new Map<string, { bit: number; form: number; shawl: boolean; hairs: Set<string> }>(), lengths = new Map<string, number[]>(), hairs = new Set<string>();
    let bigs = [Infinity, -Infinity], crowns = [Infinity, -Infinity], jesters = 0;
    for (const seed of SEEDED) for (const date of ERA_SHOWS) for (const p of dayOf(seed, date).who as unknown as Record<string, never>[]) {
      const length = lengths.get(p.hair) ?? [Infinity, -Infinity];
      lengths.set(p.hair, [Math.min(length[0], p.hairLength), Math.max(length[1], p.hairLength)]);
      if (p.head !== "jester") continue;
      jesters += 1;
      hairs.add(p.hair);
      bigs = [Math.min(bigs[0], p.big), Math.max(bigs[1], p.big)];
      crowns = [Math.min(crowns[0], p.crown), Math.max(crowns[1], p.crown)];
      const { parts } = wearing(p as never), forms = formsOf(p as never) as Record<number, number>;
      for (const bit of Object.values(PART as Record<string, number>)) {
        if (!(parts & bit) || bit === P.CROWN) continue;
        const form = forms[bit] ?? 0, shawl = bit === P.PONCHO && p.top === "shawl", key = `${bit} ${form}${shawl ? " shawl" : ""}`;
        if (!worn.has(key)) worn.set(key, { bit, form, shawl, hairs: new Set() });
        worn.get(key)!.hairs.add(p.hair);
      }
    }
    expect([jesters > 300, hairs.has("pigtails"), [...hairs].filter((hair) => ["dreads", "bun", "afro"].includes(hair))]).toEqual([true, true, []]);
    // Each, beside the head's skin and the torso, which every figure wears: stood, and nodding, as the shader moves a figure that
    // nods (put), the cap and whatever it is worn with on it, built at the ends of the builds (BUILDS). What is worn on the head
    // moves as the cap does as it nods ("moves each new form"), so it is stood once at its numbers; what is worn on the body is
    // nodded through, at every build.
    const nodder = figures.find((f) => moveOf(f) === "nod" && f.fig.x === 0)!, still: Pose = { beat: 0, dance: 0, still: 1 };
    const NODS: Pose[] = [still, ...[0.4, 1.3, 2.2, 3.1].map((beat) => ({ beat, dance: 1.6 }))], least: Record<string, number> = {}, seen = new Set<string>();
    for (const c of [crowd, phone]) {
      const kit = kitOf(c), tier = c === crowd ? "desktop" : "phone", cap = kit.get(`${P.CROWN} ${JF}`) as Piece, body = kit.get("0 0") as Piece;
      const onCap = (k: number) => (JESTER.cap as number[][]).some(([y]) => Math.abs(cap.position[3 * k + 1] - y) < 1e-6);
      const capFaces = (t: number) => [0, 1, 2].every((m) => onCap(cap.index[t + m]));
      // Each solid, and each way it is worn: with what parts, as what hair, and at the lengths that hair is dealt.
      const solids: { name: string; bit: number; form: number; piece: Piece; rig: number; shawl: boolean; ways: { parts: number; lengths: number[] }[] }[] = [
        { name: "skin", bit: 0, form: 0, piece: body, rig: RIG.HEAD, shawl: false, ways: [{ parts: P.CROWN, lengths: [1] }] },
        { name: "torso", bit: 0, form: 0, piece: body, rig: RIG.BODY, shawl: false, ways: [{ parts: P.CROWN, lengths: [1] }] }];
      for (const [name, { bit, form, shawl, hairs: under }] of worn) {
        const piece = kit.get(`${bit} ${form}`) as Piece | undefined;
        if (!piece) continue;
        const rigs = new Set(Array.from({ length: piece.position.length / 3 }, (_, k) => piece.mark[4 * k]));
        if (![...rigs].some((rig) => HEAD_OR_BODY.includes(rig))) continue;
        const ways = bit === P.HAIR || bit === P.TAIL || bit === P.TAIL2
          ? [...under].map((hair) => ({ parts: P.CROWN | bit | (hair === "braids" ? P.TAIL | P.TAIL2 : 0), lengths: lengths.get(hair)! }))
          : [{ parts: P.CROWN | bit, lengths: [1] }];
        solids.push({ name, bit, form, piece, rig: rigs.has(RIG.HEAD) ? RIG.HEAD : RIG.BODY, shawl, ways });
      }
      for (const { name, bit, form, piece, rig, shawl, ways } of solids) for (const { parts, lengths: ends } of ways) {
        const builds = rig === RIG.HEAD ? [null] : BUILD_ENDS, poses = rig === RIG.HEAD ? [still] : NODS, cut = Math.floor(nodder.wear.y / 64) % 256;
        for (const hair of ends) for (const crown of crowns) for (const big of bigs) for (const build of builds) for (const pose of poses) {
          const one = { ...nodder, wear: { ...nodder.wear, x: parts, y: nodder.wear.y + 64 * ((shawl ? CUT.SHAWL : 0) - cut) }, forms: { [P.CROWN]: JF, ...(bit ? { [bit]: form } : {}) },
            cut: { x: hair, y: 0.093, z: crown, w: 1 }, body: { x: build ? build[0] : 1, y: build ? build[1] : 1, z: 1, w: big }, place: { ...(nodder.place ?? flat), w: 0 } };
          const jp = posed(one, cap, pose) as number[][], capTris = trisOf(jp, cap.index, capFaces);
          const at = posed(one, piece, pose, bit ? () => true : (k) => piece.mark[4 * k] === rig) as number[][];
          const tris = trisOf(at, piece.index, bit ? () => true : (t) => piece.mark[4 * piece.index[t]] === rig), label = `${tier} ${name}`;
          seen.add(label);
          for (let k = 0; k < jp.length; k++) {
            if (onCap(k)) continue;
            const inCap = depth(jp[k], capTris, 0.3), by = inCap !== null && inCap > 0 ? null : depth(jp[k], tris);
            if (by !== null) least[label] = Math.max(least[label] ?? -Infinity, by);
          }
        }
      }
    }
    // Every point and bell stands CLEAR or more outside each: the nearest, 0.65 cm, is loose hair at the temples; a bunch, 7 cm.
    expect(Object.entries(least).filter(([, by]) => by > -CLEAR)).toEqual([]);
    // And each came within 8 cm to be measured: the head, long and loose hair, bunches and a tail, on both tiers. The rest stand
    // further off: the torso, a hood worn down, a poncho or a shawl, a pack, a roll, a bag's strap and braids.
    expect(Object.keys(least).sort()).toEqual(["desktop 128 0", "desktop 64 0", "desktop 64 3", "desktop 64 4", "desktop skin", "phone 128 0", "phone 64 0", "phone 64 3", "phone 64 4", "phone skin"]);
    expect([...seen].filter((label) => label.startsWith("desktop")).length).toBeGreaterThan(10);
  }, 240000);

  it("lays each lock of loose hair off the back, never in it: at the ends of the builds and the heads it is dealt with, standing and nodding, on a desktop and a phone", () => {
    // Loose hair's locks, its corners under the nape (LOOSE's last ring), and the torso, as the shader moves a figure that nods (put):
    // standing, and through its nod, at the ends of the builds (BUILD_ENDS) and of the heads that wear it (no child lets its hair
    // down, people). Each lock is built LOOSE_LOCKS.off behind the standard figure's back and bent in no further; a stout belly and a
    // small head bring the back nearer it.
    const form = F.HAIR.indexOf("loose"), NAPE = 1.55, nodder = figures.find((f) => moveOf(f) === "nod" && f.fig.x === 0)!, least: Record<string, number> = {};
    const poses: Pose[] = [{ beat: 0, dance: 0, still: 1 }, ...[0.4, 1.3, 2.2, 3.1].map((beat) => ({ beat, dance: 1.6 }))], cut = Math.floor(nodder.wear.y / 64) % 256;
    for (const c of [crowd, phone]) {
      const kit = kitOf(c), tier = c === crowd ? "desktop" : "phone", hair = kit.get(`${P.HAIR} ${form}`) as Piece, body = kit.get("0 0") as Piece;
      const locks = (k: number) => hair.position[3 * k + 1] < NAPE - 1e-6, torso = (k: number) => body.mark[4 * k] === RIG.BODY;
      for (const build of BUILD_ENDS) for (const big of [0.95, 1.12]) for (const [p, pose] of poses.entries()) {
        const one = { ...nodder, wear: { ...nodder.wear, x: P.HAIR, y: nodder.wear.y - 64 * cut }, forms: { [P.HAIR]: form }, cut: { x: 1, y: 0.093, z: 1, w: 1 },
          body: { x: build ? build[0] : 1, y: build ? build[1] : 1, z: 1, w: big }, place: { ...(nodder.place ?? flat), w: 0 } };
        const at = posed(one, hair, pose, locks) as number[][], back = posed(one, body, pose, torso) as number[][], tris = trisOf(back, body.index, (t) => torso(body.index[t]));
        for (const q of at) {
          if (!q.every(Number.isFinite)) continue;
          const by = depth(q, tris, 0.15), key = `${tier} ${p ? "nodding" : "standing"}`;
          if (by !== null) least[key] = Math.max(least[key] ?? -Infinity, by);
        }
      }
    }
    // Every lock corner stands 0.5 cm or more off the back, at the least 0.75 cm on a desktop (the stoutest's belly under the smallest
    // head) and 1.6 on a phone, and as far nodding as standing: a nod swings the locks out. Built 3 cm off, they went 0.15 cm into
    // that belly; built in it, as far as they are built off, they went into every back.
    expect(Object.keys(least).sort()).toEqual(["desktop nodding", "desktop standing", "phone nodding", "phone standing"]);
    expect(Object.entries(least).filter(([, by]) => by > -0.005)).toEqual([]);
  }, 60000);

  it("lets loose hair down in locks over the slope of the shoulders behind them: from behind, its edge breaks into its locks, each to an end of its own, and its outline is no long hair's", () => {
    // Loose hair alone, as the shader stands it at rest at the standard figure's numbers (look), from behind, on a desktop and a
    // phone. Under its narrowest at the nape, between the temples and the shoulders, it broadens out again over the shoulders' slope
    // (LOOSE_FALL), by 3 cm or more; under that its rows break into as many locks as it has (LOOSE_LOCKS), with what it is worn over
    // showing between them; and its edge comes down to each lock's end, a low point of it with the edge 2 cm higher on either side
    // before the next, the ends at least 10 cm apart in height. Hair that falls as a strip with straight sides to one end, as it did,
    // does none of that.
    const form = F.HAIR.indexOf("loose"), FALL = LOOSE_FALL as { y: number };
    for (const c of [crowd, phone]) {
      const tier = c === crowd ? "desktop" : "phone", locks = c === crowd ? 6 : 4;
      const { tint, across, up } = look(kitOf(c), [[P.HAIR, form]], Math.PI), heightOf = (row: number) => LOOK_BOX.y[0] + (row + 0.5) / LOOK_PX;
      const rows = Array.from({ length: up }, (_, y) => {
        let runs = 0, width = 0;
        for (let x = 0; x < across; x++) { const on = tint[y * across + x] >= 0; width += on ? 1 : 0; if (on && (x === 0 || tint[y * across + x - 1] < 0)) runs += 1; }
        return { y: heightOf(y), runs, width: width / LOOK_PX };
      });
      const widest = (lo: number, hi: number, most = true) => rows.filter((q) => q.y >= lo && q.y <= hi).reduce((a, b) => (most === b.width > a.width ? b : a));
      const nape = widest(FALL.y + 0.04, 1.62, false), shoulders = widest(FALL.y - 0.04, FALL.y + 0.04);
      expect([tier, shoulders.width - nape.width > 0.03, Math.max(...rows.map((q) => q.runs))]).toEqual([tier, true, locks]);
      // Its edge from behind: the lowest of it in each column, and the ends, each a low point of it with the edge 2 cm higher on
      // either side before a lower one.
      const edge: number[] = [];
      for (let x = 0; x < across; x++) { const row = rows.findIndex((_, y) => tint[y * across + x] >= 0); if (row >= 0) edge.push(heightOf(row)); }
      const ends = edge.filter((low, k) => {
        const rises = (way: number) => { for (let j = k + way; j >= 0 && j < edge.length; j += way) { if (edge[j] < low) return false; if (edge[j] >= low + 0.02) return true; } return true; };
        return (k === 0 || edge[k - 1] > low) && rises(-1) && rises(1);
      });
      expect([tier, ends.length, Math.max(...ends) - Math.min(...ends) >= 0.1]).toEqual([tier, locks, true]);
    }
    // And its outline is not long hair's: drawn alike, the two cover together (intersection over union) under LOOSE_LONG of what
    // either covers, at the least and the most length long hair and a mane are dealt (person, 0.95 to 1.25 and 1.55 to 2.05). Before
    // it fell in locks it covered 0.82 of what a mane's did.
    const LOOSE_LONG = 0.76;
    for (const c of [crowd, phone]) {
      const kit = kitOf(c), loose = look(kit, [[P.HAIR, form]], Math.PI).tint;
      for (const length of [0.95, 1.25, 1.55, 2.05]) {
        const long = look(kit, [[P.HAIR, 0]], Math.PI, 1, length).tint;
        let both = 0, either = 0;
        for (let k = 0; k < loose.length; k++) { both += loose[k] >= 0 && long[k] >= 0 ? 1 : 0; either += loose[k] >= 0 || long[k] >= 0 ? 1 : 0; }
        expect([c === crowd ? "desktop" : "phone", length, both / either < LOOSE_LONG]).toEqual([c === crowd ? "desktop" : "phone", length, true]);
      }
    }
  });

  it("holds every hat's top under the top reaches() counts for it: the highest corner of each crown, the jester's points and bells, the knit cap's bobble and the beret's puff, and of each brim under its crown's count, stood at rest on a desktop and a phone, at the ends of the crowns, the brims and the heads a figure is dealt", () => {
    // reaches() counts what stands on a head from its crown's own top (in the head's own place, at a crown of 1), raised from the
    // crown's foot by the figure's crown and scaled about the neck by its head, with 4 cm over it for the sway (onHead). Taken at
    // twice the standard head, where that count stands over the raised hands' (SHOULDER_Y and 0.64 over), reaches() gives each
    // crown's own top back; so a part built over its count fails here, however far the hands' count stands over it.
    const CROWN_FOOT = 1.7076, SWAY = 0.04, HANDS = SHOULDER_Y + 0.64;
    const someone = (crown: number, brim: number, big: number) => ({ girth: 1, wide: 1, big, crown, brim, stoop: 0, hair: "crop", hairLength: 1, hem: 0.093, leg: 1, prop: "none" });
    const tops = F.CROWN.map((name, k) => {
      const top = reaches(someone(1, 1, 2), { parts: P.CROWN, style: 0 }, { [P.CROWN]: k }).top;
      expect([name, top > HANDS + 0.05]).toEqual([name, true]);
      return NECK_Y + (top - SWAY - NECK_Y) / 2;
    });
    // The crowns a figure is dealt with each form (person), the least and the most: a hat's, a top hat's and a floppy hat's crown
    // from 1 to a top hat's 2.7. And each brim under the crown it is worn with, at the least of those: a flat brim, from a top hat's
    // 0.72 to a floppy hat's 1.45, under a hat's, a floppy hat's or a plumed hat's crown of 1; a cowboy brim under a cowboy hat's.
    const CROWNS: Record<string, number[]> = { crown: [1, 2.7], knit: [0.85, 1.3], jester: [0.95, 1.1], plume: [1, 1.2], beanie: [0.95, 1.08], cowboy: [1, 1.12], beret: [1, 1] };
    const BRIMS: Record<string, { under: string; brims: number[] }> = { brim: { under: "crown", brims: [0.72, 1.45] }, cowboy: { under: "cowboy", brims: [1, 1.1] } };
    const highest = (piece: { position: Float32Array }, bit: number, k: number, crown: number, brim: number, big: number) => {
      const stand = standerOf({ parts: bit, cut: 0, shape: [1, 0.093, crown, brim], body: [1, 1, 1, big] }), out = [0, 0, 0];
      let high = -Infinity;
      for (let q = 0; q < piece.position.length / 3; q++) { stand(piece, q, bit, k, out); high = Math.max(high, out[1]); }
      return high;
    };
    const counted = (k: number, crown: number, big: number) => NECK_Y + (CROWN_FOOT + (tops[k] - CROWN_FOOT) * crown - NECK_Y) * big;
    for (const c of [crowd, phone]) {
      const kit = kitOf(c), tier = c === crowd ? "desktop" : "phone";
      for (const big of [0.95, 1.32]) {
        F.CROWN.forEach((form, k) => {
          for (const crown of CROWNS[form]) {
            const high = highest(kit.get(`${P.CROWN} ${k}`) as { position: Float32Array }, P.CROWN, k, crown, 1, big);
            expect([tier, form, crown, big, high <= counted(k, crown, big) + 1e-6]).toEqual([tier, form, crown, big, true]);
          }
        });
        F.BRIM.forEach((form, k) => {
          const { under, brims } = BRIMS[form];
          for (const brim of brims) {
            const high = highest(kit.get(`${P.BRIM} ${k}`) as { position: Float32Array }, P.BRIM, k, 1, brim, big);
            expect([tier, form, brim, big, high <= counted(F.CROWN.indexOf(under), 1, big) + 1e-6]).toEqual([tier, form, brim, big, true]);
          }
        });
      }
    }
  });

  it("deals the new hair and hats by era, under a third bareheaded and the bold hats at least as often as before, each one reachable: dealt in each era it belongs to, and worn on a desktop and a phone", () => {
    // Each era's people, as people() deals them for a show of it (HEADWEAR, as eraOn finds it), on SEEDED's gatherings (dayOf).
    const ERAS: Record<string, string> = { "1970-08-30": "sixties", [SEVENTIES]: "seventies", "1986-07-04": "eighties", "1990-12-09": "nineties" };
    const BOLD = ["hat", "topper", "floppy", "cowboy"];
    const share: Record<string, Record<string, number>> = {};
    for (const [date, era] of Object.entries(ERAS)) {
      const counts: Record<string, number> = {}, standing = { n: 0 };
      for (const seed of SEEDED) {
        const { placed, who } = dayOf(seed, date);
        (who as unknown as { hair: string; head: string; back: string }[]).forEach((p, i) => {
          for (const name of [`hair ${p.hair}`, `head ${p.head}`, `back ${p.back}`]) counts[name] = (counts[name] ?? 0) + 1;
          if (!placed[i].sit) {
            standing.n += 1;
            if (p.head === "none") counts["standing bare"] = (counts["standing bare"] ?? 0) + 1;
            if (BOLD.includes(p.head)) counts["standing bold"] = (counts["standing bold"] ?? 0) + 1;
          }
        });
      }
      const all = Object.entries(counts).filter(([k]) => k.startsWith("hair ")).reduce((s, [, n]) => s + n, 0);
      share[era] = Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, k.startsWith("standing") ? n / standing.n : n / all]));
    }
    for (const [era, of] of Object.entries(share)) {
      // No more go bareheaded than did before the eras, a third of the crowd (32.1 % of those who stand, 33.5 % of all), and the
      // bold hats that carry the skyline, brimmed hats, top hats, floppy hats and cowboy hats, stand on more heads than the 16 % they
      // did (a brimmed hat 6.2 %, a floppy one 5.7 % and a top hat 4.1 %).
      expect([era, of["head none"] < 1 / 3, of["standing bare"] < 1 / 3, of["standing bold"] > 0.16]).toEqual([era, true, true, true]);
      // Each new hair, hat and the bag comes up in every era but a beanie in the sixties, each in more than one in a hundred.
      for (const name of [...NEW_HAIR.map((h) => `hair ${h}`), ...NEW_HEADS.map((h) => `head ${h}`), "back bag"]) {
        const none = era === "sixties" && name === "head beanie";
        expect([era, name, none ? (of[name] ?? 0) === 0 : (of[name] ?? 0) > 0.01]).toEqual([era, name, true]);
      }
      expect([era, of["hair beard"] ?? 0, of["head beard"] ?? 0]).toEqual([era, 0, 0]);
    }
    // The eras differ as HEADWEAR says: cowboy hats most in the seventies, beanies and dreadlocks most in the nineties, loose hair and
    // flowers most in the sixties, afros most in the seventies.
    const most = (name: string) => Object.entries(share).reduce((a, b) => ((b[1][name] ?? 0) > (a[1][name] ?? 0) ? b : a))[0];
    expect(["head cowboy", "head beanie", "hair dreads", "hair loose", "head flowers", "hair afro"].map(most)).toEqual(["seventies", "nineties", "nineties", "sixties", "sixties", "seventies"]);
    // And every new form reaches a figure: each is worn by some figure of the three shows' hills, on a desktop and on a phone.
    for (const tier of ["desktop", "phone"] as const) {
      const worn = new Set(SHOWS.flatMap((s) => figuresOf(s[tier]).flatMap((f) => Object.entries(f.forms ?? {}).filter(([bit]) => carries(f, Number(bit), f.forms![Number(bit)])).map(([bit, form]) => `${bit} ${form}`))));
      for (const [part, form] of NEW_FORMS) expect([tier, part, form, worn.has(`${P[part]} ${F[part].indexOf(form)}`)]).toEqual([tier, part, form, true]);
    }
  }, 240000);

  it("stands few near figures alike in outline: over the fixed day and SEEDED, of those within 15 m of ?pose=among and of the stage's front, few have another whose outline is nearly theirs", () => {
    // Each near figure's outline alone, standing square with its arms down (standerOf, unseated), every part it wears in black, level
    // and from far off (orthographic), from the stage's bearing and 0.8 rad to either side of it, OUTLINE_PX pixels a metre (a figure
    // some 40 pixels tall), its feet on the bottom row. Two outlines are alike as the least of three bands' shares of what they cover
    // together (intersection over union): the head's, over the neck; the body's, from the hips to the neck; and the legs', under the
    // hips (each split at the two figures' mean neck and hips), averaged over the three bearings. Of the fixed day's figures (seed
    // 800) and those of SEEDED's crowds on the fixed show, on a desktop, those within 15 m of either place that have another such
    // within it alike at ALIKE_AT or more were 127 of 2,593 before the hair and the hats were dealt as they are, and 73 when they
    // were (100 and 27 of them among and at the front, then 60 and 13; without the twin rule in people() the new hair and hats alone
    // made it 90, and with it looking for twins only within 4 m, 91). Since a jester's points droop to bells over a dyed cap, loose
    // hair falls in locks off a fuller head, bunches are tied and dreadlocks go under no jester's cap, they are 70 (57 and 13), and
    // the likest pair 0.857, where it was 0.868: so no more than ALIKE_MOST are, and none at ALIKE_CLOSEST.
    // Each outline is packed a bit to a pixel, a row of NW to two words, with how many pixels it covers under each row; a pair whose
    // bands' sizes alone keep it under ALIKE_AT (no band's share of two can pass the smaller's over the larger's) is not looked at
    // further, which leaves every count as it was.
    const OUTLINE_PX = 24, XS = 2.6, YS = 6, NW = Math.ceil(XS * OUTLINE_PX), NH = Math.ceil(YS * OUTLINE_PX), ALIKE_AT = 0.8, ALIKE_MOST = 75, ALIKE_CLOSEST = 0.88, TURNS = [0, 0.8, -0.8];
    const kit = kitOf(crowd);
    type Outline = { bits: Uint32Array; under: Int32Array };
    const outline = (size: Float32Array, f: Figure, turn: number): Outline => {
      const numbers = { ...figureNumbers(f), seat: null }, stand = standerOf(numbers), out = [0, 0, 0], mask = new Uint8Array(NW * NH);
      const cc = Math.cos(numbers.stage + turn), ss = Math.sin(numbers.stage + turn);
      const worn: [number, number][] = [[0, 0], ...(Object.values(PART) as number[]).filter((bit) => Math.floor(numbers.parts / bit) % 2 === 1).map((bit) => [bit, numbers.forms[bit] ?? 0] as [number, number])];
      for (const [bit, form] of worn) {
        const piece = kit.get(`${bit} ${form}`) as { position: Float32Array; index: number[] } | undefined;
        if (!piece) continue;
        const n = piece.position.length / 3, sx = new Float32Array(n), sy = new Float32Array(n);
        for (let k = 0; k < n; k++) { stand(piece, k, bit, form, out); sx[k] = ((cc * out[0] - ss * out[2]) * size[4 * f.i] + XS / 2) * OUTLINE_PX; sy[k] = out[1] * size[4 * f.i + 1] * OUTLINE_PX; }
        for (let t = 0; t < piece.index.length; t += 3) {
          const [a, b, d] = [piece.index[t], piece.index[t + 1], piece.index[t + 2]], area = (sx[b] - sx[a]) * (sy[d] - sy[a]) - (sy[b] - sy[a]) * (sx[d] - sx[a]);
          if (Math.abs(area) < 1e-9) continue;
          const x0 = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[d]))), x1 = Math.min(NW - 1, Math.ceil(Math.max(sx[a], sx[b], sx[d])));
          const y0 = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[d]))), y1 = Math.min(NH - 1, Math.ceil(Math.max(sy[a], sy[b], sy[d])));
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const px = x + 0.5, py = y + 0.5, u = ((sx[b] - px) * (sy[d] - py) - (sy[b] - py) * (sx[d] - px)) / area, v = ((sx[d] - px) * (sy[a] - py) - (sy[d] - py) * (sx[a] - px)) / area;
            if (u >= 0 && v >= 0 && u + v <= 1) mask[y * NW + x] = 1;
          }
        }
      }
      const bits = new Uint32Array(2 * NH), under = new Int32Array(NH + 1);
      for (let y = 0; y < NH; y++) {
        let row = 0;
        for (let x = 0; x < NW; x++) if (mask[y * NW + x]) { bits[2 * y + (x >> 5)] |= 1 << (x & 31); row += 1; }
        under[y + 1] = under[y] + row;
      }
      return { bits, under };
    };
    const ones = (v: number) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
    // A band's share of the two, from row r0 up to r1, and the most it could be by the two's sizes alone.
    const share = (a: Outline, b: Outline, r0: number, r1: number) => {
      const na = a.under[r1] - a.under[r0], nb = b.under[r1] - b.under[r0];
      let and = 0;
      for (let k = 2 * r0; k < 2 * r1; k++) and += ones(a.bits[k] & b.bits[k]);
      const or = na + nb - and;
      return or ? and / or : 1;
    };
    const most = (a: Outline, b: Outline, r0: number, r1: number) => { const na = a.under[r1] - a.under[r0], nb = b.under[r1] - b.under[r0]; return Math.max(na, nb) ? Math.min(na, nb) / Math.max(na, nb) : 1; };
    const splits = (day: Day, i: number) => { const up = LEG * (day.body[4 * i + 2] - 1), tall = day.size[4 * i + 1] * OUTLINE_PX; return [(LEG + up) * tall, (1.54 + up) * tall]; };
    const among = [TEST_POSES.among.x, TEST_POSES.among.z], front = [STAGE[0] + 9.5 * Math.sin(FACING), STAGE[1] + 9.5 * Math.cos(FACING)];
    let figures = 0, alike = 0, closest = 0;
    for (const seed of [800, ...SEEDED]) {
      const day = dayOf(seed, FIXED), masks = new Map<number, Outline[]>();
      const masksOf = (f: Figure) => { let m = masks.get(f.i); if (!m) { m = TURNS.map((turn) => outline(day.size, f, turn)); masks.set(f.i, m); } return m; };
      for (const at of [among, front]) {
        const near = day.figures.filter((f) => Math.hypot(day.placed[f.i].x - at[0], day.placed[f.i].z - at[1]) < 15), best = new Map(near.map((f) => [f.i, 0]));
        for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) {
          const f = near[a], g = near[b], [hipA, neckA] = splits(day, f.i), [hipB, neckB] = splits(day, g.i), hip = Math.round((hipA + hipB) / 2), neck = Math.round((neckA + neckB) / 2);
          const mf = masksOf(f), mg = masksOf(g);
          const bound = TURNS.reduce((sum, _, k) => sum + Math.min(most(mf[k], mg[k], 0, hip), most(mf[k], mg[k], hip, neck), most(mf[k], mg[k], neck, NH)), 0) / TURNS.length;
          if (bound < ALIKE_AT) continue;
          const by = TURNS.reduce((sum, _, k) => sum + Math.min(share(mf[k], mg[k], 0, hip), share(mf[k], mg[k], hip, neck), share(mf[k], mg[k], neck, NH)), 0) / TURNS.length;
          best.set(f.i, Math.max(best.get(f.i)!, by)); best.set(g.i, Math.max(best.get(g.i)!, by));
        }
        for (const by of best.values()) { figures += 1; closest = Math.max(closest, by); if (by >= ALIKE_AT) alike += 1; }
      }
    }
    expect([figures, alike <= ALIKE_MOST, closest < ALIKE_CLOSEST]).toEqual([2593, true, true]);
  }, 240000);

  it("stands no cowboy hat beside a hand held up: in every era's crowds of SEEDED, no standing figure in one is within BESIDE m of one holding up a finger, a hat or a tambourine, standing or seated", () => {
    // A cowboy hat's brim is the broadest a head wears, and what a raised hand holds up (HANDS_UP in crowd.js: a finger, a hat held
    // aloft, a tambourine) is held at the height of a head beside its holder's: so people() deals neither within BESIDE (1.8 m) of the
    // other, or one would pass through the other's brim as the two dance. One seated holds a finger up too, lower, but uphill as high:
    // on these crowds before seated hands were counted, of 563 standing cowboys three had a seated finger within 3 m, the nearest
    // 2.06 m off, its hand 1.84 m from the brim at the least as the two danced and 0.83 m over the brim's foot; the deal counts them.
    const HANDS = ["finger", "aloft", "tambourine"], BESIDE_M = 1.8;
    let near = 0, within = 0;
    for (const date of ERA_SHOWS) for (const seed of SEEDED) {
      const { placed, who } = dayOf(seed, date), folk = who as unknown as { head: string; prop: string }[];
      folk.forEach((p, i) => {
        if (p.head !== "cowboy" || placed[i].sit) return;
        folk.forEach((q, j) => {
          if (j === i || !HANDS.includes(q.prop)) return;
          const d = Math.hypot(placed[i].x - placed[j].x, placed[i].z - placed[j].z);
          if (d < 4) near += 1;
          if (d < BESIDE_M) within += 1;
        });
      });
    }
    // The case comes up: cowboy hats stand within 4 m of a hand held up in these crowds, though never within BESIDE.
    expect([within, near > 10]).toEqual([0, true]);
  }, 240000);

  it("keeps each new part inside its figure's reach and out of its neighbours' and the stage's column, standing at rest", () => {
    // What keeps figures apart is the parting's reach round each (reaches; the seats stand no two standing nearer than APART, two
    // reaches with the arms hanging): a new part held inside its own figure's hanging reach (HANG, at the figure's own size) is
    // inside no neighbour's. Each figure of the three shows' hills, on a desktop and a phone, standing at rest, its new parts in
    // place: none goes past HANG at the largest's size (BIG) from its middle, none comes within the body of a standing neighbour
    // (16 cm of its middle at its size), and none stands inside the stage's column.
    let looked = 0;
    for (const s of SHOWS) for (const [c, vertices] of [[s.desktop, rich], [s.phone, plain]] as const) {
      const list = figuresOf(c), placed = placedOf.get(c)!;
      for (const f of list) {
        const news = vertices.filter((v) => NEW_FORMS.some(([part, form]) => v.mark.y === P[part] && formOfMark(v.mark.z) === F[part].indexOf(form)) && wears(f, v));
        if (news.length === 0 || placed[f.i].sit) continue;
        const place = matrix.fromArray(c.each.matrix, 16 * f.i).clone(), mid = new THREE.Vector3().setFromMatrixPosition(place), at = { x: mid.x, z: mid.z };
        const middleOf = (g: Figure) => new THREE.Vector3().setFromMatrixPosition(matrix.fromArray(c.each.matrix, 16 * g.i));
        const others = list.filter((g) => g.i !== f.i && !placed[g.i].sit).map((g) => ({ g, m: middleOf(g) })).filter(({ m }) => Math.hypot(m.x - at.x, m.z - at.z) < 2);
        for (const v of news) {
          const q = put({ ...f, place: { ...f.place!, w: 0 } }, v, { beat: 0, dance: 0, still: 1 });
          expect([f.i, f.across * Math.hypot(q.x, q.z) <= HANG * BIG]).toEqual([f.i, true]);
          const w = new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(place), wx = w.x, wz = w.z;
          for (const { g, m } of others) expect([f.i, g.i, Math.hypot(m.x - wx, m.z - wz) > 0.16 * g.across]).toEqual([f.i, g.i, true]);
          expect(Math.hypot(wx - STAGE_COLUMN.x, wz - STAGE_COLUMN.z)).toBeGreaterThan(STAGE_COLUMN.r);
          looked += 1;
        }
      }
    }
    expect(looked).toBeGreaterThan(5000);
  }, 10000);

  it("keeps a bag and its strap outside the body and the clothes on every build, cut and stance it is dealt with, and clear of the arms and of the hair", () => {
    // Every figure of the fixed day's crowd, on a desktop and a phone, and of the sixties' show's on a phone, that the deal would give
    // a bag (bags: one who stands, in no poncho or shawl, with no tail, braids, mane or loose hair, and nothing round it or at it;
    // stances: not with its hands behind its back, nor as a friend, whose hand rests on another's back), with the bag put on it: as it
    // is built, still and at two beats of its dance, and still at the ends of the builds (the stoutest's girth and shoulders, the
    // pear's, the slightest's and the broadest's). No corner of the bag or its strap stands inside the torso, a leg, a skirt or a
    // coat, a hood or a poncho; no corner of the bag inside an arm or the hair; and no corner of any of those inside the bag. The
    // strap lies STRAP_OFF off the torso, where an arm hanging at the side, a hand on the hip or in a pocket and folded arms meet the
    // torso (an arm of a stout figure went 7.8 cm into it before the bag was dealt), so an arm may pass over the strap, as it does;
    // hair lies over the strap across the back. Before the deal kept these from it, the strap and the bag went 8 cm into a poncho or a
    // shawl, the strap 8 cm into a seated figure's skirt and 6.2 cm into its raised thighs, the bag 3.8 cm into its skirt, braids 3.5
    // cm and a mane 3.5 cm into the bag, and a hand held behind the back into it; and before they followed the belly, the strap 7.9 cm
    // into a stout torso.
    const BAG = F.PACK.indexOf("bag"), NOT_WITH = ["behind", "round", "roundLeft", "waist", "waistLeft"];
    const BUILDS = BUILD_ENDS, POSES: Pose[] = [{ beat: 0, dance: 0, still: 1 }, { beat: 1.1, dance: 1.6 }, { beat: 3.9, dance: 1.6 }];
    const worst: Record<string, number> = {}, seen = new Set<string>();
    const note = (key: string, by: number | null) => { if (by !== null) worst[key] = Math.max(worst[key] ?? -Infinity, by); };
    let off = 0; // the farthest, over every figure, build and pose, that the bag's nearest corner stands off the torso
    for (const c of [SHOWS[0].desktop, SHOWS[0].phone, SHOWS[1].phone]) {
      const kit = kitOf(c), who = peopleOf(c) as unknown as Record<string, string>[], placed = placedOf.get(c)!, bag = kit.get(`${P.PACK} ${BAG}`) as Piece, body = kit.get("0 0") as Piece;
      const inBox = (k: number) => [0, 1, 2].every((j) => Math.abs(bag.position[3 * k + j] - ([BAG_BOX.x, BAG_BOX.y, BAG_BOX.z][j][0] + [BAG_BOX.x, BAG_BOX.y, BAG_BOX.z][j][1]) / 2) <= ([BAG_BOX.x, BAG_BOX.y, BAG_BOX.z][j][1] - [BAG_BOX.x, BAG_BOX.y, BAG_BOX.z][j][0]) / 2 + 1e-6);
      const boxed = (t: number) => [0, 1, 2].every((m) => inBox(bag.index[t + m]));
      const rigOf = (t: number) => body.mark[4 * body.index[t]], near = (k: number) => body.mark[4 * k] !== RIG.HEAD && body.mark[4 * k] !== RIG.FOOT;
      for (const f of figuresOf(c)) {
        const p = who[f.i], stand = (STANDS as string[])[Math.floor(f.wear.y / 16384) % 16];
        if (placed[f.i].sit || !bags(p) || ["hoop", "drum", "rider"].includes(p.prop) || NOT_WITH.includes(stand)) continue;
        for (const name of [`legs ${p.legs}`, `top ${p.top}`, `stand ${stand}`, `build ${p.build}`, `coat ${p.coat}`, `hood ${p.hood}`, `hair ${p.hair}`]) seen.add(name);
        const worn = (["SKIRT", "HOOD", "PONCHO", "HAIR", "TAIL", "TAIL2"] as const).filter((name) => carries(f, P[name], f.forms?.[P[name]] ?? 0)).map((name) => [name, kit.get(`${P[name]} ${f.forms?.[P[name]] ?? 0}`) as Piece] as const);
        for (const build of BUILDS) for (const pose of build ? POSES.slice(0, 1) : POSES) {
          const one = { ...f, body: build ? { ...f.body, x: build[0], y: build[1] } : f.body, place: { ...(f.place ?? flat), w: 0 } };
          const at = posed(one, bag, pose) as number[][], box = at.filter((_, k) => inBox(k)), strap = at.filter((_, k) => !inBox(k)), boxTris = trisOf(at, bag.index, boxed);
          const bodyAt = posed(one, body, pose, near) as number[][];
          const solids: [string, Tri[], number[][], boolean][] = [];
          for (const [name, rig] of [["torso", RIG.BODY], ["leg", RIG.LEG], ["arm", RIG.ARM_L], ["arm", RIG.ARM_R]] as const) {
            const tris = trisOf(bodyAt, body.index, (t) => rigOf(t) === rig);
            solids.push([name, tris, bodyAt.filter((_, k) => body.mark[4 * k] === rig), name !== "arm"]);
          }
          for (const [name, piece] of worn) { const pc = posed(one, piece, pose) as number[][]; solids.push([name, trisOf(pc, piece.index), pc, !["HAIR", "TAIL", "TAIL2"].includes(name)]); }
          for (const [name, tris, corners, strapToo] of solids) {
            const by = box.map((q) => depth(q, tris));
            for (const d of by) note(`bag in ${name}`, d);
            if (name === "torso") off = Math.max(off, -Math.max(...by.map((d) => d ?? -Infinity)));
            if (strapToo) for (const q of strap) note(`strap in ${name}`, depth(q, tris));
            for (const q of corners) note(`${name} in bag`, Math.min(...boxTris.map((t) => -dot3(sub(q, t.a), t.n))));
          }
        }
      }
    }
    // Every cut, stance and build it is dealt with is among them, a coat and a hood too (since dreadlocks went under no jester's cap,
    // the fixed day's crowd alone has none with folded arms).
    for (const name of ["legs jeans", "legs bells", "legs shorts", "legs maxi", "legs dress", "legs tunic", "top shirt", "top tee", "coat coat", "hood hood", ...["square", "left", "right", "hip", "akimbo", "folded", "cup", "pockets"].map((k) => `stand ${k}`),
      ...["slight", "average", "stout", "broad", "pear"].map((k) => `build ${k}`)]) expect([name, seen.has(name)]).toEqual([name, true]);
    expect(Object.fromEntries(Object.entries(worst).map(([key, by]) => [key, by < 0]))).toEqual(Object.fromEntries(Object.keys(worst).map((key) => [key, true])));
    // And each of these came near enough to be measured: the bag against the torso and a skirt or a coat's tail; the strap against
    // the torso, a skirt or a coat's tail and a hood; and the torso, the legs, the arms, the hair, a skirt and a hood against the bag.
    // The rest stay more than 8 cm apart: the bag from the legs, the arms, a hood and the hair it is dealt with, the strap from the
    // legs.
    expect(Object.keys(worst).sort()).toEqual(["HAIR in bag", "HOOD in bag", "SKIRT in bag", "arm in bag", "bag in SKIRT", "bag in torso", "leg in bag", "strap in HOOD", "strap in SKIRT", "strap in torso", "torso in bag"]);
    // And the bag rests on the back and does not hang off it: on every figure, build and pose, its nearest corner stands within
    // 3 cm of the torso (2.0 to 2.7 cm, its corners standing off the back's curve).
    expect(off).toBeLessThan(0.03);
    // And the deal keeps to it: on every era's crowds of SEEDED, no one who sits wears a bag, nor one in a poncho or a shawl or with
    // its hair falling to it, nor one with its hands behind its back or as a friend.
    let bagged = 0;
    for (const date of ERA_SHOWS) for (const seed of SEEDED) {
      const { placed, who, figures: list } = dayOf(seed, date);
      for (const f of list) {
        const p = who[f.i] as unknown as Record<string, string>;
        if (p.back !== "bag") continue;
        bagged += 1;
        expect([seed, date, f.i, placed[f.i].sit, bags(p), NOT_WITH.includes((STANDS as string[])[Math.floor(f.wear.y / 16384) % 16])]).toEqual([seed, date, f.i, false, true, false]);
      }
    }
    expect(bagged).toBeGreaterThan(300);
  }, 240000);

  it("moves each new form and a jester's cap with what it is worn on: a hat's and hair's every corner as the head's skin would move there, nodding, and a bag's and its strap's as the torso's would, widened with its belly and its shoulders", () => {
    // A figure that nods, built stout, narrow in the shoulders and with a big head, its numbers for its hair, crown and brim at the
    // standard's (1), so that no part's own number moves it: each corner of a new form stands, through its dance, where a corner of
    // the head's skin at its place would (a hat, hair), or of the torso's (the bag and its strap). One worn on the body moves as the
    // body does and not as the head nods, one on the head as the head; and one not widened as the torso is stands in it or off it.
    const nodder = figures.find((f) => moveOf(f) === "nod" && f.fig.x === 0)!, kit = kitOf(crowd), body = kit.get("0 0") as { position: Float32Array; mark: Float32Array };
    const skinOf = (rig: number) => { for (let k = 0; k < body.position.length / 3; k++) if (body.mark[4 * k] === rig) return { x: rig, y: 0, z: body.mark[4 * k + 2], w: body.mark[4 * k + 3] }; throw new Error("no skin"); };
    const head = skinOf(RIG.HEAD), torso = skinOf(RIG.BODY);
    const one = { ...nodder, body: { x: 1.45, y: 0.84, z: 1, w: 1.15 }, cut: { ...nodder.cut, x: 1, z: 1, w: 1 }, place: { ...(nodder.place ?? flat), w: 0 } };
    let moved = 0;
    for (const [part, form] of [...NEW_FORMS, ["CROWN", "jester"]]) {
      const piece = kit.get(`${P[part]} ${F[part].indexOf(form)}`) as { position: Float32Array; mark: Float32Array }, own = part === "PACK" ? torso : head;
      let off = 0;
      for (const beat of [0.4, 1.3, 2.2, 3.1]) for (let k = 0; k < piece.position.length / 3; k++) {
        const v = { x: piece.position[3 * k], y: piece.position[3 * k + 1], z: piece.position[3 * k + 2], mark: { x: piece.mark[4 * k], y: piece.mark[4 * k + 1], z: piece.mark[4 * k + 2], w: piece.mark[4 * k + 3] } };
        const a = { ...put(one, v, { beat, dance: 1.6 }) }, b = { ...put(one, { ...v, mark: own }, { beat, dance: 1.6 }) }, still = put(one, { ...v, mark: own }, { beat: 0, dance: 0, still: 1 });
        off = Math.max(off, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
        moved = Math.max(moved, Math.hypot(b.x - still.x, b.y - still.y, b.z - still.z));
      }
      expect([part, form, off < 1e-5]).toEqual([part, form, true]);
    }
    // And the nod moves them: a corner moves some centimetres as the figure dances.
    expect(moved).toBeGreaterThan(0.03);
  });

  it("holds each new form, a jester's cap, and the pack and the roll whose count it parts from the bag's, inside the reach the parting keeps for it at the ends of what a figure is dealt: its farthest corner standing at rest, at the largest head, the stoutest build and the broadest brim, is within reaches' own count of it", () => {
    // Each new form on its own, as the shader stands it at rest (standerOf), on a desktop and a phone, at the ends of the numbers a
    // figure is dealt; its farthest corner from the axis within reaches() for a figure wearing it alone. Where a form reaches past what
    // reaches counts for every figure (its shoulders, its girth), it is the form's own count that holds it: so it is for all but the
    // beanie, a cowboy hat's crown and a jester's cap, which stand inside the shoulders. And so for the pack and the roll, whose count
    // (0.315) now leaves the bag out: their farthest corners stand 0.302 and 0.310 out, past the shoulders' 0.290. Loose hair, at most
    // 0.267 of the head's size out over the shoulders' slope, stands past the 0.26 that reaches counts for all hair and inside its own
    // count (0.268); bunches, at most 0.246, inside the 0.26. A jester's points, 0.197 at most, keep inside a hat's brim (BRIM_OUT),
    // and its bells, 0.219, inside the shoulders' 0.290 at the largest head (1.32), where its points reached 0.323 curling out: the
    // shoulders' reach holds them in, and the cap's own count (0.33) none.
    const binds = new Set<string>();
    for (const geo of [crowd.figure, phone.figure]) {
      const kit = kitOf(geo === crowd.figure ? crowd : phone);
      for (const [part, form] of [...NEW_FORMS, ["CROWN", "jester"], ["PACK", "pack"], ["ROLL", "roll"]]) {
        const bit = P[part], k = Math.max((F[part] ?? []).indexOf(form), 0), piece = kit.get(`${bit} ${k}`) as { position: Float32Array; mark: Float32Array } | undefined;
        if (!piece) continue;
        for (const big of [0.95, 1.32]) for (const girth of [0.82, 1.6]) for (const wide of [0.8, 1.04]) for (const [crown, brim] of [[1, 1], [1.12, 1.1]]) {
          const stand = standerOf({ parts: bit, cut: 0, shape: [1, 0.093, crown, brim], body: [girth, wide, 1, big] }), out = [0, 0, 0];
          let far = 0;
          for (let c = 0; c < piece.position.length / 3; c++) { stand(piece, c, bit, k, out); far = Math.max(far, Math.hypot(out[0], out[2])); }
          const p = { girth, wide, big, crown, brim, stoop: 0, hair: part === "HAIR" ? form : "crop", hairLength: 1, hem: 0.093, leg: 1, prop: "none" };
          const reach = reaches(p, { parts: bit, style: 0 }, { [bit]: k }).out, base = reaches(p, { parts: 0, style: 0 }, {}).out;
          // To the rounding of a corner kept in 32 bits: a bag's is reached exactly at the stoutest.
          expect([part, form, big, girth, wide, brim, far <= reach + 1e-6]).toEqual([part, form, big, girth, wide, brim, true]);
          if (far > base) binds.add(`${part} ${form}`);
        }
      }
    }
    expect([...binds].sort()).toEqual(["BRIM cowboy", "CROWN beret", "HAIR loose", "HAIR pigtails", "PACK bag", "PACK pack", "ROLL roll"]);
  });
});
