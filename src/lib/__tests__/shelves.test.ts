import { readFileSync } from "fs";
import { join } from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cardPlace, choiceOf, matchShelvesCookie, NARROW, NARROW_AWAY, narrowNow, parseShelves, PARTS, placeOf, setShelf, SHELVES, SHELVES_COOKIE, shelvesFromCookie, storedShelves,
  subscribeNarrow, subscribeShelves, withShelf,
} from "../../components/world/shelves";
import { WorldHome } from "../../components/world/WorldHome";
import type { ShowSummary } from "../types";

describe("parseShelves", () => {
  it("reads a value stored before there were choices to bring out as it was meant: each name it holds is put away, and the shelves it leaves out have no choice made", () => {
    expect(parseShelves("player,title")).toBe("title,player");
    expect(parseShelves("actions,actions")).toBe("actions");
    expect(parseShelves("title,actions,player")).toBe("title,actions,player");
    for (const shelf of SHELVES) {
      expect(choiceOf("title", shelf), shelf).toBe(shelf === "title" ? "in" : null);
    }
  });

  it("keeps a choice to bring a part out apart from no choice at all, and writes each part once, in the parts' order, the later of two entries standing", () => {
    expect(parseShelves("card:out,title:out,player")).toBe("title:out,player,card:out");
    expect(choiceOf("title:out,player", "title")).toBe("out");
    expect(choiceOf("title:out,player", "actions")).toBe(null);
    expect(choiceOf("title:out,player", "player")).toBe("in");
    expect(parseShelves("title,title:out")).toBe("title:out");
    expect(parseShelves("card:out,card")).toBe("card");
    expect(PARTS).toEqual(["title", "actions", "player", "card"]);
  });

  it("makes no choice for nothing stored, an empty value or names it does not know", () => {
    expect(parseShelves(null)).toBe("");
    expect(parseShelves("")).toBe("");
    expect(parseShelves("sidebar, title,title:in,:out,title:OUT,out")).toBe("");
  });
});

describe("shelvesFromCookie", () => {
  it("makes the choices a request's cookie makes, and none for a request without one", () => {
    expect(shelvesFromCookie("title,player")).toBe("title,player");
    expect(shelvesFromCookie("player,actions:out")).toBe("actions:out,player");
    expect(shelvesFromCookie(undefined)).toBe("");
    expect(shelvesFromCookie("")).toBe("");
  });

  it("lets nothing a visitor writes in the cookie through but the four names and their :out", () => {
    expect(shelvesFromCookie('player,"><script>alert(1)</script>,title')).toBe("title,player");
    expect(shelvesFromCookie('in" data-ride="settled')).toBe("");
    expect(shelvesFromCookie('card:out" data-ride="settled,title:out')).toBe("title:out");
  });
});

describe("withShelf", () => {
  it("puts one part in or brings it out, by a choice it writes down either way, and leaves the others' choices as they were", () => {
    expect(withShelf("", "player", true)).toBe("player");
    expect(withShelf("player", "title", true)).toBe("title,player");
    expect(withShelf("title,player", "title", false)).toBe("title:out,player");
    expect(withShelf("player", "player", true)).toBe("player");
    expect(withShelf("", "actions", false)).toBe("actions:out");
    expect(withShelf("actions:out", "card", false)).toBe("actions:out,card:out");
    expect(withShelf("actions:out,card:out", "card", true)).toBe("actions:out,card");
  });
});

describe("where a shelf stands", () => {
  // Each shelf's place for a stored value on a phone, on a desktop and where the width is not known yet.
  const places = (stored: string, keepOut = false) =>
    Object.fromEntries((["phone", "desktop", "unknown"] as const).map((screen) => [screen, SHELVES.map((shelf) => placeOf(stored, shelf, { phone: true, desktop: false, unknown: null }[screen], keepOut))]));

  it("has a phone put the title and the buttons away while nothing is stored, the player out, and every shelf out on a desktop, as before", () => {
    expect(NARROW_AWAY).toEqual(["title", "actions"]);
    expect(places("")).toEqual({ phone: ["in", "in", "out"], desktop: ["out", "out", "out"], unknown: ["narrow-in", "narrow-in", "out"] });
  });

  it("keeps a value stored before: what it put away stays away everywhere, and a phone puts away the rest of the top shelves as it does with nothing stored", () => {
    expect(places("title")).toEqual({ phone: ["in", "in", "out"], desktop: ["in", "out", "out"], unknown: ["in", "narrow-in", "out"] });
    expect(places("player")).toEqual({ phone: ["in", "in", "in"], desktop: ["out", "out", "in"], unknown: ["narrow-in", "narrow-in", "in"] });
  });

  it("keeps a shelf brought out out on the next load, on a phone too, and one put away away on a desktop too", () => {
    expect(places("title:out")).toEqual({ phone: ["out", "in", "out"], desktop: ["out", "out", "out"], unknown: ["out", "narrow-in", "out"] });
    expect(places("title:out,actions:out")).toEqual({ phone: ["out", "out", "out"], desktop: ["out", "out", "out"], unknown: ["out", "out", "out"] });
    expect(places("actions")).toEqual({ phone: ["in", "in", "out"], desktop: ["out", "in", "out"], unknown: ["narrow-in", "in", "out"] });
  });

  it("leaves a shelf out where the page needs it out and nothing is stored, as in the still and for the title under the new day's chip, and keeps a choice to put it away", () => {
    expect(places("", true)).toEqual({ phone: ["out", "out", "out"], desktop: ["out", "out", "out"], unknown: ["out", "out", "out"] });
    expect(places("title", true)).toEqual({ phone: ["in", "out", "out"], desktop: ["in", "out", "out"], unknown: ["in", "out", "out"] });
  });
});

describe("where the now-plate's card stands", () => {
  const card = (stored: string, still = false) => [true, false, null].map((narrow) => cardPlace(stored, narrow, still));

  it("is folded into its strip on a phone while nothing is stored, open on a desktop, and left to the stylesheet where the width is not known", () => {
    expect(card("")).toEqual(["in", "out", "narrow-in"]);
    // A value stored before there was a card: it says nothing of it.
    expect(card("title,actions,player")).toEqual(["in", "out", "narrow-in"]);
  });

  it("stays open on a phone once the visitor opens it, and folded once they fold it again; a desktop has no strip, and always shows the whole card", () => {
    expect(card("card:out")).toEqual(["out", "out", "out"]);
    expect(card("card")).toEqual(["in", "out", "narrow-in"]);
  });

  it("is whole in the still, whatever was stored", () => {
    for (const stored of ["", "card", "card:out"]) expect(card(stored, true), stored).toEqual(["out", "out", "out"]);
  });
});

describe("the phone's screen", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is the stylesheet's phone, under 40rem wide, and is read and watched by that query", () => {
    expect(NARROW).toBe("(width < 40rem)");
    const asked: string[] = [], heard: string[] = [];
    const query = { matches: true, addEventListener: (type: string) => heard.push(`+${type}`), removeEventListener: (type: string) => heard.push(`-${type}`) };
    vi.stubGlobal("matchMedia", (q: string) => (asked.push(q), query));
    expect(narrowNow()).toBe(true);
    query.matches = false;
    expect(narrowNow()).toBe(false);
    subscribeNarrow(() => {})();
    expect(asked.every((q) => q === NARROW)).toBe(true);
    expect(heard).toEqual(["+change", "-change"]);
  });

  it("is no phone's where the browser cannot say, and nothing is watched there", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(narrowNow()).toBe(false);
    expect(() => subscribeNarrow(() => {})()).not.toThrow();
  });
});

describe("the stored choices", () => {
  const stored = new Map<string, string>();
  let doc: EventTarget;
  // Each cookie the page wrote, as it was assigned to document.cookie.
  let cookies: string[];
  // The cookie that carries `value` for a year, and the one that clears it.
  const YEAR = 365 * 24 * 60 * 60;
  const cookieFor = (value: string) => `dead-redux-shelves=${value}; path=/; max-age=${YEAR}; SameSite=Lax`;
  const CLEARED = "dead-redux-shelves=; path=/; max-age=0; SameSite=Lax";

  beforeEach(() => {
    stored.clear();
    cookies = [];
    doc = Object.defineProperty(new EventTarget(), "cookie", { set: (value: string) => void cookies.push(value) });
    vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) });
    vi.stubGlobal("document", doc);
    vi.stubGlobal("window", new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts with no choice made, remembers each move, a move out as much as one away, and tells this tab's listeners of it", () => {
    const heard = vi.fn();
    const stop = subscribeShelves(heard);
    expect(storedShelves()).toBe("");
    setShelf("player", true);
    setShelf("title", false);
    expect(storedShelves()).toBe("title:out,player");
    expect(stored.get("dead-redux:shelves")).toBe("title:out,player");
    setShelf("player", false);
    setShelf("card", false);
    expect(storedShelves()).toBe("title:out,player:out,card:out");
    expect(heard).toHaveBeenCalledTimes(4);
    stop();
    setShelf("title", true);
    expect(heard).toHaveBeenCalledTimes(4);
  });

  it("writes a cookie that carries the choices, for a year on every path, and clears it only where no choice is stored", () => {
    expect(SHELVES_COOKIE).toBe("dead-redux-shelves");
    setShelf("player", true);
    setShelf("title", false);
    setShelf("player", false);
    expect(cookies).toEqual([cookieFor("player"), cookieFor("title:out,player"), cookieFor("title:out,player:out")]);
    // Each cookie's value, as a request carries it back, makes to the server the choices storage held when it was written.
    const value = (cookie: string) => cookie.slice(cookie.indexOf("=") + 1, cookie.indexOf(";"));
    expect(cookies.map((cookie) => shelvesFromCookie(value(cookie)))).toEqual(["player", "title:out,player", "title:out,player:out"]);
    stored.set("dead-redux:shelves", "");
    matchShelvesCookie("title");
    expect(cookies.at(-1)).toBe(CLEARED);
  });

  it("rewrites the cookie to match storage where the request's cookie made other choices: none yet, others, or ones storage no longer holds", () => {
    stored.set("dead-redux:shelves", "title:out,player");
    matchShelvesCookie("");
    matchShelvesCookie("player");
    expect(cookies).toEqual([cookieFor("title:out,player"), cookieFor("title:out,player")]);
    stored.clear();
    matchShelvesCookie("player");
    expect(cookies).toEqual([cookieFor("title:out,player"), cookieFor("title:out,player"), CLEARED]);
  });

  it("leaves the cookie alone where no choice is stored and the request made none, and writes it afresh on each load while one is, so it lasts from the last visit and not from the last press on a tab", () => {
    matchShelvesCookie("");
    expect(cookies).toEqual([]);
    stored.set("dead-redux:shelves", "actions:out");
    matchShelvesCookie("actions:out");
    matchShelvesCookie("actions:out");
    expect(cookies).toEqual([cookieFor("actions:out"), cookieFor("actions:out")]);
  });

  it("hears another tab's move through the storage event", () => {
    const heard = vi.fn();
    subscribeShelves(heard);
    window.dispatchEvent(new Event("storage"));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("makes no choice where storage cannot be read, and still tells the listeners where it cannot be written", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    const heard = vi.fn();
    subscribeShelves(heard);
    expect(storedShelves()).toBe("");
    expect(() => setShelf("title", true)).not.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("makes no choice in the cookie where storage is blocked, as the page makes none, and clears a cookie that still makes one", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    setShelf("title", true);
    expect(cookies).toEqual([CLEARED]);
    matchShelvesCookie("title");
    expect(cookies).toEqual([CLEARED, CLEARED]);
  });

  it("still moves the part and tells the listeners where the cookie cannot be written", () => {
    vi.stubGlobal("document", Object.defineProperty(new EventTarget(), "cookie", { set: () => { throw new Error("blocked"); } }));
    const heard = vi.fn();
    subscribeShelves(heard);
    expect(() => setShelf("player", true)).not.toThrow();
    expect(storedShelves()).toBe("player");
    expect(heard).toHaveBeenCalledTimes(1);
    expect(() => matchShelvesCookie("")).not.toThrow();
  });
});

describe("the page the server sends", () => {
  const show: ShowSummary = { date: "1977-05-08", venue: "Barton Hall, Cornell University", location: "Ithaca, NY, USA", avgRating: 9, sourceCount: 1, hasSoundboard: true };
  // The world's page as the server renders it for a request whose cookie holds `cookie`, on a day without a recording.
  const page = (cookie: string | undefined) =>
    renderToStaticMarkup(
      createElement(WorldHome, {
        show, featuredDate: "2026-02-16", today: "2026-02-16", renderedAt: 0, pastPick: null, bestSource: null, isToday: true, tourName: null,
        testHooks: false, lookupFailed: false, shelves: shelvesFromCookie(cookie),
      }),
    );
  // Where the markup has each shelf, in the shelves' order: "in" for one put away, "out" for one on the screen, "narrow-in" for one
  // a phone puts away and a wider screen leaves out.
  const shelves = (html: string) => Array.from(html.matchAll(/ data-shelf="(in|out|narrow-in)"/g), (found) => found[1]);
  // A shelf's tab, as its opening tag.
  const tab = (html: string, shelf: string) => new RegExp(`<button[^>]* data-shelf-tab="${shelf}"[^>]*>`).exec(html)?.[0] ?? "";

  it("has each shelf where the request's cookie puts it, so one put away is away before any script runs, and one brought out is out", () => {
    const html = page("player,title");
    expect(shelves(html)).toEqual(["in", "narrow-in", "in"]);
    expect(html).toContain(' data-shelves="title,player"');
    expect(SHELVES.map((shelf) => /aria-expanded="(\w+)"/.exec(tab(html, shelf))?.[1])).toEqual(["false", "true", "false"]);
    expect(shelves(page("title:out,actions:out"))).toEqual(["out", "out", "out"]);
  });

  it("leaves the top shelves to the stylesheet for a request without the cookie, or with one that makes no choice: away on a phone, out wider, and drawn as out", () => {
    for (const cookie of [undefined, "", "sidebar"]) {
      const html = page(cookie);
      expect(shelves(html)).toEqual(["narrow-in", "narrow-in", "out"]);
      expect(SHELVES.map((shelf) => /aria-expanded="(\w+)"/.exec(tab(html, shelf))?.[1])).toEqual(["true", "true", "true"]);
      expect(html).not.toContain("data-shelves");
    }
  });

  it("gives each tab one label, the same whether its shelf is out or away, and points it at its shelf's body", () => {
    const out = page(undefined), away = page("title,actions,player");
    const labels = { title: "The show&#x27;s title", actions: "The page&#x27;s buttons", player: "The player" };
    for (const shelf of SHELVES) {
      for (const html of [out, away]) {
        expect(tab(html, shelf)).toContain(`aria-label="${labels[shelf]}"`);
        expect(tab(html, shelf)).toContain(`aria-controls="shelf-${shelf}"`);
        expect(html.split(`<div id="shelf-${shelf}" class="shelf-body `)).toHaveLength(2);
      }
    }
  });

  it("has each tab where a desktop shows it, so Tab reaches the buttons' tab after the buttons and before the player", () => {
    const html = page(undefined);
    // The title's tab, its body, the buttons, their tab, the player and its tab, each by where the markup has it.
    const marks = ['data-shelf-tab="title"', 'id="shelf-title"', 'id="shelf-actions"', 'data-action="share"', 'data-shelf-tab="actions"', 'id="shelf-player"', 'data-shelf-tab="player"'];
    const found = marks.map((mark) => html.indexOf(mark));
    expect(found).not.toContain(-1);
    expect(found).toEqual([...found].sort((a, b) => a - b));
  });
});

describe("the stylesheet", () => {
  const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");
  // The declarations of the rule whose selector is `selector`, within `within` (the whole sheet, or one media block's text).
  const rule = (within: string, selector: string) => {
    const at = within.indexOf(`${selector} {`);
    return at < 0 ? null : within.slice(at + selector.length + 2, within.indexOf("}", at)).trim();
  };
  // The text of the media block for `query` that holds `holding`.
  const block = (query: string, holding: string) => css.split(`@media ${query} {`).slice(1).map((part) => part.slice(0, part.indexOf("\n}"))).find((part) => part.includes(holding)) ?? "";
  const phone = block("(width < 40rem)", 'data-shelf="narrow-in"');

  it("puts a shelf the page has not placed yet away on a phone exactly as it puts away one that is away, and only there", () => {
    for (const [away, waiting] of [
      ['.shelf[data-shelf="in"][data-side="left"] > .shelf-body', '.shelf[data-shelf="narrow-in"][data-side="left"] > .shelf-body'],
      ['.shelf[data-shelf="in"][data-side="right"] > .shelf-body', '.shelf[data-shelf="narrow-in"][data-side="right"] > .shelf-body'],
    ]) {
      expect(rule(phone, waiting), waiting).toBe(rule(css, away));
    }
    expect(rule(css, '.shelf[data-shelf="in"] > .shelf-body')).toMatch(/^visibility: hidden;/);
    expect(rule(phone, '.shelf[data-shelf="narrow-in"] > .shelf-body')).toBe("visibility: hidden;");
    expect(rule(phone, '.shelf[data-shelf="narrow-in"] > .shelf-tab[data-shelf-tab="title"]')).toBe(rule(block("(width < 60rem)", "title"), '.shelf[data-shelf="in"] > .shelf-tab[data-shelf-tab="title"]'));
    // Nowhere else does a shelf waiting on the width go away.
    expect(css.split('data-shelf="narrow-in"').length - 1).toBe(phone.split('data-shelf="narrow-in"').length - 1);
  });

  it("folds the card into its strip on a phone alone, as the page marks it folded or waiting on the width: the line, a failed track's sentence, the seek slider and the row but for play, the strip's time and the card's control go", () => {
    const strip = block("(width < 40rem)", "data-card");
    const FOLDED = '.plate:is([data-card="in"], [data-card="narrow-in"])';
    expect(rule(strip, `${FOLDED} > :is(.card-line, .card-failed, .seek)`)).toBe("display: none;");
    expect(rule(strip, `${FOLDED} > .card-row`)).toBe("display: contents;");
    expect(rule(strip, `${FOLDED} > .card-row > :not([data-action="play"], .strip-time, .card-toggle)`)).toBe("display: none;");
    expect(rule(strip, `${FOLDED} .strip-time`)).toMatch(/^display: block;/);
    // The strip's time shows only in the strip, and the card's control turns its chevron down once the card is open.
    expect(rule(css, ".strip-time")).toBe("display: none;");
    expect(rule(css, '.card-toggle[aria-expanded="true"] svg')).toBe("transform: rotate(180deg);");
    // Every rule of the strip is in that block.
    expect(css.split("data-card=").length - 1).toBe(strip.split("data-card=").length - 1);
  });
});
