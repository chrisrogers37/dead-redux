import { spawnSync } from "child_process";
import { readFileSync } from "fs";
import { join } from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CARD, foldBack, forgetShelves, HUD_MS, hudAway, hudNow, keepsShelves, PARTS, reach, servedFailure, shelfAt, SHELVES as SHOOT_SHELVES, shelfTab, STORED, STORED_COOKIE,
  UNREAD as SHOOT_UNREAD,
} from "../../.github/screenshots/hud.mjs";
import {
  cardPlace, choose, heldShelves, placeNow, placeOf, SHELVES, SHELVES_COOKIE, SHELVES_STORAGE, shelvesFromCookie, storedShelves,
} from "../../src/components/world/shelves";
import { WorldHome } from "../../src/components/world/WorldHome";

// The shoot's reach into a phone's folded HUD (.github/screenshots/hud.mjs), taken here with a stand-in for the page: a phone at rest
// has the title and the buttons away on their tabs and the player's card folded into its strip, and a step whose control is on one
// of those has it opened first, as a visitor opens it, and folded again once its stills are taken. The stand-in draws the HUD as
// WorldHome.tsx does: a shelf's controls are on the screen while it is out, the card's while it is open and the player is out, the
// strip's control while the player is out, and the player's tab while the card is open or the player is away. It marks a ride on
// <main> while `riding`, and a part "narrow-in" as the server sends it, which it marks neither folded nor open. A control named in
// `deaf` (or every control, for true) does nothing when pressed.

type Place = "in" | "out" | "narrow-in";
type Hud = { title: Place; actions: Place; player: Place; card: Place | null; riding?: boolean };

const DETAILS = "[data-action='details']", RIDE = "[data-action='ride']", PLAY = "[data-action='play']";
// The ride's button as a recording waits for it, once the world is ready (recordings.mjs).
const ONCE_READY = `#world[data-world='ready'] ~ div ${RIDE}`;
const UNREAD = "[data-shelf='narrow-in'], [data-card='narrow-in']";

function standIn(hud: Hud, { deaf = false as boolean | string[], ready = true } = {}) {
  const calls: string[] = [];
  const matches = (selector: string): boolean => {
    for (const shelf of ["title", "actions", "player"] as const) {
      if (selector === shelfTab(shelf)) return true;
      for (const place of ["in", "out"] as const) if (selector === shelfAt(shelf, place)) return hud[shelf] === place;
    }
    if (selector === PARTS.card.folded) return hud.card === "in";
    if (selector === PARTS.card.open) return hud.card === "out";
    if (selector === CARD || selector === DETAILS || selector === PLAY) return hud.card !== null;
    if (selector === RIDE) return true;
    if (selector === ONCE_READY) return ready;
    if (selector === PARTS.actions.held) return hud.riding === true;
    throw new Error(`the stand-in has no ${selector}`);
  };
  const visible = (selector: string): boolean => {
    if (!matches(selector)) return false;
    if (selector === shelfTab("player")) return hud.card === "out" || hud.player === "in";
    if (selector === shelfTab("title") || selector === shelfTab("actions")) return true;
    if (selector === CARD || selector === PLAY) return hud.player === "out";
    if (selector === DETAILS) return hud.player === "out" && hud.card === "out";
    if (selector === RIDE || selector === ONCE_READY) return hud.actions === "out";
    return true;
  };
  const page = {
    calls,
    async waitForSelector(selector: string, options: { state?: string; timeout: number }) {
      calls.push(`wait ${options.state ?? "visible"} ${selector}`);
      if (selector === UNREAD && options.state === "detached") return null;
      if (matches(selector)) return {};
      throw new Error(`timed out on ${selector}`);
    },
    locator(selector: string) {
      const it = { count: async () => (matches(selector) ? 1 : 0), isVisible: async () => visible(selector) };
      return { ...it, first: () => it };
    },
    async click(selector: string) {
      calls.push(`click ${selector}`);
      if (!visible(selector)) throw new Error(`${selector} is not on the screen`);
      if (deaf === true || (Array.isArray(deaf) && deaf.includes(selector))) return;
      for (const shelf of ["title", "actions", "player"] as const) if (selector === shelfTab(shelf)) hud[shelf] = hud[shelf] === "in" ? "out" : "in";
      if (selector === CARD) hud.card = hud.card === "in" ? "out" : "in";
    },
    async evaluate<T, A>(read: (arg: A) => T, arg: A) {
      return read(arg);
    },
  };
  return page;
}
const clicks = (page: { calls: string[] }) => page.calls.filter((call) => call.startsWith("click ")).map((call) => call.slice(6));
// The page's document as hudNow reads it: each tab's shelf and the plate's card, as `hud` has them now, or no tabs at all.
const readable = (hud: Hud, { tabs = true } = {}) =>
  vi.stubGlobal("document", {
    querySelector: (selector: string) => {
      if (selector === "[data-card]") return hud.card ? { dataset: { card: hud.card } } : null;
      const shelf = SHELVES.find((name) => selector === shelfTab(name));
      return shelf && tabs ? { parentElement: { dataset: { shelf: hud[shelf] } } } : null;
    },
  });
const phoneAtRest = (): Hud => ({ title: "in", actions: "in", player: "out", card: "in" });
const desktop = (): Hud => ({ title: "out", actions: "out", player: "out", card: "out" });

describe("the shoot's reach into a phone's folded HUD", () => {
  it("opens the card from its strip for a control on it, once the page has hydrated, and says it did", async () => {
    const hud = phoneAtRest(), page = standIn(hud);
    expect(await reach(page, "card", DETAILS, 50)).toEqual({ opened: true, failure: null });
    expect(page.calls[0]).toBe(`wait detached ${UNREAD}`);
    expect(clicks(page)).toEqual([CARD]);
    expect(hud.card).toBe("out");
  });

  it("brings the buttons out by their tab for the ride's button", async () => {
    const hud = phoneAtRest(), page = standIn(hud);
    expect(await reach(page, "actions", RIDE, 50)).toEqual({ opened: true, failure: null });
    expect(clicks(page)).toEqual([shelfTab("actions")]);
    expect(hud).toEqual({ ...phoneAtRest(), actions: "out" });
  });

  it("presses nothing where the control is on the screen already: a desktop's, a card a step opened, or the play disc on the strip", async () => {
    for (const [hud, control, part] of [[desktop(), DETAILS, "card"], [desktop(), RIDE, "actions"], [{ ...phoneAtRest(), card: "out" as const }, DETAILS, "card"], [phoneAtRest(), PLAY, "card"]] as const) {
      const page = standIn({ ...hud });
      expect(await reach(page, part, control, 50), control).toEqual({ opened: false, failure: null });
      expect(clicks(page), control).toEqual([]);
    }
  });

  it("presses nothing for a control not drawn yet on a part already out: a recording's ride button before the world is ready", async () => {
    const hud = { ...phoneAtRest(), actions: "out" as const }, page = standIn(hud, { ready: false });
    expect(await reach(page, "actions", ONCE_READY, 50)).toEqual({ opened: false, failure: null });
    expect([clicks(page), hud.actions]).toEqual([[], "out"]);
  });

  it("presses nothing where the part's own control is off the screen: the card's, with the player away", async () => {
    const page = standIn({ ...phoneAtRest(), player: "in" });
    expect(await reach(page, "card", DETAILS, 50)).toEqual({ opened: false, failure: null });
    expect(clicks(page)).toEqual([]);
  });

  it("fails where the part was pressed and never opened", async () => {
    const page = standIn(phoneAtRest(), { deaf: true });
    expect(await reach(page, "card", DETAILS, 50)).toEqual({ opened: true, failure: `the card was pressed open, and ${PARTS.card.open} had not come 50 ms later` });
  });
});

describe("the shoot's folding back of what it opened", () => {
  it("folds the card again once the step is done, once the page has hydrated, and leaves it open while the next step reaches into it too", async () => {
    const hud = phoneAtRest(), page = standIn(hud), opened = new Set<string>();
    if ((await reach(page, "card", DETAILS, 50)).opened) opened.add("card");
    page.calls.length = 0;
    expect(await foldBack(page, opened, "card", 50)).toEqual([]);
    expect(page.calls).toEqual([`wait detached ${UNREAD}`]);
    expect([hud.card, [...opened]]).toEqual(["out", ["card"]]);
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([hud.card, [...opened]]).toEqual(["in", []]);
    expect(clicks(page)).toEqual([CARD]);
  });

  it("keeps the card on its list while the player is away, its control with it, and folds it once the player is back", async () => {
    // The frame page: the card opened for the player's tab, the player put away, then brought back.
    const hud = phoneAtRest(), page = standIn(hud), opened = new Set<string>();
    if ((await reach(page, "card", shelfTab("player"), 50)).opened) opened.add("card");
    await page.click(shelfTab("player"));
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([hud.card, [...opened]]).toEqual(["out", ["card"]]);
    await page.click(shelfTab("player"));
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([hud.player, hud.card, [...opened]]).toEqual(["out", "in", []]);
  });

  it("keeps a part the page does not draw on its list, as a settled ride's page draws no card, and drops it once the page marks it folded, as the next load does", async () => {
    const opened = new Set(["card"]);
    const settled = standIn({ ...phoneAtRest(), card: null });
    expect(await foldBack(settled, opened, undefined, 50)).toEqual([]);
    expect([clicks(settled), [...opened]]).toEqual([[], ["card"]]);
    const loaded = standIn(phoneAtRest());
    expect(await foldBack(loaded, opened, undefined, 50)).toEqual([]);
    expect([clicks(loaded), [...opened]]).toEqual([[], []]);
  });

  it("leaves the buttons out while the page holds them out for a ride, and folds them by their tab once the ride is over", async () => {
    const hud: Hud = { ...phoneAtRest(), actions: "out", riding: true }, page = standIn(hud), opened = new Set(["actions"]);
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([clicks(page), [...opened]]).toEqual([[], ["actions"]]);
    hud.riding = false;
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([clicks(page), hud.actions, [...opened]]).toEqual([[shelfTab("actions")], "in", []]);
  });

  it("presses nothing for a part the page marks neither folded nor open, as before it has hydrated, and keeps it on the list", async () => {
    const hud: Hud = { title: "narrow-in", actions: "narrow-in", player: "out", card: "narrow-in" }, page = standIn(hud), opened = new Set(["actions", "card"]);
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([clicks(page), [...opened]]).toEqual([[], ["actions", "card"]]);
  });

  it("does nothing, and waits for nothing, with nothing opened", async () => {
    const page = standIn(phoneAtRest());
    expect(await foldBack(page, new Set(), undefined, 50)).toEqual([]);
    expect(page.calls).toEqual([]);
  });

  it("fails a part pressed that never folded", async () => {
    const deaf = standIn({ ...phoneAtRest(), card: "out" }, { deaf: true });
    expect(await foldBack(deaf, new Set(["card"]), undefined, 50)).toEqual([`the card was pressed shut, and ${PARTS.card.folded} had not come 50 ms later`]);
  });
});

describe("the HUD as the shoot reads it", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads each shelf's place from its tab's shelf, and the card's", async () => {
    const marks: Record<string, string> = { "[data-shelf-tab='title']": "in", "[data-shelf-tab='actions']": "out" };
    vi.stubGlobal("document", {
      querySelector: (selector: string) =>
        selector === "[data-card]" ? { dataset: { card: "in" } } : marks[selector] ? { parentElement: { dataset: { shelf: marks[selector] } } } : null,
    });
    expect(await hudNow(standIn(phoneAtRest()), 50)).toEqual({ shelves: ["in", "out", null], card: "in" });
  });
});

describe("the HUD put away for the pages shot whole", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("puts a desktop's three shelves away by their tabs", async () => {
    const hud = desktop(), page = standIn(hud);
    readable(hud);
    expect(await hudAway(page, 50)).toEqual({ failures: [], moved: true });
    expect([hud.title, hud.actions, hud.player]).toEqual(["in", "in", "in"]);
    expect(clicks(page)).toEqual(SHELVES.map(shelfTab));
  });

  it("puts a phone's player away through its card, the title and the buttons being away already", async () => {
    const hud = phoneAtRest(), page = standIn(hud);
    readable(hud);
    expect(await hudAway(page, 50)).toEqual({ failures: [], moved: true });
    expect(clicks(page)).toEqual([CARD, shelfTab("player")]);
    expect([hud.title, hud.actions, hud.player, hud.card]).toEqual(["in", "in", "in", "out"]);
  });

  it("moves nothing where the shelves are away already, as on a page shot whole after another", async () => {
    const hud: Hud = { ...phoneAtRest(), player: "in", card: "out" }, page = standIn(hud);
    readable(hud);
    expect(await hudAway(page, 50)).toEqual({ failures: [], moved: false });
    expect(clicks(page)).toEqual([]);
  });

  it("leaves the player's shelf where its card never opened, its tab not on the screen to press, and says so", async () => {
    const hud = phoneAtRest(), page = standIn(hud, { deaf: [CARD] });
    readable(hud);
    expect(await hudAway(page, 50)).toEqual({ failures: [`the card was pressed open, and ${PARTS.card.open} had not come 50 ms later`], moved: false });
    expect([clicks(page), hud.player]).toEqual([[CARD], "out"]);
  });

  it("fails a shelf with no tab, and one that never moved", async () => {
    const page = standIn(desktop());
    readable(desktop(), { tabs: false });
    expect((await hudAway(page, 50)).failures).toEqual(SHELVES.map((shelf) => `no tab for the ${shelf} shelf`));
    const deaf = standIn(desktop(), { deaf: true });
    readable(desktop());
    expect((await hudAway(deaf, 50)).failures).toEqual(SHELVES.map((shelf) => `the ${shelf} shelf was never put away`));
  });
});

describe("each page as a first visit has it", () => {
  afterEach(() => vi.unstubAllGlobals());
  const plain = { path: "/2026-10-20", shots: ["fixed-1"] }, served = { path: "/2026-10-20", served: 'data-shelves="player"', shots: [] };
  const whole = { path: "/2026-10-20?pose=crowd", whole: true, shots: ["fixed-crowd"] };

  it("keeps what the page before left only for a page that reads it: one whose HTML is checked, and one shot whole after another", () => {
    const pages = [whole, whole, plain, served, plain, whole, plain, whole, whole, whole];
    expect(pages.map((_, k) => keepsShelves(pages, k))).toEqual([false, true, false, true, false, false, false, false, true, true]);
    // The first page has no page before it, and past the end there is none to keep anything for.
    expect([keepsShelves([served], 0), keepsShelves(pages, pages.length)]).toEqual([false, false]);
  });

  it("forgets the shelves and the card where the page stores them, in storage and in the cookie, once the page has loaded", async () => {
    const calls: string[] = [];
    const storage = new Map([[SHELVES_STORAGE, "title:out,actions:out"], ["dead-redux:view", "first"]]);
    vi.stubGlobal("localStorage", { removeItem: (key: string) => void storage.delete(key) });
    const page = {
      waitForLoadState: async (state: string) => void calls.push(`loaded ${state}`),
      evaluate: async <A,>(run: (arg: A) => void, arg: A) => (calls.push(`evaluate ${String(arg)}`), run(arg)),
      context: () => ({ clearCookies: async (filter: { name: string }) => void calls.push(`clear cookie ${filter.name}`) }),
    };
    await forgetShelves(page);
    expect(calls).toEqual(["loaded domcontentloaded", `evaluate ${SHELVES_STORAGE}`, `clear cookie ${SHELVES_COOKIE}`]);
    // The page's other keepings stay: the view, and with it every other key.
    expect([...storage]).toEqual([["dead-redux:view", "first"]]);
    expect([STORED, STORED_COOKIE]).toEqual([SHELVES_STORAGE, SHELVES_COOKIE]);
  });
});

describe("the HUD as the page marks it", () => {
  const home = readFileSync(join(__dirname, "../../src/components/world/WorldHome.tsx"), "utf8");
  const transport = readFileSync(join(__dirname, "../../src/components/player/Transport.tsx"), "utf8");

  it("is read by the marks the page writes: a phone's buttons and card as they stand with nothing stored and once opened, and a place the width will settle", () => {
    expect(SHOOT_SHELVES).toEqual([...SHELVES]);
    expect(PARTS.actions.folded).toBe(shelfAt("actions", placeOf("", "actions", true)));
    expect(PARTS.actions.open).toBe(shelfAt("actions", placeOf("actions:out", "actions", true)));
    expect(PARTS.card.folded).toBe(`[data-card='${cardPlace("", true, false)}']`);
    expect(PARTS.card.open).toBe(`[data-card='${cardPlace("card:out", true, false)}']`);
    expect(SHOOT_UNREAD).toBe(`[data-shelf='${placeOf("", "title", null)}'], [data-card='${cardPlace("", null, false)}']`);
    expect(SHOOT_UNREAD).toBe(UNREAD);
    expect([PARTS.actions.folded, PARTS.card.folded]).toEqual(["[data-shelf='in'] > [data-shelf-tab='actions']", "[data-card='in']"]);
    expect(HUD_MS).toBe(15_000);
  });

  it("writes those marks where the shoot looks for them: each shelf's place on the element its tab stands in, the card's on the plate, a ride on <main>, and the strip's control's name", () => {
    expect(home).toContain('<button type="button" data-action="shelf" data-shelf-tab={shelf} ');
    for (const [shelf, place] of [["title", "titlePlace"], ["actions", "actionsPlace"], ["player", 'settled ? "out" : playerPlace']]) {
      const at = home.indexOf(`<ShelfTab shelf="${shelf}"`);
      const holder = home.lastIndexOf(`data-shelf={${place}}`, at);
      expect(holder, shelf).toBeGreaterThan(0);
      // The tab is a child of the element that holds its place, in the markup: no element opened between them is left open.
      expect(home.slice(holder, at).split("<div").length, shelf).toBe(home.slice(holder, at).split("</div>").length);
    }
    expect(home).toContain('<div id={playable ? CARD_ID : undefined} data-card={playable && !settled ? card : undefined} ');
    expect(home).toContain('<main data-ride={riding ? (settled ? "settled" : "awake") : undefined} ');
    expect(PARTS.actions.held).toBe("main[data-ride]");
    expect(CARD).toBe("[data-action='card']");
    expect(transport).toContain('data-action="card"');
  });
});

describe("the stored shelves' page, as the server sends it", () => {
  const shoot = readFileSync(join(__dirname, "../../.github/screenshots/shoot.mjs"), "utf8");
  // The text the stored shelves' page looks for, by the devices that load it.
  const servedOf = (devices: string) => new RegExp(`devices: \\[${devices}\\],\\n    served: '([^']*)',`).exec(shoot)?.[1] ?? "none";
  const desktops = servedOf('"desktop", "desktop-reduced"'), phones = servedOf('"phone", "phone-360"');
  // The world's page as the server renders it for a request whose cookie holds `cookie`.
  const show = { date: "1986-07-04", venue: "Rich Stadium", location: "Buffalo, NY, USA", avgRating: 7.5, sourceCount: 1, hasSoundboard: true };
  const sent = (cookie: string | undefined) =>
    renderToStaticMarkup(
      createElement(WorldHome, {
        show, featuredDate: "2026-10-20", today: "2026-10-20", renderedAt: 0, pastPick: null, bestSource: null, isToday: true, tourName: null, testHooks: false,
        lookupFailed: false, shelves: shelvesFromCookie(cookie),
      }),
    );
  // What a screen stores once the first shelves page has pressed `presses` as the shoot presses them, through shelves.ts: a shelf's
  // tab, or "card", the strip's control, as the player's tab is reached.
  const leftBy = (narrow: boolean, presses: string[]) => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v) });
    vi.stubGlobal("document", Object.defineProperty(new EventTarget(), "cookie", { set: () => {} }));
    vi.stubGlobal("matchMedia", () => ({ matches: narrow }));
    for (const press of presses) {
      if (press === "card") choose("card", "out", cardPlace("", narrow, false));
      else {
        const shelf = press as (typeof SHELVES)[number], place = placeOf(storedShelves(), shelf, narrow, false, heldShelves());
        choose(shelf, placeNow(place) === "in" ? "out" : "in", placeOf("", shelf, narrow));
      }
    }
    return storedShelves();
  };
  afterEach(() => vi.unstubAllGlobals());

  it("holds the value each screen's first shelves page leaves, as the shoot looks for it", () => {
    expect(leftBy(false, ["title", "actions", "player"])).toBe("title,actions,player");
    expect(servedFailure(sent("title,actions,player"), desktops)).toBe(null);
    expect(leftBy(true, ["title", "actions", "title", "actions", "card", "player"])).toBe("player,card:out");
    expect(servedFailure(sent("player,card:out"), phones)).toBe(null);
  });

  it("fails a page sent with any other value: one more entry, one fewer, another first, or none", () => {
    for (const [cookie, wanted] of [["title,actions,player,card:out", desktops], ["title,actions", desktops], [undefined, desktops], ["player", phones], ["title:out,player,card:out", phones], ["player,card", phones]] as const) {
      expect(servedFailure(sent(cookie), wanted), `${cookie} for ${wanted}`).toBe(`the HTML arrived without ${wanted}`);
    }
  });

  it("is the check the shoot makes of a page that names its served text, and the run fails where it fails", () => {
    expect(shoot).toContain("const failure = servedFailure(await response.text(), served);");
    expect(shoot).toContain("if (failure) failures.push(`${device} ${path}: ${failure}`);");
  });
});

describe("the shoot's pages of the HUD", () => {
  const shoot = readFileSync(join(__dirname, "../../.github/screenshots/shoot.mjs"), "utf8");
  // What SHOOT_PLAN=1 prints: each page the shoot loads, by device and path, with the stills it takes and whether it loads as a first
  // visit does, with nothing stored for the shelves and the card.
  type Plan = { pages: { device: string; path: string; stills: string[]; fresh: boolean }[] };
  const plan = (() => {
    const env: NodeJS.ProcessEnv = { ...process.env, SHOOT_PLAN: "1" };
    for (const name of ["SHARD", "SITE_URL"]) delete env[name];
    const run = spawnSync(process.execPath, [".github/screenshots/shoot.mjs"], { cwd: join(__dirname, "../.."), env, encoding: "utf8" });
    if (run.status !== 0) throw new Error(run.stderr);
    return JSON.parse(run.stdout) as Plan;
  })();
  // The devices that take a still.
  const taking = (shot: string) => plan.pages.flatMap((page) => page.stills.filter((still) => still.endsWith(`-${shot}.png`)).map((still) => still.slice(0, -`-${shot}.png`.length)));

  it("shoots a phone's screen at rest, and its card opened and folded, on the two phones upright alone", () => {
    for (const shot of ["fixed-rest", "fixed-card-open", "fixed-card-shut"]) expect(taking(shot), shot).toEqual(["phone", "phone-360"]);
  });

  it("shoots a ride started by its key on the phone, the buttons kept out for it", () => {
    expect(taking("fixed-ride-key")).toEqual(["phone"]);
  });

  it("shoots the strip at its widest on the two phones upright: a title a character short of the longest, and a time with two-digit minutes either side", () => {
    expect(taking("2026-11-23-long-title")).toEqual(["phone", "phone-360"]);
    expect(shoot).toContain('{ path: "/2026-11-23?at=7&t=800", devices: ["phone", "phone-360"], shots: [], steps: [playStep("2026-11-23-long-title")] },');
  });

  it("loads each page as a first visit does, but the shelves' stored page and a page shot whole after another, so no page after the shelves' pages has their choices", () => {
    const devices = [...new Set(plan.pages.map((page) => page.device))];
    for (const device of devices) {
      const pages = plan.pages.filter((page) => page.device === device);
      expect(pages[0].fresh, device).toBe(true);
      // The page that checks the HTML for what the page before it left reads it.
      for (const page of pages.filter((page) => page.stills[0]?.endsWith("-fixed-shelves-stored.png"))) expect(page.fresh, device).toBe(false);
      const stored = pages.findIndex((page) => page.stills[0]?.endsWith("-fixed-shelves-stored.png"));
      if (stored >= 0) expect(pages.slice(stored + 1).filter((page) => !page.fresh), device).toEqual([]);
    }
    // The phone's pages after them, which had the title and the buttons a phone brought out there.
    const after = plan.pages.filter((page) => page.device === "phone").slice(plan.pages.filter((page) => page.device === "phone").findIndex((page) => page.stills[0] === "phone-fixed-shelves-stored.png") + 1);
    expect(after.flatMap((page) => page.stills)).toEqual(["phone-fixed-shelf-frame.png", "phone-fixed-shelf-frame-ride.png", "phone-fixed-shelf-frame-back.png", "phone-fixed-track-failed.png", "phone-fixed-track-retry.png"]);
    expect(after.every((page) => page.fresh)).toBe(true);
  });

  it("shoots the shelves put away and brought back on the desktops and the two phones, a phone's title and buttons brought out first", () => {
    for (const shot of ["fixed-shelf-title-away", "fixed-shelf-actions-away", "fixed-shelf-player-away", "fixed-shelves-stored", "fixed-shelf-title-back", "fixed-shelf-actions-back", "fixed-shelf-player-back"]) {
      expect(taking(shot), shot).toEqual(["desktop", "phone", "desktop-reduced", "phone-360"]);
    }
    for (const shot of ["fixed-shelf-title-out", "fixed-shelf-actions-out"]) expect(taking(shot), shot).toEqual(["phone", "phone-360"]);
  });

  it("checks the HTML of the shelves' stored page for exactly the value each screen left: a desktop's three shelves away, and a phone's player away with the card it was reached through", () => {
    // A phone's title and buttons, put away where a phone puts them, left no choice; the value ends where the attribute does.
    expect(shoot).toContain('    devices: ["desktop", "desktop-reduced"],\n    served: \'data-shelves="title,actions,player"\',\n    shots: ["fixed-shelves-stored"],');
    expect(shoot).toContain('    devices: ["phone", "phone-360"],\n    served: \'data-shelves="player,card:out"\',\n    shots: ["fixed-shelves-stored"],');
    expect(shoot.match(/served: '/g)).toHaveLength(2);
  });

  it("is what the shoot's steps, its recordings and its pages shot whole go by", () => {
    // A step reaches before its press, and before the check of the ride's look as the press is made.
    const reached = shoot.indexOf("if (step.reach) {\n          const reached = await reach(page, step.reach, selector);\n          if (reached.opened) opened.add(step.reach);\n          if (reached.failure) perFile.fail(`${device}-${step.shot}.png`, reached.failure);");
    expect(reached).toBeGreaterThanOrEqual(0);
    expect(reached).toBeGreaterThan(shoot.indexOf("${selector} absent, so the still was not taken"));
    expect(reached).toBeLessThan(shoot.indexOf("const pressedWrong = step.from ? await pressFailure(page, step.from) : null;"));
    // It folds back once its stills are taken, the later one too, and the page's steps fold back what is left.
    const folded = shoot.indexOf("for (const failure of await foldBack(page, opened, steps[n + 1]?.reach))");
    expect(folded).toBeGreaterThan(shoot.indexOf("if (routed) failures.push(`${laterFile}: ${routed}`);"));
    expect(folded).toBeLessThan(shoot.indexOf("      await hold.done();"));
    // What is left once the page's steps are done is folded where the next page reads what this one leaves.
    expect(shoot).toContain("      if (keepsShelves(pages, k + 1)) {\n        for (const failure of await foldBack(page, opened)) failures.push(`${device} ${path}, after its steps: ${failure}`);\n      }");
    // Before each page loads, the shelves and the card are forgotten, and with them what was opened, but where the page reads what
    // the page before it left.
    const forgot = shoot.indexOf("      const keeps = keepsShelves(pages, k);\n      if (k > 0 && !keeps) {\n        await forgetShelves(page);\n        opened.clear();\n      }");
    expect(forgot).toBeGreaterThan(shoot.indexOf("for (const [k, { path, shots, steps"));
    expect(forgot).toBeLessThan(shoot.indexOf("const response = await open(page, url);"));
    expect(shoot.match(/forgetShelves\(/g)).toHaveLength(1);
    // Such a page folds what the page before could not, once it has loaded and before it is shot whole or shot at all.
    const loaded = shoot.indexOf("if (keeps) for (const failure of await foldBack(page, opened)) failures.push(`${device} ${path}, as it loaded: ${failure}`);");
    expect(loaded).toBeGreaterThan(shoot.indexOf("const response = await open(page, url);"));
    expect(loaded).toBeLessThan(shoot.indexOf("if (whole) await showWhole(page, true, `${device} ${path}`);"));
    expect(loaded).toBeLessThan(shoot.indexOf("for (const [i, shot] of shots.entries()) {"));
    // The list of what was opened is the device's, as the page keeps the HUD from one load to the next where it reads it.
    expect(shoot.indexOf("const opened = new Set();")).toBeGreaterThan(shoot.indexOf("const page = await context.newPage();"));
    expect(shoot.indexOf("const opened = new Set();")).toBeLessThan(shoot.indexOf("for (const [k, { path, shots, steps"));
    // A recording reaches before its press.
    expect(shoot).toContain("if (click && part) {\n      const { failure } = await reach(page, part, click);\n      if (failure) failures.push(`${file}: ${failure}`);");
    expect(shoot.indexOf("const { failure } = await reach(page, part, click);")).toBeLessThan(shoot.indexOf("const pressed = await press(page, click, waitFor, file);"));
    // Pages shot whole put the HUD away, and settle where anything moved. Nothing hands it back: the page after them forgets it.
    expect(shoot).toContain(
      "  const hud = whole ? await hudAway(page) : { failures: [], moved: false };\n  for (const failure of hud.failures) failures.push(`${where}: ${failure}`);\n  if (first !== whole || hud.moved) await page.waitForTimeout(STEP_SETTLE_MS);\n};",
    );
  });

  it("is named by every press of a control on the card, wherever the page is shot, and by the player's shelf step", () => {
    // A step that is shot on a desktop alone today names it too: on a desktop it presses nothing, and a phone added to its page later
    // finds its control.
    const presses = [...shoot.matchAll(/(click|focus): "\[data-action='(details|prev|next|retry|seek)'\]"/g)];
    expect(presses.length).toBeGreaterThanOrEqual(5);
    for (const press of presses) expect(shoot.slice(press.index, press.index + 80), press[0]).toMatch(/^[^}]*reach: "card"/);
    expect(shoot).toContain('...(shelf === "player" ? { reach: "card" } : {}),');
  });
});
