import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { loadMapIndex } from "@/app/archive/discover/map-index";
import DiscoverPage from "@/app/archive/discover/page";
import LovelightPage from "@/app/archive/lovelight/page";
import { getArchivePicks, getLaunchDate } from "../archive";
import { archiveEras, discoverPicks, discoveryFilters, discoveryPath } from "../archive-discovery";
import { CONCERT_EDITIONS } from "../concert-editions";
import { momentPath } from "../moments";

const today = "2026-11-25";
const picks = getArchivePicks(today);
const eras = archiveEras(picks);

describe("archive discovery", () => {
  it("ANDs catalog filters with either spelling of Lovelight", async () => {
    const maps = await loadMapIndex(join(process.cwd(), "public", "maps"));
    for (const song of ["  TURN ON YOUR LÓVE LIGHT >", "turn on your lovelight"]) {
      const filters = discoveryFilters({ song, venue: "Rich-Stadium", era: "1980" }, eras);
      const { entries, total } = discoverPicks(picks, filters, maps);
      expect(total).toBe(1);
      expect(entries[0].pick.featuredDate).toBe("2026-10-20");
      expect(entries[0].titles).toEqual(["Turn On Your Lovelight"]);
    }
    const mismatch = discoveryFilters({ song: "Lovelight", venue: "Rich Stadium", era: "1970" }, eras);
    expect(discoverPicks(picks, mismatch, maps).total).toBe(0);
    const newPick = discoveryFilters({ song: "Lovelight", venue: "Quadrangle" }, eras);
    expect(discoverPicks(getArchivePicks("2026-11-24"), newPick, maps).total).toBe(0);
  });

  it("bounds query length and pagination and ignores invalid era and page values", () => {
    expect(discoveryFilters({ song: ["x".repeat(120), "other"], era: "1880", page: "-1" }, eras))
      .toEqual({ song: "x".repeat(80), venue: "", era: "", page: 1 });
    const filters = discoveryFilters({ page: "999999999" }, eras);
    const { entries, page, pages, total } = discoverPicks(picks, filters, new Map());
    expect(page).toBe(pages);
    expect(total).toBe(picks.length);
    expect(entries.at(-1)?.pick.featuredDate).toBe(getLaunchDate());
    expect(entries.every(({ pick }) => pick.featuredDate < today)).toBe(true);
    expect(discoveryPath(discoveryFilters({ song: "C.C. Rider", era: "1980" }, eras), 2))
      .toBe("/archive/discover?song=C.C.+Rider&era=1980&page=2");
  });

  it("projects valid titles and skips malformed and mismatched maps", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dead-redux-discovery-"));
    try {
      const file = "1986-07-04.json";
      await Promise.all([
        writeFile(join(directory, "1969-04-17.json"), "{"),
        writeFile(join(directory, "1991-09-10.json"), JSON.stringify({ v: 1, show: "1991-09-11", playing: "source", tracks: [] })),
        writeFile(join(directory, file), JSON.stringify({
          v: 1, show: "1986-07-04", playing: "source", tracks: [
            null, { title: "Track 6 >", playingDuration: 30 }, { title: "Invalid", playingDuration: -1 },
            { title: "01 Lovelight ->", playingDuration: 272 },
          ],
        })),
      ]);
      const index = await loadMapIndex(directory);
      expect([...index]).toEqual([
        ["1986-07-04", [{ title: "Lovelight", searchName: "lovelight" }]],
      ]);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("keeps catalog search available and retries a failed production index load", async () => {
    vi.resetModules();
    const { getMapIndex } = await import("@/app/archive/discover/map-index");
    const directory = await mkdtemp(join(tmpdir(), "dead-redux-index-recovery-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(directory);
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "production");
    try {
      const initial = getMapIndex();
      expect(getMapIndex()).toBe(initial);
      const empty = await initial;
      const filters = discoveryFilters({ venue: "Rich Stadium", era: "1980" }, eras);
      expect(discoverPicks(picks, filters, empty).total).toBeGreaterThan(0);
      expect(discoverPicks(picks, { ...filters, song: "Lovelight" }, empty).total).toBe(0);
      expect(warning).toHaveBeenCalledOnce();

      const maps = join(directory, "public", "maps");
      await mkdir(maps, { recursive: true });
      await writeFile(join(maps, "1986-07-04.json"), JSON.stringify({
        v: 1, show: "1986-07-04", playing: "source", tracks: [{ title: "Lovelight", playingDuration: 272 }],
      }));
      const recovered = getMapIndex();
      expect(recovered).not.toBe(initial);
      expect((await recovered).get("1986-07-04")).toEqual([{ title: "Lovelight", searchName: "lovelight" }]);
      expect(getMapIndex()).toBe(recovered);
    } finally {
      vi.unstubAllEnvs();
      warning.mockRestore();
      cwd.mockRestore();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("renders labeled search controls, a mapped title, a dated result, and a link to the trail", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-25T12:00:00Z"));
    try {
      const page = await DiscoverPage({ searchParams: Promise.resolve({ song: "love light", venue: "Rich Stadium" }) });
      const html = renderToStaticMarkup(page);
      expect(html).toMatch(/<form\b/);
      expect(html).toContain('name="song"');
      expect(html).toContain('name="venue"');
      expect(html).toContain('name="era"');
      expect(html).toContain('href="/2026-10-20"');
      expect(html).toContain("Turn On Your Lovelight");
      expect(html).toContain("archived picks have indexed track titles.");
      expect(html).toContain('href="/archive/lovelight"');
    } finally {
      vi.useRealTimers();
    }
  });

  it("renders the three opening cues chronologically", () => {
    const html = renderToStaticMarkup(<LovelightPage />);
    let previousOffset = -1;
    for (const { featuredDate, moment } of CONCERT_EDITIONS) {
      const href = momentPath(featuredDate, moment).replaceAll("&", "&amp;");
      const offset = html.indexOf(`href="${href}"`);
      expect(offset).toBeGreaterThan(previousOffset);
      previousOffset = offset;
    }
  });
});
