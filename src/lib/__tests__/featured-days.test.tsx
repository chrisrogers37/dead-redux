import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ArchivePage from "@/app/archive/page";
import ConcertPage from "@/app/archive/concert/[date]/page";
import OnThisDayPage from "@/app/archive/on-this-day/page";
import DailyShowPage from "@/app/[date]/page";
import Home from "@/app/page";
import { surpriseDay } from "@/components/ArchiveJump";
import { getArchivePicks } from "../archive";
import { concertsOnThisDay, getDailyShow } from "../daily-show";
import { archiveChoices, featuredByConcert, featuredNeighbors } from "../featured-days";

vi.mock("../../../data/shows.json", async () => ({ default: (await import("./fixtures/featured-days")).catalog }));
vi.mock("../../../data/pick-schedule.json", async () => ({ default: (await import("./fixtures/featured-days")).schedule }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("../relisten", async (original) => ({
  ...await original<typeof import("../relisten")>(),
  lookUpShow: async () => ({
    kind: "found",
    details: { sources: [{
      sets: [{ tracks: [{ title: "Test track", duration: 10, trackPosition: 1, mp3Url: "/silent" }] }],
      upstreamIdentifier: "fixture", numReviews: 0,
    }] },
  }),
}));

const today = "2026-02-24";
const concert = (date: string) => ConcertPage({ params: Promise.resolve({ date }) });
const page = (date: string, lookup?: string) =>
  DailyShowPage({ params: Promise.resolve({ date }), searchParams: Promise.resolve({ lookup }) });

describe("finding shows by date", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-02-25T04:59:59Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the Eastern anniversary, distinct real concert dates and only known featured routes", async () => {
    const html = render(await OnThisDayPage());
    expect(html.match(/dateTime="1976-02-24"/g)).toHaveLength(1);
    expect(html.match(/href="\/\d{4}-[^"]+"/g)).toEqual([
      'href="/2026-02-24"', 'href="/2026-02-22"', 'href="/2026-02-18"',
    ]);
    for (const date of ["1981-02-24", "1982-02-24", "1987-02-24", "1991-02-24"]) {
      expect(html).toContain(`href="/archive/concert/${date}"`);
    }
    expect(html).not.toContain("Leap Pavilion");
    expect(concertsOnThisDay("2028-02-29").map((show) => show.date)).toEqual(["1984-02-29"]);
    vi.setSystemTime(new Date("2026-02-25T05:00:00Z"));
    expect(render(await OnThisDayPage())).toContain("No concerts in the catalog");
  });

  it("keeps an unfeatured concert informational until its actual pick arrives", async () => {
    const html = render(await concert("1991-02-24"));
    expect(html).toContain("Catalog entry only");
    expect(html).toContain("/archive/discover?venue=Pine+%26+Oak");
    expect(html).not.toMatch(/href="\/\d{4}-/);
    await expect(concert("1985-02-29")).rejects.toThrow(/404/);
    await expect(concert("1976-XX-XX")).rejects.toThrow(/404/);
    await expect(concert("1991-02-25")).rejects.toThrow(/404/);
    vi.setSystemTime(new Date("2026-02-26T12:00:00Z"));
    expect(render(await concert("1991-02-24"))).toContain('href="/2026-02-26"');
  });

  it("keeps each original featured date for a jump but draws each other concert only once", async () => {
    const picks = getArchivePicks(today);
    const choices = archiveChoices(picks, getDailyShow(today).date);
    expect(choices).toEqual({
      surprises: [["2026-02-22", "1985-02-24"], ["2026-02-18", "1976-02-24"], ["2026-02-17", "1984-02-29"]],
      repeats: ["2026-02-23", "2026-02-16"],
    });
    for (const [show, day] of featuredByConcert(today)) expect(getDailyShow(day).date).toBe(show);
    const html = render(await ArchivePage());
    expect(html).toContain('href="/archive/on-this-day"');
    expect(html).toContain('min="2026-02-16" max="2026-02-23"');
    expect(html).toContain("Surprise me");
    vi.setSystemTime(new Date("2026-02-16T12:00:00Z"));
    expect(render(await ArchivePage())).not.toMatch(/type="date"|Surprise me/);
  });

  it("draws without repeats until the pool runs out and handles disabled storage", () => {
    const history = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: history.get.bind(history), setItem: history.set.bind(history) });
    const { surprises } = archiveChoices(getArchivePicks(today), getDailyShow(today).date);
    const draws = surprises.map(() => surpriseDay(surprises));
    const days = surprises.map(([day]) => day);
    expect(new Set(draws)).toEqual(new Set(days));
    expect(surpriseDay(surprises)).not.toBe(draws.at(-1));
    expect(surpriseDay([])).toBeNull();
    vi.stubGlobal("sessionStorage", undefined);
    expect(days).toContain(surpriseDay(surprises));
  });

  it("remembers the concert when it gets a newer featured date in the same tab", () => {
    const history = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: history.get.bind(history), setItem: history.set.bind(history) });
    vi.spyOn(Math, "random").mockReturnValue(0);
    function draw(day: string) {
      const { surprises } = archiveChoices(getArchivePicks(day), getDailyShow(day).date);
      return getDailyShow(surpriseDay(surprises)!).date;
    }
    expect(draw("2026-02-26")).toBe("1987-02-24");
    expect(draw("2026-02-28")).not.toBe("1987-02-24");
  });

  it("does not offer the same concert on both sides of a pick", () => {
    expect(featuredNeighbors("2026-02-17", today)).toEqual({ previous: "2026-02-16", next: "2026-02-22" });
  });

  it("offers neighboring featured days in Details without crossing launch or today", async () => {
    expect(featuredNeighbors("2026-02-15", today)).toBeNull();
    expect(featuredNeighbors("2026-02-25", today)).toBeNull();
    expect(featuredNeighbors("2026-02-30", today)).toBeNull();
    const html = render(await page("2026-02-18"));
    expect(html.match(/aria-label="Featured days"/g)).toHaveLength(1);
    expect(html).toContain('href="/2026-02-17" rel="prev"');
    expect(html).toContain('href="/2026-02-22" rel="next"');
    expect(render(await page("2026-02-16"))).not.toContain('rel="prev"');
    const home = render(await Home({ searchParams: Promise.resolve({}) }));
    expect(home).toContain('href="/2026-02-22" rel="prev"');
    expect(home).not.toContain('rel="next"');
  });

  it.each(["failed", "missing"])("keeps navigation without a player when the lookup is %s", async (lookup) => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const html = render(await page("2026-02-18", lookup));
    expect(html).not.toContain('data-action="details"');
    expect(html).toContain('href="/2026-02-17" rel="prev"');
    expect(html).toContain('href="/2026-02-22" rel="next"');
    const home = render(await Home({ searchParams: Promise.resolve({ lookup }) }));
    expect(home).toContain('href="/2026-02-22" rel="prev"');
    expect(home).not.toContain('rel="next"');
  });
});
