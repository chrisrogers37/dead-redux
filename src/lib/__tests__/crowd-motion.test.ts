// Motion: how each figure moves, in every state, with every thing it carries. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it } from "vitest";
import { CARRIED, Figure, HELD_UP, POLED, Pose, READS, STATES, Vertex, armAngle, armTurns, arms2, asJs, at2, backs, bodyFrame, bodyOf, carrying, cornerTurns, dance, figureOf, figures, kneeTurns, lowest, mean, moveOf, neck, phones, plain, put, rich, seat, standard, through, wears } from "./crowd-shared";
import {
  CUP_ARM, CYCLE, FOOT, FORMS, formOfMark, HOLD_UP, LEG, MOVES, PART, SHOULDER_X, SHOULDER_Y, SITS, STANDS, TALL,
} from "../../../public/world/crowd.js";
import { MOVE as STEP, SLOW, STRUM, swing } from "../../../public/world/band.js";

describe("the crowd's shader", () => {
  it("lays a seated figure's foot along the ground as it falls ahead of its seat, and a standing figure's along the ground it stands on", () => {
    const fig = { x: 0, y: 0.2, z: 0, w: 0.2 }, f = standard(fig);
    const sole = rich.filter((v) => v.mark.x === 2 && v.y < 1e-6 && v.x > 0), heel = sole.filter((v) => v.z < 0)[0], toe = sole.filter((v) => v.z > 0)[0];
    const standing = [heel, toe].map((v) => ({ ...put(f, v, { beat: 0, dance: 0 }) })), seated = [heel, toe].map((v) => ({ ...put(f, v, { beat: 0, dance: 0, sit: 1 }) }));
    // Standing, the sole lies on the ground as it falls ahead, 0.2 of a unit over FOOT[0], neither tipped nor moved along: the heel
    // over the seat's ground as far as it stands behind the seat, and the toe under it as far as it stands ahead.
    for (const [p, v] of [[standing[0], heel], [standing[1], toe]] as const) {
      expect(p.y).toBeCloseTo((-0.2 * v.z) / FOOT[0], 8);
      expect(p.z).toBeCloseTo(v.z, 8);
    }
    // And across: where the ground rises 0.3 a unit to the figure's right, the sole lies on that too.
    const tilted = { ...f, place: { x: 0, y: 0, z: 0, w: 0.3 } };
    for (const v of [heel, toe]) expect(put(tilted, v, { beat: 0, dance: 0 }).y).toBeCloseTo(0.3 * v.x - (0.2 * v.z) / FOOT[0], 8);
    // Seated, the whole figure goes down with the ground as it falls ahead, each corner as far as the ground falls under it: the toe
    // lies lower than the heel by the fall over the foot's length, 0.2 of a unit over FOOT[0] ahead, and no further ahead.
    const length = toe.z - heel.z;
    expect(seated[1].y - seated[0].y).toBeCloseTo((-length * 0.2) / FOOT[0], 6);
    expect(seated[1].z - seated[0].z).toBeCloseTo(length, 6);
    // And every corner of the sole rests FOOT[1] over the ground, wherever it is ahead of the seat: the feet FOOT[0] ahead.
    const middle = rich.filter((v) => v.mark.x === 2 && v.y < 1e-6).map((v) => ({ ...put(f, v, { beat: 0, dance: 0, sit: 1 }) }));
    for (const p of middle) expect(p.y + (0.2 * p.z) / FOOT[0]).toBeCloseTo(FOOT[1], 6);
    expect(Math.min(...middle.map((p) => p.z))).toBeGreaterThan(FOOT[0] - 0.1);
  });

  it("holds every figure still while the crowd does not dance, whatever the beat, and one the parting holds still while it does: no part moves of itself", () => {
    // main.js poses the crowd with no dance under ?still=1 and under reduced motion, and the parting stills the figures by the
    // visitor's bear. A skirt that swirled, a flag that waved, a hoop that swung or an arm that waved by the beat alone would move
    // there. Every vertex a figure wears, standing and seated, at five beats of the cycle.
    let far = 0, looked = 0;
    for (const [list, vertices] of [[figures, rich], [phones, plain]] as const) for (const f of list) for (const v of vertices.filter((v) => wears(f, v)))
      for (const pose of [{ dance: 0 }, { dance: 0, sit: 1 }, { dance: 1.6, still: 1, rising: 0 }, { dance: 1.6, rise: 1, still: 1, rising: 0 }]) {
        const first = { ...put(f, v, { ...pose, beat: 0 }) };
        for (const beat of [0.5, 1.3, 2.75, 6.1]) {
          const p = put(f, v, { ...pose, beat });
          far = Math.max(far, Math.abs(p.x - first.x), Math.abs(p.y - first.y), Math.abs(p.z - first.z));
          looked += 1;
        }
      }
    expect(looked).toBeGreaterThan(1e6);
    expect(far).toBe(0);
    // And seated, a hoop lies at rest in the figure's lap as it dances, where it lies seated with no dance: in its body's frame, every
    // corner of it, whichever way the figure moves, through the cycle. Standing, a dancer lifts it and swings it (the rules below).
    const hoop = rich.filter((v) => v.mark.y === PART.HOOP);
    let moved = 0;
    for (const move of MOVES as string[]) {
      const f = carrying("hoop", move), rest = { beat: 0, dance: 0, sit: 1 }, frame0 = bodyFrame(f, rest);
      const at0 = hoop.map((v) => { const p = { ...put(f, v, rest) }; return frame0.in([p.x - frame0.from.x, p.y - frame0.from.y, p.z - frame0.from.z]); });
      for (const dance of [0.6, 1.2, 1.6]) for (const beat of [0.3, 1.1, 2.6, 3.9, 5.4, 7.2]) {
        const at = { beat, dance, sit: 1 }, frame = bodyFrame(f, at);
        hoop.forEach((v, k) => { const p = { ...put(f, v, at) }, q = frame.in([p.x - frame.from.x, p.y - frame.from.y, p.z - frame.from.z]); moved = Math.max(moved, Math.hypot(q[0] - at0[k][0], q[1] - at0[k][1], q[2] - at0[k][2])); });
      }
    }
    expect(moved).toBeLessThan(1e-9);
    // And its legs and feet, which stay where they rest as a seated figure leans from its hips: every corner of them, for every
    // figure of the test hills, dancing seated at four beats, where they lie seated with no dance. Since a cuff stays level as the
    // figure leans, legs that leaned with it sink no cuff into the ground, so the ground test no longer catches them.
    let legs = 0, legsLooked = 0;
    for (const f of figures) for (const v of rich.filter((v) => (v.mark.x === 1 || v.mark.x === 2) && wears(f, v))) {
      const rest = { ...put(f, v, { beat: 0, dance: 0, sit: 1 }) };
      for (const [beat, dance] of [[0.5, 1.6], [1.5, 1.6], [3, 1.2], [5.4, 1.6]]) {
        const p = put(f, v, { beat, dance, sit: 1 });
        legs = Math.max(legs, Math.hypot(p.x - rest.x, p.y - rest.y, p.z - rest.z));
        legsLooked += 1;
      }
    }
    expect(legsLooked).toBeGreaterThan(5e4);
    expect(legs).toBe(0);
  }, 120000);

  it("brings every way of moving round whole in CYCLE beats, so the phase's turn from CYCLE back to 0 moves nothing", () => {
    // The phase main.js gives runs on for the whole show, and pose() keeps it to CYCLE: a move whose own cycle did not divide that
    // would jump there. (The shader's 6.2832 is not quite a whole turn, as before: a twentieth of a millimetre at the turn.)
    let jump = 0;
    for (const f of figures) for (const v of rich.filter((v) => wears(f, v)).filter((_, k) => k % 3 === 0)) {
      const a = { ...put(f, v, { beat: CYCLE - 1e-9, dance: 1.6 }) }, b = put(f, v, { beat: 0, dance: 1.6 });
      jump = Math.max(jump, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
    }
    expect(jump).toBeLessThan(1e-4);
  });

  it("moves each figure its own way, and all of them further as the music is louder but those that stand and watch: eight ways of moving, each its own", () => {
    // How far a figure's hands, head and hips each travel through a cycle, at the dance's least and at its most.
    const lowest = (a: Vertex, b: Vertex) => (b.y < a.y ? b : a);
    const hand = rich.filter((v) => v.mark.x === 4 && v.mark.y === 0).reduce(lowest), crown = rich.filter((v) => v.mark.x === 6 && v.mark.y === 0).reduce((a, b) => lowest(b, a) === b ? a : b);
    const travel = (f: Figure, v: Vertex, danced: number) => {
      let sum = 0, last = { ...put(f, v, { beat: 0, dance: danced }) };
      for (let k = 1; k <= 160; k++) { const p = put(f, v, { beat: (k * CYCLE) / 160, dance: danced }); sum += Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z); last = { ...p }; }
      return sum;
    };
    const by: Record<string, { hand: number; head: number; n: number }> = {};
    let settles = 0, still = 0;
    for (const f of figures.filter((f) => f.fig.x === 0)) {
      const move = moveOf(f), loud = { hand: travel(f, hand, 1.6), head: travel(f, crown, 1.6) }, quiet = { hand: travel(f, hand, 0.4), head: travel(f, crown, 0.4) };
      by[move] ??= { hand: 0, head: 0, n: 0 };
      by[move].hand += loud.hand; by[move].head += loud.head; by[move].n += 1;
      if (loud.hand + loud.head > quiet.hand + quiet.head) settles += 1;
      if (move === "watch" && loud.hand + loud.head < 1e-9) still += 1;
    }
    expect(Object.keys(by).sort()).toEqual([...MOVES].sort());
    const mean = (move: string, what: "hand" | "head") => by[move][what] / by[move].n;
    // Every figure moves more at the dance's most than at its least, but one who watches, which stands still, as many at a show do.
    const watching = figures.filter((f) => f.fig.x === 0 && moveOf(f) === "watch").length;
    expect(watching).toBeGreaterThan(15);
    expect([settles, still]).toEqual([figures.filter((f) => f.fig.x === 0).length - watching, watching]);
    // One who watches moves its hands the least by far, one who turns carries them round, and one who nods moves its head.
    expect(mean("watch", "hand")).toBe(0);
    expect(mean("spin", "hand")).toBeGreaterThan(mean("sway", "hand"));
    expect(mean("nod", "head")).toBeGreaterThan(1.5 * mean("watch", "head"));
  });

  it("holds every rule of how a figure moves for every thing carried with every way of moving, and every stance, dancing, seated, rising and held still: slow arms, seated forearms at rest, flat feet", () => {
    // The rules were first tested on a figure that carries nothing, and a drummer's hands kept every beat and a finger-holder's arm
    // was not in them. Here each of the 18 things a figure may carry (nothing among them) with each of the 8 ways of moving; each of
    // the 13 ways of standing with each of the 4 ways of moving that leave the arms to it; and each of the 6 ways of sitting, watching
    // and bobbing; in each of the 7 states: 1,456 figures, through the eight beats.
    const feet = rich.filter((v) => v.mark.x === 2), slow: string[] = [], raised: string[] = [], lifted: string[] = [], still: string[] = [], kneed: string[] = [];
    // How an arm that holds nothing hangs, as an angle from the body's own line, and how it rests seated, its forearm on its knee.
    const hanging = [0, 1].map((k) => armAngle(carrying("none", "watch"), k, { beat: 0, dance: 0 }));
    const resting = [0, 1].map((k) => armAngle(carrying("none", "watch"), k, { beat: 0, dance: 0, sit: 1 }));
    // Seated, each way of sitting rests its forearms its own way (SIT_POSE), still.
    const restsAs = (sit: string) => [0, 1].map((k) => armAngle(carrying("none", "watch", { stance: { stand: "square", sit } }), k, { beat: 0, dance: 0, sit: 1 }));
    const ROWS: [string, string, string, string][] = [...CARRIED.flatMap((c) => (MOVES as string[]).map((m) => [c, m, "square", "knees"] as [string, string, string, string])),
      ...(STANDS as string[]).flatMap((stand) => ["watch", "sway", "nod", "shift"].map((m) => ["none", m, stand, "knees"] as [string, string, string, string])),
      ...(SITS as string[]).flatMap((sit) => ["watch", "bob"].map((m) => ["none", m, "square", sit] as [string, string, string, string]))];
    let looked = 0;
    for (const [prop, move, stand, sit] of ROWS) for (const [state, pose] of STATES) {
      const f = carrying(prop, move, { stance: { stand, sit } }), name = `${prop}, ${move}, ${stand}, ${sit}, ${state}`, sits = (pose.sit ?? 0) === 1, held = (pose.still ?? 0) === 1;
      looked += 1;
      // No arm goes out and back more than once in SLOW counts, whatever it holds, 4 turns in CYCLE at the most; but the hands of a
      // clap and at a drum, before the figure's own body, once in STRUM, 8.
      const swings = [0, 1].map((k) => armTurns(f, k, pose, through)), most = (2 * CYCLE) / (move === "clap" || prop === "drum" ? STRUM : SLOW);
      if (Math.max(...swings) > most) slow.push(`${name}: ${swings}`);
      // And no corner of an arm turns back along its way more often (cornerTurns), its lean and all.
      if (!held) for (const k of [0, 1]) {
        const crossed = cornerTurns(f, k, pose, through);
        if (Math.max(...crossed) > most) slow.push(`${name}, ${k === 0 ? "left" : "right"} arm's corners: ${Math.max(...crossed)}`);
      }
      // Held still by the parting, nothing of it moves at all.
      const knees = kneeTurns(f, pose, through);
      if (held && (Math.max(...swings) > 0 || knees > 0)) still.push(name);
      // Its knees come down and up once in SLOW counts at the most, whatever it carries, one that bobs among them; and as the
      // build-up before a peak lifts the crowd every figure's knees come to, and at its peak all do: 4 turns in CYCLE. Before, they
      // kept every beat as it lifted them, and a raised arm crossed one block 7 and 8 times a second against the stage's apron.
      if (knees > (2 * CYCLE) / SLOW || (pose.rise === 1 && knees !== (2 * CYCLE) / SLOW)) kneed.push(`${name}: ${knees}`);
      // Seated, an arm that holds nothing rests its forearm on its knee, as one that carries nothing does, whatever the figure's way
      // of moving; one that holds a drum or a child's legs stays at them, no hand over its shoulders (a child's legs are at them);
      // the arm that holds a pole or a balloon's string keeps the line it hangs on standing, its hand HOLD_UP further up what it
      // holds and so at least 0.12 over the ground on the level (hanging, 0.03 over, it went 6 cm into a slope beside the figure,
      // #207's text); and the hand that holds a finger, a hat or a tambourine up stays up and does not move of itself, and hangs
      // while the parting holds the figure still.
      if (sits && HELD_UP.includes(prop)) {
        const span = (p: Omit<Pose, "beat">) => Math.max(...[0, 2.6, 5.1].map((beat) => { const h = mean(f, arms2[1].hand, { ...p, beat }), a = mean(f, arms2[1].top, { ...p, beat }); return Math.hypot(h.x - a.x, h.y - a.y, h.z - a.z); }));
        const short = span(pose) / span({ ...pose, sit: 0, rising: 0 });
        if (Math.abs(short - (0.565 - HOLD_UP) / 0.565) > 0.01) raised.push(`${name}, held hand: ${short.toFixed(3)} of its hanging reach`);
        const low = Math.min(...[0, 2.6, 5.1].flatMap((beat) => arms2[1].hand.map((v) => put(f, v, { ...pose, beat }).y)));
        if (low < 0.12) raised.push(`${name}, held hand: ${low.toFixed(3)} over the ground`);
      }
      if (sits) for (const k of [0, 1]) {
        const handUp = ["finger", "aloft", "tambourine"].includes(prop), up = handUp && k === 1 && !held, holds = prop === "rider" || prop === "drum" || (stand === "cup" && k === 1);
        const hangs = (handUp || HELD_UP.includes(prop)) && k === 1;
        const over = Math.max(...[0, 2.6, 5.1].map((beat) => mean(f, arms2[k].hand, { ...pose, beat }).y - mean(f, arms2[k].top, { ...pose, beat }).y));
        const off = Math.max(...[0, 2.6, 5.1].map((beat) => Math.abs(armAngle(f, k, { ...pose, beat }) - (hangs ? hanging : sit === "knees" ? resting : restsAs(sit))[k])));
        if (up ? !(over > 0.4 && swings[1] === 0) : holds ? over > 0.07 : off > 0.02) raised.push(`${name}, ${k === 0 ? "left" : "right"}: ${over.toFixed(3)} over, ${off.toFixed(3)} off, ${swings[k]} turns`);
      }
      // Standing, its feet stay flat on the ground however it leans or bobs, and where they are, but that one who turns on the spot
      // turns them with it, flat, about its own middle.
      if (!sits) for (const beat of [0.3, 1.5, 4.9]) for (const v of feet) {
        const p = put(f, v, { ...pose, beat }), turned = move === "spin" && !held;
        if (Math.abs(p.y - v.y) > 1e-9 || Math.abs(Math.hypot(p.x, p.z) - Math.hypot(v.x, v.z)) > 1e-9 || (!turned && (Math.abs(p.x - v.x) > 1e-9 || Math.abs(p.z - v.z) > 1e-9))) { lifted.push(name); break; }
      }
    }
    // What is carried moves of itself no faster: each flag's free edge, a streamer's tails and what stands on a pole, a balloon and
    // the top of a bunch, and a hoop's rim, each against the figure's own neck in its body's frame, go back on their way no more than
    // 4 times in CYCLE counts, whichever way the figure moves.
    const ofForm = (bit: number, form: number) => rich.filter((v) => v.mark.y === bit && formOfMark(v.mark.z) === form);
    const own2: [string, Vertex][] = [
      ...FORMS.FLAG.map((_, form): [string, Vertex] => [POLED[form], ofForm(PART.FLAG, form).reduce((a, b) => (b.mark.w > a.mark.w ? b : a))]),
      ...["balloon", "bunch"].map((prop, form): [string, Vertex] => [prop, ofForm(PART.BALLOON, form).reduce((a, b) => (b.y > a.y ? b : a))]),
      ["hoop", rich.filter((v) => v.mark.y === PART.HOOP).reduce((a, b) => (b.x > a.x ? b : a))]];
    for (const [prop, probe] of own2) for (const move of MOVES as string[]) for (const [state, pose] of STATES.slice(0, 5)) {
      const f = carrying(prop, move), most = backs(through.map((beat) => { const at = { ...pose, beat }, p = { ...put(f, probe, at) }, body = bodyFrame(f, at); return body.in([p.x - body.from.x, p.y - body.from.y, p.z - body.from.z]); }));
      if (most > (2 * CYCLE) / SLOW) slow.push(`${prop} itself, ${move}, ${state}: ${most}`);
    }
    expect(looked).toBe((18 * 8 + 13 * 4 + 6 * 2) * 7);
    expect(slow).toEqual([]);
    expect(still).toEqual([]);
    expect(kneed).toEqual([]);
    expect(raised).toEqual([]);
    expect([...new Set(lifted)]).toEqual([]);
    // And the rules bite: a seated forearm rests well forward of hanging, a drummer's hands do tap, each once in two counts, a finger
    // is held up, and one that bobs bends its knees once in four counts whatever it carries.
    for (const k of [0, 1]) expect(resting[k] - hanging[k]).toBeGreaterThan(0.4);
    expect([0, 1].map((k) => armTurns(carrying("drum", "bob"), k, { dance: 1.2 }, through))).toEqual([8, 8]);
    expect(mean(carrying("finger", "watch"), arms2[1].hand, { beat: 0, dance: 1.2 }).y).toBeGreaterThan(TALL);
    for (const prop of CARRIED) expect([prop, kneeTurns(carrying(prop, "bob"), { dance: 1.2 }, through)]).toEqual([prop, 4]);
  }, 120000);

  it("swings no arm out and back more than once in four counts but a clap's, before its chest, in two; bends no figure's knees more than once in four; and keeps a clap inside the figure's own outline", () => {
    // The old flash bar counted a block's swings in brightness, and a thin limb that passes over lit ground or the stage swings each block
    // on its way twice as it goes and twice as it comes back. Main's arms did that on every beat: 9 and 10 swings a second at one
    // block from the stage's pose in Drums, by render; and a bob's knees on every beat carried a raised arm across one block 7 and 8
    // times a second at a peak. So every arm and every figure's knees here keep to a cycle of SLOW counts, held between (band.js), and
    // a figure that claps does it on every other count and before its chest, where its own body covers it. Over CYCLE counts, standing
    // and dancing at the dance's middle: how far each arm stands out from hanging, by its hand from its shoulder, and how high the
    // hips stand.
    expect([arms2[0].top.length, arms2[0].hand.length, neck.length, seat.length].every((n) => n >= 6)).toBe(true);
    const beats = Array.from({ length: 641 }, (_, k) => 0.2 + (k * CYCLE) / 640);
    const swung: Record<string, number[]> = {};
    for (const move of MOVES as string[]) {
      const f = figureOf(move);
      swung[move] = [...[0, 1].map((k) => armTurns(f, k, { dance: 1.2 }, beats)), kneeTurns(f, { dance: 1.2 }, beats)];
    }
    // Each turn is half a swing: 4 in CYCLE counts is once out and back in four counts, 8 in two.
    expect(swung.bob).toEqual([4, 4, 4]);
    expect(swung.wave.slice(0, 2)).toEqual([4, 4]);
    expect(swung.spin.slice(0, 2)).toEqual([4, 4]);
    expect(swung.nod.slice(0, 2)).toEqual([0, 0]);
    expect(swung.watch.slice(0, 2)).toEqual([0, 0]);
    expect(swung.clap.slice(0, 2)).toEqual([8, 8]);
    for (const move of ["sway", "wave", "spin", "nod", "clap", "watch"]) {
      expect([move, Math.max(swung[move][0], swung[move][1]) <= (move === "clap" ? 8 : 4)]).toEqual([move, true]);
      expect([move, swung[move][2] <= 4]).toEqual([move, true]);
    }
    // And the clap is inside the outline: seen from behind or before, no part of either arm stands further to the side of its
    // shoulder than the arm is thick, or over the shoulders.
    const clap = figureOf("clap");
    let wide = 0, high = 0;
    for (const beat of beats.filter((_, k) => k % 8 === 0)) for (const [k, r] of [3, 4].entries()) {
      const pivot = { ...mean(clap, arms2[k].top, { beat, dance: 1.2 }) };
      for (const v of bodyOf(r)) {
        const p = put(clap, v, { beat, dance: 1.2 });
        wide = Math.max(wide, (k === 0 ? -1 : 1) * (p.x - pivot.x)); high = Math.max(high, p.y - pivot.y);
      }
    }
    expect(wide).toBeLessThan(0.09);
    // (The arm's top ring is 0.056 round, and stands out past the pivot by 0.0485 at its widest corner.)
    expect(wide).toBeGreaterThan(0.045);
    expect(high).toBeLessThan(0.07);
  });

  it("moves each figure on its own count as band.js moves the band: every move holds, goes at an even pace over a quarter of its counts and arrives on a count, once in SLOW counts, the turn in twice that, and the hands before the chest in STRUM", () => {
    // From the stage at a peak a raised arm bobbed on every count across one block of the lit apron, which counted 7 and 8 swings in
    // a second there, by render (scripts/flash): the class band.js keeps the band out of. So the crowd's moves are band.js's own
    // (swing): the shader's count terms, run here, are swing's at every 1/40 of a count through CYCLE, for figures of each count of
    // four; they are the only terms the count reaches; and swing itself holds, goes at an even pace and arrives on a count.
    expect(dance.match(/\buBeat\b/g)).toHaveLength(1);
    const at = dance.indexOf("float own ="), timing = asJs(`${dance.slice(at, dance.indexOf("float spin =", at))}\nreturn [own, stride, turned, slow, bounce, fling];`) as unknown as (...reads: unknown[]) => number[];
    const own0 = (y: number) => 0.12 * y - Math.floor(4 * ((5.3 * y) % 1));
    let looked = 0, worst = 0;
    const counts = new Set<number>();
    for (const y of [0, 0.13, 0.37, 0.52, 0.81, 0.97]) for (let k = 0; k <= 40 * CYCLE; k++) {
      const beat = k / 40, got = timing(...READS.map((name) => (name === "aFig" ? { x: 0, y, z: 0, w: 0 } : name === "uBeat" ? beat : undefined))), own = got[0];
      counts.add(Math.round(own - beat - 0.12 * y));
      const want = [beat + own0(y), swing(own, SLOW, SLOW / 4), swing(own, 2 * SLOW, SLOW / 2), 0.5 + 0.5 * swing(own, STRUM, STEP), 0.5 + 0.5 * swing(own, SLOW, SLOW / 4), 1 - Math.abs(swing(own, 2 * SLOW, SLOW / 2))];
      worst = Math.max(worst, ...want.map((w, i) => Math.abs(w - got[i])));
      looked += 1;
    }
    expect(looked).toBe(6 * (40 * CYCLE + 1));
    expect(worst).toBeLessThan(1e-9);
    // Each figure keeps its own count of four, a whole number of counts from the band's (within JITTER), and the crowd has all four.
    expect([...counts].sort((a, b) => a - b)).toEqual([-3, -2, -1, 0]);
    // And swing: over a cycle of `per` counts at 1/80 of a count, it holds at 1 or -1 for all but twice `move` counts, goes between
    // them at one even pace, and arrives at each end on a count.
    for (const [per, move] of [[SLOW, SLOW / 4], [2 * SLOW, SLOW / 2], [STRUM, STEP]]) {
      const n = 80 * per, xs = Array.from({ length: n + 1 }, (_, k) => swing(k / 80, per, move)), held = xs.slice(0, n).filter((v) => Math.abs(v) === 1).length;
      expect(held / 80).toBeCloseTo(per - 2 * move, 1);
      const steps = xs.slice(1).map((v, k) => v - xs[k]).filter((d) => Math.abs(d) > 1e-12);
      expect(Math.max(...steps.map((d) => Math.abs(Math.abs(d) - 2 / (80 * move))))).toBeLessThan(1e-9);
      expect([0, per / 2, per].map((c) => swing(c, per, move))).toEqual([1, -1, 1]);
      expect(swing(per / 2 - 1e-9, per, move)).toBeGreaterThan(-1);
    }
  });

  it("brings every figure's arms down when it sits: no hand of one that holds nothing stands over its shoulders, whatever its way of moving", () => {
    // The crowd sits through Space, the show's quiet, where main's seated figures swing no block over 4 times a second. Arms waved
    // and clapped overhead by seated figures counted 8 and 9 there against the lit ground before the stage (scripts/flash).
    let looked = 0, over = 0;
    for (const [list, vertices] of [[figures, rich], [phones, plain]] as const) {
      const armsOf = vertices.filter((v) => (v.mark.x === 3 || v.mark.x === 4) && v.mark.y === 0);
      const top = vertices.filter((v) => v.mark.x === 0 && v.mark.y === 0 && Math.abs(v.y - SHOULDER_Y) < 0.07 && Math.abs(v.x) > 0.25);
      for (const f of list.filter((f) => Math.floor(f.wear.y / 8) % 8 === 0)) for (const beat of [0, 0.5, 1.3, 3, 6.6]) {
        const shoulder = Math.max(...top.map((v) => put(f, v, { beat, dance: 1.6, sit: 1 }).y));
        for (const v of armsOf) { looked += 1; if (put(f, v, { beat, dance: 1.6, sit: 1 }).y > shoulder + 0.02) over += 1; }
      }
    }
    expect(looked).toBeGreaterThan(8e4);
    expect(over).toBe(0);
  });

  it("claps before its chest on every other count, waves both arms one way, sways from the hips, turns a skirt out, folds its arms to nod, and stands with its hands on its hips", () => {
    // Each way of moving in turn, at the dance's middle.
    const figure = figureOf;
    const hands = [bodyOf(3).reduce(lowest), bodyOf(4).reduce(lowest)], crown = bodyOf(6).reduce((a, b) => (b.y > a.y ? b : a));
    const shoulder = rich.find((v) => v.mark.x === 0 && v.mark.y === 0 && Math.abs(v.y - SHOULDER_Y) < 0.01 && v.x > 0.3)!, hip = rich.find((v) => v.mark.x === 0 && v.mark.y === 0 && v.y < 0.85 && v.x > 0.15)!;
    // Clapping: the hands meet before the chest on every other beat, and stand apart on the beat between; with no song they hang.
    const clap = figure("clap");
    for (const beat of [0, 2, 6]) {
      const [left, right] = hands.map((v) => at2(clap, v, { beat, dance: 1 }));
      expect(right.x - left.x).toBeLessThan(0.12);
      for (const p of [left, right]) { expect(p.z).toBeGreaterThan(0.15); expect(p.y).toBeGreaterThan(1.05); expect(p.y).toBeLessThan(SHOULDER_Y); }
    }
    const [openL, openR] = hands.map((v) => at2(clap, v, { beat: 1, dance: 1 }));
    expect(openR.x - openL.x).toBeGreaterThan(0.2);
    expect(at2(clap, hands[1], { beat: 0.5, dance: 0 })).toEqual({ x: hands[1].x, y: hands[1].y, z: hands[1].z });
    // Waving: both hands up at the head's height or over it, leaning the same way together, there and back in four beats.
    const wave = figure("wave"), waved = [1, 3].map((beat) => hands.map((v) => at2(wave, v, { beat, dance: 1 })));
    for (const pair of waved) for (const p of pair) expect(p.y).toBeGreaterThan(SHOULDER_Y + 0.25);
    for (const hand of [0, 1]) expect(Math.abs(waved[0][hand].x - waved[1][hand].x)).toBeGreaterThan(0.15);
    expect(Math.sign(waved[0][0].x - waved[1][0].x)).toBe(Math.sign(waved[0][1].x - waved[1][1].x));
    // Swaying: the hips swing out further than the shoulders, which lean back over the feet, over four beats.
    const sway = figure("sway"), swing = (v: Vertex) => Math.abs(at2(sway, v, { beat: 1, dance: 1 }).x - at2(sway, v, { beat: 3, dance: 1 }).x);
    expect(swing(hip)).toBeGreaterThan(0.15);
    expect(swing(shoulder)).toBeLessThan(0.6 * swing(hip));
    expect(Math.abs(at2(sway, hip, { beat: 0, dance: 1 }).x - at2(sway, hip, { beat: 4, dance: 1 }).x)).toBeLessThan(1e-3);
    // Turning: the figure faces well round to each side in turn, over eight counts, and its skirt's hem stands further out as it
    // turns than as it holds before it turns back.
    const spin = figure("spin", 0, PART.SKIRT as number), nose = rich.filter((v) => v.mark.x === 6 && v.mark.y === 0).reduce((a, b) => (b.z > a.z ? b : a));
    const faces = [2, 6].map((beat) => at2(spin, nose, { beat, dance: 1 }));
    expect(faces[0].x * faces[1].x).toBeLessThan(0);
    expect(Math.abs(Math.atan2(faces[0].x, faces[0].z))).toBeGreaterThan(1.5);
    expect(Math.abs(Math.atan2(faces[0].x, faces[0].z))).toBeLessThan(2.2);
    // A coat's tail is the skirt's second form, and takes the skirt's flare as it turns: so each of them, the skirt and the coat.
    for (const form of [0, (FORMS.SKIRT as string[]).indexOf("coat")]) {
      const wearer = { ...spin, forms: { [PART.SKIRT]: form }, cut: { ...spin.cut, y: form === 0 ? spin.cut.y : 0.65 } }, skirtOf = (vs: Vertex[]) => vs.filter((v) => v.mark.y === PART.SKIRT && formOfMark(v.mark.z) === form);
      const hemAt = (beat: number) => Math.max(...skirtOf(rich).filter((v) => v.y < 0.2).map((v) => { const p = put(wearer, v, { beat, dance: 1 }); return Math.hypot(p.x, p.z); }));
      expect([form, hemAt(3) > 1.3 * hemAt(1), Math.abs(hemAt(1) - hemAt(5)) < 1e-4]).toEqual([form, true, true]);
      // And a long skirt's hem rises as it goes out, but every skirt's hem stays under its ring at the knee, at every length a skirt
      // is cut to, turning or bobbing at the dance's height: at each point round it, more than 0.6 of as far under that ring as it
      // hangs standing still, or of 1.5 cm (a bent knee draws the two together). A dress's hem, a few centimetres under that ring,
      // rose past it as it flared and folded the skirt up over itself; and one a centimetre under it, tipped with the shin, stood
      // over it. A coat is hemmed 0.58 to 0.72 of the legs (WARDROBE), over the knee: its hem stays under its ring at the thigh the
      // same way at every length it is cut to; and only a long skirt's hem rises as it flares. The ring above the hem keeps its
      // corners twice, once for each band either side of it (bandOf), at one place: the hem's band's are the ones it hangs over.
      const ring = (low: number, high: number) => skirtOf(rich).filter((v) => v.y >= low && v.y < high);
      const [hemRing, kneeRing] = [ring(-1, 0.2), ring(0.2, 0.6).filter((v) => v.mark.w === 2)], ys = (f: Figure, vs: Vertex[], pose: Pose) => vs.map((v) => put(f, v, pose).y);
      const gap = (f: Figure, pose: Pose) => { const h = ys(f, hemRing, pose); return Math.min(...ys(f, kneeRing, pose).map((y, k) => y - h[k])); };
      expect([form, hemRing.length > 5, hemRing.length === kneeRing.length]).toEqual([form, true, true]);
      expect(Math.max(...kneeRing.map((v, k) => Math.abs(Math.atan2(v.x, v.z) - Math.atan2(hemRing[k].x, hemRing[k].z))))).toBeLessThan(0.01);
      let least = Infinity, rose = 0;
      const hems = form === 0 ? [0.093, 0.18, 0.42, 0.45, 0.48, 0.495, 0.5, 0.53, 0.56, 0.62, 0.72] : [0.58, 0.6, 0.62, 0.64, 0.66, 0.68, 0.7, 0.72];
      for (const move of ["spin", "bob"]) for (const hem of hems) for (let beat = 0; beat < 8; beat += 1) {
        const cut = { ...figure(move, 0, PART.SKIRT as number), forms: { [PART.SKIRT]: form }, cut: { ...spin.cut, y: hem } }, still = gap(cut, { beat, dance: 0 });
        expect([form, hem, still > 0]).toEqual([form, hem, true]);
        least = Math.min(least, gap(cut, { beat, dance: 1.6 }) / Math.min(still, 0.015));
        if (hem < 0.2) rose = Math.max(rose, Math.max(...ys(cut, hemRing, { beat, dance: 1.6 })) - Math.max(...ys(cut, hemRing, { beat, dance: 0 })));
      }
      expect([form, least > 0.6, form > 0 || rose > 0.06]).toEqual([form, true, true]);
    }
    // Nodding: the head's top goes forward on its count and back two counts on, and the arms are folded across the chest, dancing or
    // not, until it stands still beside the visitor's bear.
    const nod = figure("nod");
    expect(at2(nod, crown, { beat: 0, dance: 1 }).z - at2(nod, crown, { beat: 2.5, dance: 1 }).z).toBeGreaterThan(0.04);
    for (const pose of [{ beat: 0.3, dance: 1 }, { beat: 0, dance: 0 }]) for (const v of hands) {
      const p = at2(nod, v, pose);
      expect(Math.abs(p.x)).toBeLessThan(0.2);
      expect(p.z).toBeGreaterThan(0.1);
      expect(p.y).toBeGreaterThan(1);
    }
    expect(at2(nod, hands[1], { beat: 0, dance: 1, still: 1, rising: 0 })).toEqual({ x: hands[1].x, y: hands[1].y, z: hands[1].z });
    // Watching, with its hands on its hips: the hands at the hips, the elbows out past them.
    const watch = figure("watch", 16384 * STANDS.indexOf("akimbo")), elbow = bodyOf(4).filter((v) => Math.abs(v.y - (SHOULDER_Y - 0.27)) < 1e-6).reduce((a, b) => (b.x > a.x ? b : a));
    const palm = at2(watch, hands[1], { beat: 0, dance: 0 }), out2 = at2(watch, elbow, { beat: 0, dance: 0 });
    expect(palm.x).toBeLessThan(0.3);
    expect(palm.y).toBeGreaterThan(0.85);
    expect(palm.y).toBeLessThan(1.15);
    expect(out2.x).toBeGreaterThan(0.45);
  });

  it("stands each way it stands, and dances its own way: on one leg, a hand on its hip, arms folded, a cup, hands behind or in its pockets, an arm round a friend; bobbing with its elbows bent, turning slowly with its arms out, shifting its weight", () => {
    // In the figure's own units, standing with no dance but where it says, a plain standard figure at the front. Its hands, its hips
    // (the body's lowest ring, either side), its knees and its feet, its elbows.
    const stanced = (stand: string, move = "watch", parts = 0) => figureOf(move, 16384 * STANDS.indexOf(stand), parts);
    const hands = [bodyOf(3).reduce(lowest), bodyOf(4).reduce(lowest)], elbows = [3, 4].map((r) => bodyOf(r).filter((v) => Math.abs(v.y - (SHOULDER_Y - 0.27)) < 1e-6));
    const hips = [-1, 1].map((side) => rich.filter((v) => v.mark.x === 0 && v.mark.y === 0 && v.y < 0.9 && side * v.x > 0.08));
    const knees = [-1, 1].map((side) => rich.filter((v) => v.mark.x === 1 && Math.abs(v.y - LEG / 2) < 0.02 && side * v.x > 0));
    const still = { beat: 0, dance: 0 };
    const mid = (f: Figure, list: Vertex[], pose: Pose = still) => mean(f, list, pose);
    // Square on both feet, the hips level; on its left leg, the left hip out over the left foot and higher, the right knee bent
    // forward; on its right, the other way.
    const square = stanced("square"), left = stanced("left"), right = stanced("right");
    expect(Math.abs(mid(square, hips[0]).y - mid(square, hips[1]).y)).toBeLessThan(1e-6);
    expect(mid(left, hips[0]).x).toBeLessThan(mid(square, hips[0]).x - 0.03);
    expect(mid(left, hips[0]).y).toBeGreaterThan(mid(left, hips[1]).y + 0.002);
    expect(mid(left, knees[1]).z).toBeGreaterThan(mid(square, knees[1]).z + 0.02);
    expect(mid(right, hips[1]).x).toBeGreaterThan(mid(square, hips[1]).x + 0.03);
    // A hand on its hip, the left, and its weight on that leg; both on its hips; arms folded before the chest; a cup held up before
    // it in the right hand, and the cup with it; hands behind its back; hands in its pockets, at the hips.
    const hand = (f: Figure, k: number) => at2(f, hands[k], still);
    const onHip = hand(stanced("hip"), 0);
    expect([Math.abs(onHip.x) < 0.3, onHip.y > 0.85 && onHip.y < 1.15]).toEqual([true, true]);
    expect(hand(stanced("hip"), 1).y).toBeLessThan(0.9);
    for (const k of [0, 1]) { const p = hand(stanced("akimbo"), k); expect([Math.abs(p.x) < 0.3, p.y > 0.85]).toEqual([true, true]); }
    for (const k of [0, 1]) { const p = hand(stanced("folded"), k); expect([Math.abs(p.x) < 0.2, p.z > 0.1, p.y > 1]).toEqual([true, true, true]); }
    const cupped = stanced("cup", "watch", PART.CUP as number), cup = rich.filter((v) => v.mark.y === PART.CUP);
    expect(hand(cupped, 1).y).toBeGreaterThan(1);
    expect(hand(cupped, 1).z).toBeGreaterThan(0.2);
    expect(Math.hypot(mid(cupped, cup).x - hand(cupped, 1).x, mid(cupped, cup).y - hand(cupped, 1).y, mid(cupped, cup).z - hand(cupped, 1).z)).toBeLessThan(0.08);
    expect(hand(cupped, 0).y).toBeLessThan(0.9);
    // The cup stands upright in the fist, its rim the way up and within 0.2 rad of straight up (0.12 at the most), held up before the
    // figure, seated, and let down as the parting stills it, part of the way or all: let down, it lay flat at the hip.
    const cupWay = -0.5 * Math.PI * CUP_ARM[3], ends = [1, -1].map((end) => cup.filter((v) => end * ((v.x - SHOULDER_X) * Math.sin(cupWay) + v.z * Math.cos(cupWay) - 0.045) > 0.01));
    for (const pose of [still, { beat: 1.3, dance: 1.6 }, { beat: 0, dance: 1, sit: 1 }, { beat: 0, dance: 0, still: 0.5 }, { beat: 0, dance: 0, still: 1, rising: 0 }, { beat: 0, dance: 1, sit: 1, still: 1, rising: 0 }] as Pose[]) {
      const [rim, foot] = ends.map((list) => mid(cupped, list, pose)), axis = { x: rim.x - foot.x, y: rim.y - foot.y, z: rim.z - foot.z };
      expect([pose, Math.acos(axis.y / Math.hypot(axis.x, axis.y, axis.z)) < 0.2]).toEqual([pose, true]);
      // Let down all the way, it stands beside the fist, out of the forearm that comes down into it, and not over it.
      const c = mid(cupped, cup, pose), h = mid(cupped, arms2[1].hand, pose);
      if (pose.still === 1) expect([pose, Math.hypot(c.x - h.x, c.z - h.z) > 0.035, c.y - h.y < 0.03]).toEqual([pose, true, true]);
    }
    for (const k of [0, 1]) expect(hand(stanced("behind"), k).z).toBeLessThan(-0.1);
    for (const k of [0, 1]) { const p = hand(stanced("pockets"), k); expect([Math.abs(p.x) < 0.3, p.y > 0.7 && p.y < 1]).toEqual([true, true]); }
    // An arm round a friend: round the shoulders of one to its right, the right arm out level to the side and its forearm round
    // behind them, the hand below its shoulder; round the waist of one to its left, the left arm out low and behind them, and the
    // head toward them. (Where each hand lies on the other, the friends test below holds.)
    const round = hand(stanced("round"), 1), waist = hand(stanced("waistLeft"), 0);
    expect([round.x > SHOULDER_X + 0.35, round.y > SHOULDER_Y - 0.35 && round.y < SHOULDER_Y - 0.1, round.z < -0.08]).toEqual([true, true, true]);
    expect([waist.x < -SHOULDER_X - 0.3, waist.y > 0.85 && waist.y < 1.2, waist.z < -0.08]).toEqual([true, true, true]);
    const head = bodyOf(6), tilted = mid(stanced("waistLeft"), head);
    expect(tilted.x).toBeLessThan(mid(square, head).x - 0.03);
    // Both friends lean toward each other from the hips, and only the one whose arm is round the other's waist lays its head on
    // further, HEAD_TO, which takes its head 0.018 on past the other's; the other's own stays up, its arm over that head.
    expect(mid(stanced("waist"), head).x - mid(stanced("round"), head).x).toBeGreaterThan(0.012);
    expect(mid(stanced("waistLeft"), head).x - mid(stanced("roundLeft"), head).x).toBeLessThan(-0.012);
    // Every arm of a stance hangs again as the parting stills the figure, and the cup stays held.
    for (const stand of STANDS as string[]) for (const k of [0, 1]) {
      const f = stanced(stand, "watch", stand === "cup" ? (PART.CUP as number) : 0), p = at2(f, hands[k], { beat: 0, dance: 0, still: 1, rising: 0 });
      if (!(stand === "cup" && k === 1)) expect([stand, k, p.y < 0.9]).toEqual([stand, k, true]);
    }
    // Bobbing, its elbows bend, so its forearms come forward of its upper arms; held still they hang straight.
    const bob = figureOf("bob"), forearm = (pose: Pose) => at2(bob, hands[1], pose).z - mid(bob, elbows[1], pose).z;
    expect(forearm({ beat: 0.5, dance: 1 })).toBeGreaterThan(0.1);
    expect(Math.abs(forearm({ beat: 0.5, dance: 1, still: 1, rising: 0 }))).toBeLessThan(0.02);
    // Turning, its arms are out, the hands within a fifth of a unit of the shoulders' height, on both sides, the right higher; and
    // its elbows bent, each forearm turned up from its elbow and the hand above it, so that from behind the arms are no one stick.
    const spin = figureOf("spin");
    for (const beat of [0, 2, 4, 6]) for (const k of [0, 1]) {
      const p = at2(spin, hands[k], { beat, dance: 1 }), elbow = mid(spin, elbows[k], { beat, dance: 1 }), shoulder = mid(spin, arms2[k].top, { beat, dance: 1 });
      expect([beat, k, p.y > SHOULDER_Y - 0.25, p.y > elbow.y + 0.05, elbow.y < shoulder.y - 0.05]).toEqual([beat, k, true, true, true]);
    }
    expect(at2(spin, hands[1], { beat: 0, dance: 1 }).y).toBeGreaterThan(at2(spin, hands[0], { beat: 0, dance: 1 }).y + 0.04);
    // Shifting its weight, from one foot to the other over eight beats: the hips go out over one, back, out over the other.
    const shift = figureOf("shift"), across = [0, 2, 4, 6].map((beat) => mid(shift, [...hips[0], ...hips[1]], { beat, dance: 1 }).x);
    expect(across[1] * across[3]).toBeLessThan(0);
    expect(Math.max(...across.map(Math.abs))).toBeGreaterThan(0.03);
    // And one that stands and watches stands still, dancing or not.
    const watch = figureOf("watch");
    for (const v of [...hands, ...head]) expect(at2(watch, v, { beat: 1.3, dance: 1.6 })).toEqual(at2(watch, v, { beat: 5.1, dance: 1.6 }));
  });
});
