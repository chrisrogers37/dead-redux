// What stands apart from what is seen past it, in every era's clothes, at every hour. The crowds these build, and the helpers they share, are in crowd-shared.ts, which
// every file here imports first: it holds the mock of seats.js that records what buildCrowd hands it.
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { worldData } from "../../components/world/data";
import { CONCERT_EDITIONS } from "../concert-editions";
import { getDailyShow } from "../daily-show";
import { budgetFor } from "../../../public/world/quality.js";
import { worldScene } from "../../../public/world/scenes.js";
import { Chosen, ERA_SHOWS, FIXED, GIVES, HOURS, Palette, SEEDED, SEPARATE, SEVENTIES, SHOWS, Seen, crowdOf, dressedApart, figureNumbers, figuresOf, keepDay, peopleOf, placedOf, redress, seenApart } from "./crowd-shared";
import { dressOn, DRESS, PATTERN, ENDS, wholeOf } from "../../../public/world/crowd.js";

describe("the crowd's shader", () => {
  it("stands every figure apart from what is seen past it, the land or the sky: a tenth of it a third lighter or darker, in every era's clothes, at every hour of the show, from the hill and from the stage, whatever the music does to the stage light", () => {
    // Each figure of the four shows' crowds, the fixed day's gathering, on a desktop and a phone, lit and seen from the hill's test
    // pose and from the stage at each hour, as seenApart (above) lights and sees it. A figure stands apart when its lightest tenth is
    // SEPARATE times as bright as what is past it at its brightest, worn or not and the stage light at its highest, or its darkest
    // tenth as much darker than it at its darkest: a Weber contrast of 0.3, the share by which it differs, many times what the eye can
    // just tell at a screen's levels (a few per cent). It rests on each figure's lightest quarter standing APART times lighter than its
    // darkest from every side (dressFor): on the colours people() deals alone, without that, some figure's every part sits within the
    // ground's own range.
    const shows = [...SHOWS, { date: SEVENTIES, desktop: crowdOf(SEVENTIES), phone: crowdOf(SEVENTIES, true) }];
    expect(shows.map(({ date }) => DRESS.findIndex(([, , d]) => d === dressOn(date))).sort()).toEqual([0, 1, 2, 3]);
    const least: Record<string, Seen> = {};
    for (const { date, desktop, phone: small } of shows) for (const [tier, c] of [["desktop", desktop], ["phone", small]] as const) {
      for (const [key, one] of Object.entries(seenApart(c, ["hill", "stage"], HOURS).least)) least[`${date} ${tier} ${key}`] = one;
    }
    expect(Object.keys(least).length).toBe(shows.length * 2 * 2 * HOURS.length);
    for (const [key, { by, i }] of Object.entries(least)) expect([key, i, by >= SEPARATE]).toEqual([key, i, true]);
  }, 120000);

  it.each(CONCERT_EDITIONS)("stands the featured day's crowd apart on $scene across tiers and hours", (edition) => {
    vi.stubGlobal("window", { devicePixelRatio: 1 });
    onTestFinished(() => { vi.unstubAllGlobals(); });
    const { featuredDate, showDate } = edition;
    // The Quadrangle is a single set. The stadium and arena maps both start set two at track index 7.
    const set2Start = edition.scene === "quadrangle-v1" ? null : 7;
    const data = worldData(featuredDate, getDailyShow(featuredDate), null, [], { set2Start, encoreStart: null });
    expect(data.scene).toBe(edition.scene);
    const recipe = worldScene(data.scene);
    expect(recipe).toBeDefined();
    const least: Record<string, Seen> = {};
    for (const tier of ["desktop", "phone", "tv"] as const) {
      const { crowd: count, grid } = budgetFor(tier);
      const c = crowdOf(showDate, tier !== "desktop", count, data.seed, showDate, { grid, phone: tier === "phone", set2Start });
      for (const [key, one] of Object.entries(seenApart(c, ["hill", "stage"], HOURS, undefined, { recipe }).least)) least[`${tier} ${key}`] = one;
      placedOf.delete(c);
    }
    expect(Object.keys(least)).toHaveLength(3 * 2 * HOURS.length);
    for (const [key, { by, i }] of Object.entries(least)) {
      expect(by, `${featuredDate} seed ${data.seed}, ${key}, figure ${i}`).toBeGreaterThanOrEqual(SEPARATE);
    }
  }, 120000);

  it("stands every figure apart from what is seen past it on other days' gatherings too, each in every era's clothes, as a desktop draws them: the days that came nearest", () => {
    // A day's gathering is its seed, FNV-1a of the featured date, 0 to 999 (components/world/data.ts, main.js), and who stands where,
    // what each wears and so how much of it shows in each colour, are the gathering's. SEEDED holds seven seeds whose crowds fell
    // under the bar before each figure stood apart from every side whatever it wore (2, 10, 12, 15, 21, 27 and 31, each under it in
    // some era), the seed that came nearest it then in each era of all a thousand (387, 879, 510 and 895), and the two that came
    // nearest after on a desktop, of all a thousand in each era and every day the schedule has (606 in the sixties and the nineties,
    // 392 in the eighties), and the two that fell under it in the nineties before the views drawnOf draws from spanned every eye's
    // (661, a reclining figure in a long skirt, from the stage, and 104, a kneeling one in a poncho, from the hill, on a television).
    // Each in each era's clothes, as a desktop draws it, lit and seen as the test above lights and sees the fixed day's; and each
    // figure dressed as the rule says (dressedApart).
    // And how one of a kind the crowd is (the variety's counts below): how many wear the colours they were dealt, how many of those
    // dealt a patterned top wear one still, and in each crowd how many wear the same three colours as another, and how many of those
    // below the quarter do as another such.
    const least: Record<string, Seen> = {}, counted: Record<string, number> = {};
    let keeps = 0, patterned = 0, patternKept = 0, twins = 0, hard = 0, hardTwins = 0;
    for (const seed of SEEDED) for (const date of ERA_SHOWS) {
      const c = crowdOf(date, false, 350, seed), who = peopleOf(c), d = dressOn(date) as Palette, kinds = dressedApart(c, date, counted);
      const wears = new Map<number, number>(), hardWears = new Map<number, number>();
      for (let i = 0; i < c.count; i++) {
        const dealt = (who[i] as { colour: Record<string, number> }).colour, got = c.each.colours[i] as Chosen, whole = wholeOf(d, got);
        if (GIVES.every((name) => got[name] === dealt[name])) keeps += 1;
        if (d.top[dealt.top][1] !== PATTERN.PLAIN) { patterned += 1; patternKept += d.top[got.top][1] !== PATTERN.PLAIN ? 1 : 0; }
        wears.set(whole, (wears.get(whole) ?? 0) + 1);
        if (!kinds[i].endsWith(` ${ENDS[0]}`)) { hard += 1; hardWears.set(whole, (hardWears.get(whole) ?? 0) + 1); }
      }
      const alike = (counts: Map<number, number>) => [...counts.values()].filter((n) => n > 1).reduce((sum, n) => sum + n, 0);
      twins += alike(wears); hardTwins += alike(hardWears);
      for (const [key, one] of Object.entries(seenApart(c, ["hill", "stage"], HOURS).least)) least[`${seed} ${date} ${key}`] = one;
      keepDay(seed, date, c);
      placedOf.delete(c);
    }
    // Of these 17,520 figures, 91.3 % stand apart from every side at the quarter, 5.1 % at the fifth and 3.5 % at the tenth; of the 30
    // that no colours of their era bring apart even at the tenth, 29 are in a poncho, most of them under a broad hat (a cowboy hat, a
    // floppy hat or a brimmed one), which from over STEEP show one colour, and stand apart from every side under it, and one,
    // reclining in a long skirt, does not (dressedApart). Under a quarter of them, 23.7 %, wear the colours they were dealt: the rest
    // take others of their era, most of them one moved to the nearest, and those below the quarter the best.
    const all = Object.values(counted).reduce((sum, n) => sum + n, 0), short = counted.short ?? 0, under = counted["short under"] ?? 0;
    const tenth = Object.entries(counted).filter(([kind]) => kind.endsWith(" 0.1")).reduce((sum, [, n]) => sum + n, 0);
    expect([all > 15000, tenth > 0.01 * all, (short + under) / all < 0.005, under / all < 0.001]).toEqual([true, true, true, true]);
    // And they are many of a kind: 23.7 % wear the colours they were dealt, 95.2 % of those dealt a patterned top wear one still,
    // and 17.1 % of them wear the same three colours as another of their crowd, and 15.4 % of those below the quarter (8.7 %) the
    // same as another such. (Before the hair and the hats were dealt by era, 25.3 %, 95.6 %, 17.8 %, and 17.8 % of 7.6 %. There,
    // where each took the first that stood apart, whoever wore it, it was 45.5 % of them; where those below the quarter took their
    // era's best, 25.2 % of those; and where a patterned top gave to plain as soon as to another pattern, 89.5 % kept one.)
    expect({ keeps: keeps / all > 0.2, patterns: patternKept / patterned > 0.95, twins: twins / all < 0.2, hard: hard / all < 0.1, hardTwins: hardTwins / hard < 0.2 })
      .toEqual({ keeps: true, patterns: true, twins: true, hard: true, hardTwins: true });
    expect(Object.keys(least).length).toBe(SEEDED.length * ERA_SHOWS.length * 2 * HOURS.length);
    for (const [key, { by, i }] of Object.entries(least)) expect([key, i, by >= SEPARATE]).toEqual([key, i, true]);
  }, 600000);

  it("stands apart the figures that fell under the bar on the way to the rule as it is, each in its own day's gathering, on the tier and from the eye it fell under on", () => {
    // Each is a show (the day's), the map its landmarks are raised from (the show's, or the nearest of its era's), the gathering's
    // seed, the tier, the figure and the eye, and how far apart it stood. Thirteen fell under when the fifth and the tenth took the
    // first colours of their era that brought that end apart from every side: below the quarter, they had fallen to the colours that
    // stand apart from the most sides, the best of all, and stood well over the bar. Two held a flag up on a pole, which drawnOf drew
    // and the eye's test missed from the stage, so that dressFor leaned on its black (705 and 806). And one, 104's figure 212, knelt
    // in a poncho, bells and a hat with a pack: the colours it was dealt brought its fifth apart from every side, and from the hill's
    // own way too, so it was not the views that failed it but the light, which at the half hour lit its tenths within the land's range
    // past it. Since the crowd's hair and hats were dealt by era, other people stand at most of these seats. Each figure now stands
    // apart, and so does every figure of its crowd from that eye.
    const FELL = [
      ["1982-09-17", "1982-04-12", 305, "tv", 84, "hill", 1.288], ["1971-04-15", "1971-03-14", 430, "tv", 157, "stage", 1.294],
      ["1976-06-10", "1976-06-26", 430, "tv", 157, "stage", 1.294], ["1995-06-18", "1995-03-22", 104, "tv", 212, "hill", 1.231],
      ["1994-04-06", "1993-12-10", 398, "desktop", 219, "stage", 1.253], ["1970-08-30", "1970-08-30", 780, "desktop", 279, "stage", 1.288],
      [SEVENTIES, SEVENTIES, 209, "desktop", 102, "stage", 1.209], [SEVENTIES, SEVENTIES, 430, "tv", 157, "stage", 1.294],
      [SEVENTIES, SEVENTIES, 570, "desktop", 62, "stage", 1.297], [SEVENTIES, SEVENTIES, 780, "desktop", 279, "stage", 1.19],
      [SEVENTIES, SEVENTIES, 806, "tv", 110, "stage", 1.288], [FIXED, FIXED, 305, "tv", 84, "hill", 1.288],
      ["1990-12-09", "1990-12-09", 398, "desktop", 219, "stage", 1.253], ["1990-12-09", "1990-12-09", 442, "tv", 110, "hill", 1.236],
      ["1990-12-09", "1990-12-09", 493, "desktop", 219, "hill", 1.278], ["1990-12-09", "1990-12-09", 705, "tv", 166, "stage", 1.255],
      ["1990-12-09", "1990-12-09", 104, "tv", 212, "hill", 1.231],
    ] as const;
    for (const [show, from, seed, tier, i, eye, was] of FELL) {
      const c = crowdOf(show, tier === "tv", tier === "tv" ? 250 : 350, seed, from), { each } = seenApart(c, [eye], HOURS);
      const least = each.reduce((a, b) => (b.by < a.by ? b : a)), mine = each.find((one) => one.i === i)!;
      expect([show, seed, tier, i, was < SEPARATE, mine.by >= SEPARATE, least.by >= SEPARATE]).toEqual([show, seed, tier, i, true, true, true]);
      // dressFor's redress, and that it is needed: 209's figure 149 on the seventies' show kneels in a poncho, jeans, a beret and a
      // pack, and the colours it was dealt stand it under the bar from the stage. The rule moved the colours of its things and its
      // top, at the tenth (dressedApart's "near 0.1"), and in those it stands apart; dressed back as it was dealt, it falls under.
      if (seed === 209 && show === SEVENTIES) {
        const k = 149, d = dressOn(show) as Palette, p = peopleOf(c)[k] as unknown as { colour: Record<string, number>; top: string; legs: string; head: string; back: string };
        const chosen = { ...(c.each.colours[k] as Chosen) }, dealt: Chosen = { top: p.colour.top, legs: p.colour.legs, thing: p.colour.thing };
        expect([figureNumbers(figuresOf(c)[k]).seat, p.top, p.legs, p.head, p.back, dressedApart(c, show, {})[k], GIVES.filter((name) => chosen[name] !== dealt[name])])
          .toEqual(["kneel", "poncho", "jeans", "beret", "pack", "near 0.1", ["thing", "top"]]);
        expect(seenApart(c, [eye], HOURS, undefined, { only: [k] }).each[0].by).toBeGreaterThanOrEqual(SEPARATE);
        redress(c, k, d, chosen, dealt);
        expect(seenApart(c, [eye], HOURS, undefined, { only: [k] }).each[0].by).toBeLessThan(SEPARATE);
        redress(c, k, d, dealt, chosen);
      }
      placedOf.delete(c);
    }
  }, 240000);
});
