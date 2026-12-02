import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Player } from "@/components/player/Player";

const tracks = ["Dark Star ->", "Track 2", "Dark Star", "Me & My Uncle"].map((title, index) => ({
  title, duration: 240, trackPosition: index + 1, mp3Url: `/audio/${index}`, flacUrl: null,
}));
const props = {
  tracks, sets: { set2Start: 2, encoreStart: 3 }, featuredDate: "2026-10-20", showDate: "1986-07-04",
  venue: "Rich Stadium", archiveUrl: "https://archive.org/details/GratefulDead", settled: false,
};

describe("the player's setlist", () => {
  it("lists the queued recording in order and links named tracks to archive searches", () => {
    const html = renderToStaticMarkup(<Player {...props} momentStart={{ index: 2, seconds: 13 }} />);
    const list = html.match(/<ol\b[\s\S]*?<\/ol>/)?.[0] ?? "";
    const rows = [...list.matchAll(/<li\b[\s\S]*?<\/li>/g)].map(([row]) => row);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("Set 1</p>");
    expect(rows[0]).toContain('href="/archive/discover?song=Dark+Star"');
    expect(rows[0]).toContain("Dark Star -&gt;</a>");
    expect(rows[1]).toContain("Track 2");
    expect(rows[1]).not.toContain("<a ");
    expect(rows[2]).toContain("Set 2</p>");
    expect(rows[0]).toContain('data-action="setlist-track-0"');
    expect(rows[2]).toContain('data-action="setlist-track-2"');
    expect(rows[2]).toContain('aria-current="true"');
    expect(rows.filter((row) => row.includes("aria-current"))).toHaveLength(1);
    expect(rows[3]).toContain("Encore</p>");
    expect(rows[3]).toContain('href="/archive/discover?song=Me+%26+My+Uncle"');
  });

  it("keeps the setlist out of the settled ride and omits unknown set boundaries", () => {
    expect(renderToStaticMarkup(<Player {...props} settled />)).not.toContain(">Setlist</summary>");
    const html = renderToStaticMarkup(<Player {...props} sets={{ set2Start: null, encoreStart: null }} />);
    expect(html).toContain(">Setlist</summary>");
    expect(html).not.toMatch(/>(?:Set 1|Set 2|Encore)<\/p>/);
  });
});
