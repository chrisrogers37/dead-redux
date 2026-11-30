import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShowSummary, Source } from "../types";

// Where the page puts its shelves and the now-plate's card once it has hydrated (src/components/world/WorldHome.tsx), on a phone, on
// a desktop and in the still, and what its tabs and the card's control store when pressed (shelves.ts). Node has no page to draw on,
// so WorldHome is called as the function it is, with React's hooks played by stand-ins: a state is its first value, an effect is
// kept to be run by hand, and a store reads what the browser would once the page has hydrated, from stand-ins for storage, the screen's width and
// the world's container. The ride and the next show's hook are stand-ins too. What comes back is the page's tree of elements, whose
// props the tests read.

const stand = vi.hoisted(() => ({
  ride: { riding: false, settled: false, sleepEndsAt: null as number | null },
  next: null as unknown,
  narrow: true,
  world: "ready",
  stored: new Map<string, string>(),
  layout: [] as { run: () => unknown; deps?: unknown[] }[],
  effects: [] as { run: () => unknown; deps?: unknown[] }[],
  // The server's render, before hydration: each store reads its server's value.
  server: false,
}));

vi.mock("react", async (original) => ({
  ...(await original<object>()),
  useState: (first: unknown) => [typeof first === "function" ? (first as () => unknown)() : first, () => {}],
  useEffect: (run: () => unknown, deps?: unknown[]) => {
    stand.effects.push({ run, deps });
  },
  useLayoutEffect: (run: () => unknown, deps?: unknown[]) => {
    stand.layout.push({ run, deps });
  },
  useMemo: (make: () => unknown) => make(),
  useRef: (current: unknown) => ({ current }),
  useEffectEvent: (handler: unknown) => handler,
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown, server?: () => unknown) => (stand.server && server ? server() : read()),
}));
vi.mock("../../components/world/ride", async (original) => ({
  ...(await original<object>()),
  createRide: () => ({ state: () => stand.ride, subscribe: () => () => {}, start: () => () => {}, toggle() {}, leave() {}, pressSleep() {}, arrive() {}, refocus() {} }),
}));
vi.mock("../../components/world/NextShow", async (original) => ({ ...(await original<object>()), useNextShow: () => stand.next }));

const { WorldHome } = await import("../../components/world/WorldHome");
const { letGo, PARTS } = await import("../../components/world/shelves");
const { CARD_ID } = await import("../../components/player/Transport");

const show: ShowSummary = { date: "1986-07-04", venue: "Rich Stadium", location: "Buffalo, NY, USA", avgRating: 7.5, sourceCount: 1, hasSoundboard: true };
const source = {
  id: 1, uuid: "u", upstreamIdentifier: "gd1986-07-04.sbd.test", isSoundboard: true, isRemaster: false, avgRating: 7.5, avgRatingWeighted: 7.5, duration: 98, numReviews: 9, flacType: "",
  description: null, taperNotes: null, source: null, taper: null, lineage: null, transferrer: null, unlabeled: false,
  sets: [{ name: "Set 1", tracks: [{ title: "Tuning", duration: 98, trackPosition: 1, mp3Url: "https://archive.org/t.mp3", flacUrl: null }] }],
} satisfies Source;

type Node = ReactElement<Record<string, unknown>> & { type: unknown };
function all(node: unknown, found: Node[] = []): Node[] {
  if (Array.isArray(node)) node.forEach((child) => all(child, found));
  else if (node && typeof node === "object" && "props" in node) {
    found.push(node as Node);
    all((node as Node).props.children, found);
  }
  return found;
}
const named = (name: string) => (node: Node) => typeof node.type === "function" && (node.type as { name: string }).name === name;

let cookies: string[];
beforeEach(() => {
  stand.stored.clear();
  stand.layout = [];
  stand.server = false;
  Object.assign(stand, { ride: { riding: false, settled: false, sleepEndsAt: null }, next: null, narrow: true, world: "ready" });
  cookies = [];
  const doc = Object.assign(new EventTarget(), { getElementById: (id: string) => (id === "world" ? { dataset: { world: stand.world, tier: "phone" } } : null) });
  vi.stubGlobal("document", Object.defineProperty(doc, "cookie", { set: (value: string) => void cookies.push(value) }));
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { search: "" } }));
  vi.stubGlobal("localStorage", { getItem: (k: string) => stand.stored.get(k) ?? null, setItem: (k: string, v: string) => void stand.stored.set(k, v) });
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(width < 40rem)" && stand.narrow, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  // What a page held while it kept a shelf out is the module's, so each test starts with none.
  for (const part of PARTS) letGo(part);
  vi.unstubAllGlobals();
});

// The page as this browser draws it, with `stored` the visitor's choices: each shelf's place, the plate's mark of its card, what the
// player is told of the card, and the tabs.
// `recording` is the show's: a recording to play, none (or none found, `lookupFailed`), or one whose sets hold no track.
function page(stored = stand.stored.get("dead-redux:shelves") ?? "", { recording = true as boolean | "empty", lookupFailed = false, home = WorldHome } = {}) {
  stand.stored.set("dead-redux:shelves", stored);
  stand.layout = [];
  stand.effects = [];
  const nodes = all(home({
    show, featuredDate: "2026-10-20", today: "2026-10-20", renderedAt: 0, pastPick: null, bestSource: recording === "empty" ? { ...source, sets: [] } : recording ? source : null,
    isToday: true, tourName: null, testHooks: false, lookupFailed, shelves: "",
  }));
  const shelf = (is: (node: Node) => boolean) => nodes.find((node) => node.props["data-shelf"] !== undefined && is(node))?.props["data-shelf"];
  const tabs = Object.fromEntries(nodes.filter(named("ShelfTab")).map((tab) => [tab.props.shelf as string, tab]));
  const player = nodes.find(named("Player"));
  return {
    shelves: [
      shelf((node) => node.props["data-hud"] === "top" && node.props["data-side"] === "left"),
      shelf((node) => node.props["data-hud"] === "top" && node.props["data-side"] === "right"),
      shelf((node) => node.props["data-hud"] === undefined),
    ],
    plate: nodes.find((node) => node.props.id === CARD_ID),
    card: player ? { open: player.props.cardOpen, onCard: player.props.onCard as (open: boolean) => void } : null,
    tabs,
    // A press on a shelf's tab, as the tab draws its button.
    press: (name: string) => ((tabs[name].type as (props: unknown) => Node)(tabs[name].props).props.onClick as () => void)(),
    main: nodes[0],
    // The page's layout effects, as it handed them to React, and the one that lets go a press held while a shelf was kept out, by
    // what it depends on: whether the title and the buttons are kept out.
    layout: stand.layout,
    letGo: () => {
      const found = stand.effects.filter((effect) => effect.deps?.length === 2 && effect.deps.every((dep) => typeof dep === "boolean"));
      expect(found).toHaveLength(1);
      return found[0];
    },
  };
}

describe("the phone's screen at rest", () => {
  it("has the title and the buttons away on their tabs, the player out, and its card folded into the strip, with no tab for it", () => {
    const at = page("");
    expect(at.shelves).toEqual(["in", "in", "out"]);
    expect(at.plate?.props["data-card"]).toBe("in");
    expect(at.card?.open).toBe(false);
    expect(at.tabs.player.props.className).toBe("max-sm:hidden");
    expect([at.tabs.title.props.place, at.tabs.actions.props.place]).toEqual(["in", "in"]);
  });

  it("keeps a value stored before: the title it put away stays away, and so do the buttons, which it said nothing of", () => {
    expect(page("title").shelves).toEqual(["in", "in", "out"]);
    expect(page("title,actions").shelves).toEqual(["in", "in", "out"]);
  });

  it("brings back the player that a value stored before put away, its tab with it, whatever the card", () => {
    const at = page("player");
    expect(at.shelves).toEqual(["in", "in", "in"]);
    expect(at.tabs.player.props.className).toBe("");
  });

  it("shows the whole card, and the player's tab beside it as a desktop has it, once the visitor has opened it", () => {
    const at = page("card:out");
    expect(at.plate?.props["data-card"]).toBe("out");
    expect(at.card?.open).toBe(true);
    expect(at.tabs.player.props.className).toBe("");
  });

  it("shows the player's tab wherever there is no strip to stand for it: a page with no recording, none found, or one with no track to play", () => {
    for (const [what, options] of [
      ["no recording", { recording: false }],
      ["none found", { recording: false, lookupFailed: true }],
      ["no track", { recording: "empty" as const }],
    ] as const) {
      const at = page("", options);
      expect(at.card, what).toBe(null);
      expect(at.tabs.player.props.className, what).toBe("");
      expect(at.shelves, what).toEqual(["in", "in", "out"]);
    }
  });

  it("keeps the buttons out while the visitor rides, so the ride's sleep timer and Leave are on the screen, unless the visitor put them away", () => {
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    const riding = page("");
    expect(riding.shelves).toEqual(["in", "out", "out"]);
    expect(riding.tabs.actions.props.place).toBe("out");
    // A press is held to the phone's own place for them, and the ride's for now.
    expect([riding.tabs.actions.props.plain, riding.tabs.actions.props.kept]).toEqual(["in", "out"]);
    expect(all(riding.main).some(named("RideRow"))).toBe(true);
    expect(page("actions").shelves).toEqual(["in", "in", "out"]);
    // Once the ride is over, the phone puts them away again.
    stand.ride = { riding: false, settled: false, sleepEndsAt: null };
    expect(page("").shelves).toEqual(["in", "in", "out"]);
  });

  it("keeps the title out while its chip names the new day, but not where the visitor put it away", () => {
    stand.next = { kind: "day", href: "/", line: "A new show is up for January 1.", carryOver: () => {} };
    expect(page("").shelves).toEqual(["out", "in", "out"]);
    expect(page("title").shelves).toEqual(["in", "in", "out"]);
    stand.next = { kind: "past", href: "/2026-10-19", line: "A past show", carryOver: () => {} };
    expect(page("").shelves).toEqual(["in", "in", "out"]);
  });
});

describe("the desktop's screen and the still", () => {
  it("has a desktop as before, every shelf out and the whole card, whatever the card's choice, with the player's tab beside it", () => {
    stand.narrow = false;
    for (const stored of ["", "card", "card:out"]) {
      const at = page(stored);
      expect(at.shelves, stored).toEqual(["out", "out", "out"]);
      expect(at.plate?.props["data-card"], stored).toBe("out");
      expect(at.card?.open, stored).toBe(true);
      expect(at.tabs.player.props.className, stored).toBe("");
    }
    expect(page("title,player").shelves).toEqual(["in", "out", "in"]);
  });

  it("has the still keep its look on a phone: the shelves out unless put away, and the whole card with no control to fold it", () => {
    stand.world = "fallback";
    const at = page("");
    expect(at.shelves).toEqual(["out", "out", "out"]);
    expect(at.plate?.props["data-card"]).toBe("out");
    expect(at.card?.open).toBe(null);
    expect(page("title,card").shelves).toEqual(["in", "out", "out"]);
    expect(page("title,card").plate?.props["data-card"]).toBe("out");
  });

  it("shows the player's tab in the still, which keeps the whole card, and on a phone on its side, which has a desktop's", () => {
    stand.world = "fallback";
    expect(page("").tabs.player.props.className).toBe("");
    stand.world = "ready";
    stand.narrow = false;
    expect(page("").tabs.player.props.className).toBe("");
  });

  it("marks no card on a settled ride's plate, nor on a page without a player, and gives a settled ride no shelf's tab", () => {
    stand.ride = { riding: true, settled: true, sleepEndsAt: null };
    expect(page("").plate?.props["data-card"]).toBeUndefined();
    expect(page("").tabs).toEqual({});
    stand.ride = { riding: false, settled: false, sleepEndsAt: null };
    const none = page("", { recording: false });
    expect(none.plate).toBeUndefined();
    expect(none.card).toBe(null);
  });
});

describe("the tabs and the card's control, pressed", () => {
  it("bring a top shelf out on a phone and keep it out on the next load, and put it away again by the same tab, which forgets the choice", () => {
    page("");
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title:out");
    expect(cookies.at(-1)).toMatch(/^dead-redux-shelves=title:out; /);
    expect(page().shelves).toEqual(["out", "in", "out"]);
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title:out,actions:out");
    expect(page().shelves).toEqual(["out", "out", "out"]);
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("actions:out");
    expect(page().shelves).toEqual(["in", "out", "out"]);
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    // The round trip on a phone leaves a desktop's screen as it was: every shelf out.
    stand.narrow = false;
    expect(page().shelves).toEqual(["out", "out", "out"]);
  });

  it("put a shelf away on a desktop, as before, and bring it back, which forgets the choice and leaves a phone's screen as it was", () => {
    stand.narrow = false;
    page("");
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("actions");
    expect(page().shelves).toEqual(["out", "in", "out"]);
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    page().press("player");
    expect(stand.stored.get("dead-redux:shelves")).toBe("player");
    page().press("player");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    stand.narrow = true;
    expect(page().shelves).toEqual(["in", "in", "out"]);
  });

  it("keep a choice made on one screen for the other where it is not that screen's own: a desktop's title put away is away on a phone, and brought back there it is forgotten", () => {
    stand.narrow = false;
    page("");
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title");
    stand.narrow = true;
    expect(page().shelves).toEqual(["in", "in", "out"]);
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title:out");
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
  });

  it("put the buttons away on a phone during a ride for the ride alone: away while it lasts, nothing stored, and a desktop's own place after it", () => {
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    page("");
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    expect(page().shelves).toEqual(["in", "in", "out"]);
    // The ride over, they are where a phone puts them with nothing stored, and a desktop has them out.
    stand.ride = { riding: false, settled: false, sleepEndsAt: null };
    const over = page();
    expect(over.shelves).toEqual(["in", "in", "out"]);
    over.letGo().run();
    stand.narrow = false;
    expect(page().shelves).toEqual(["out", "out", "out"]);
    // The next ride brings them out again: the press was the last ride's.
    stand.narrow = true;
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    expect(page().shelves).toEqual(["in", "out", "out"]);
  });

  it("bring the buttons back during the ride with nothing stored, and keep the press held only while the ride lasts", () => {
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    page("").press("actions");
    page().press("actions");
    expect([stand.stored.get("dead-redux:shelves"), page().shelves]).toEqual(["", ["in", "out", "out"]]);
    // Held through the ride, a press is let go only once it ends: while it lasts, the page's effect leaves it.
    page().press("actions");
    page().letGo().run();
    expect(page().shelves).toEqual(["in", "in", "out"]);
  });

  it("store a desktop's press that puts the buttons away during a ride, which is away from a desktop's own place", () => {
    stand.narrow = false;
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    page("").press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("actions");
  });

  it("put the player away on a phone by its tab beside the open card as a choice, and forget it once it is brought back", () => {
    page("card:out").press("player");
    expect(stand.stored.get("dead-redux:shelves")).toBe("player,card:out");
    expect(page().shelves).toEqual(["in", "in", "in"]);
    page().press("player");
    expect(stand.stored.get("dead-redux:shelves")).toBe("card:out");
  });

  it("put the title away on a phone under the new day's chip for the chip alone: away while it shows, nothing stored, and a desktop's own place after it", () => {
    stand.next = { kind: "day", href: "/", line: "A new show is up for January 1.", carryOver: () => {} };
    page("");
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    expect(page().shelves).toEqual(["in", "in", "out"]);
    page().press("title");
    expect([stand.stored.get("dead-redux:shelves"), page().shelves]).toEqual(["", ["out", "in", "out"]]);
    page().press("title");
    // Without the chip, as the next page has it, the title is where a phone puts it with nothing stored, and a desktop has it out.
    stand.next = null;
    const after = page();
    expect(after.shelves).toEqual(["in", "in", "out"]);
    after.letGo().run();
    stand.narrow = false;
    expect(page().shelves).toEqual(["out", "out", "out"]);
    // The next chip brings it out again: the press was the last chip's.
    stand.narrow = true;
    stand.next = { kind: "day", href: "/", line: "A new show is up for January 2.", carryOver: () => {} };
    expect(page().shelves).toEqual(["out", "in", "out"]);
  });

  it("store a press that puts the title or the buttons away in the still, where out is their own place on every screen", () => {
    stand.world = "fallback";
    page("").press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title");
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title,actions");
    expect(page().shelves).toEqual(["in", "in", "out"]);
    page().press("title");
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
  });

  it("open the card from its strip and fold it again by the one control, the open card kept for the next load and marked on <main> for the world, and the folded one forgotten", () => {
    page("");
    page().card!.onCard(true);
    expect(stand.stored.get("dead-redux:shelves")).toBe("card:out");
    const open = page();
    expect([open.plate?.props["data-card"], open.card?.open, open.main.props["data-shelves"]]).toEqual(["out", true, "card:out"]);
    open.card!.onCard(false);
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    const folded = page();
    expect([folded.plate?.props["data-card"], folded.card?.open, folded.main.props["data-shelves"]]).toEqual(["in", false, undefined]);
  });

  it("store nothing for the card on a desktop, whose card is always whole, so a phone's stays folded", () => {
    stand.narrow = false;
    page("").card!.onCard(true);
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
    page("card").card!.onCard(true);
    expect(stand.stored.get("dead-redux:shelves")).toBe("");
  });
});

describe("where storage refuses a write", () => {
  it("still moves each part a press moves, for the page's life", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    // The page keeps the choices it could not store in shelves.ts, so it is loaded afresh.
    vi.resetModules();
    const { WorldHome: home } = await import("../../components/world/WorldHome");
    page("", { home }).press("title");
    expect(page("", { home }).shelves).toEqual(["out", "in", "out"]);
    page("", { home }).card!.onCard(true);
    const open = page("", { home });
    expect([open.shelves, open.plate?.props["data-card"], open.main.props["data-shelves"]]).toEqual([["out", "in", "out"], "out", "title:out,card:out"]);
    open.press("title");
    expect(page("", { home }).shelves).toEqual(["in", "in", "out"]);
    expect(new Set(cookies)).toEqual(new Set(["dead-redux-shelves=; path=/; max-age=0; SameSite=Lax"]));
  });
});

describe("focus, as a part folds away", () => {
  // The parts as the page has them, each with what is on it: the shelves' bodies with a control each, the plate with the play disc,
  // the strip's control and a control the fold hides; the tabs; and the control with focus. The strip's control is on the player's
  // shelf, so its body holds it too, and the past pick's link, above the plate.
  type El = { name: string; dataset: Record<string, string>; focus: () => void };
  const focused: string[] = [];
  let active: El | null = null;
  const el = (name: string, action = ""): El => {
    const made: El = { name, dataset: action ? { action } : {}, focus: () => {
      focused.push(name);
      active = made;
    } };
    return made;
  };
  const controls = {
    share: el("share", "share"), title: el("venue"), next: el("next", "next"), play: el("play", "play"), card: el("card", "card"),
    titleTab: el("title tab", "shelf"), actionsTab: el("actions tab", "shelf"), playerTab: el("player tab", "shelf"), pick: el("past pick", "play-next"),
  };
  const regions: Record<string, El[]> = {
    "shelf-title": [controls.title], "shelf-actions": [controls.share], "shelf-player": [controls.pick, controls.next, controls.play, controls.card], [CARD_ID]: [controls.next, controls.play, controls.card],
  };
  const tabs: Record<string, El> = { '[data-shelf-tab="title"]': controls.titleTab, '[data-shelf-tab="actions"]': controls.actionsTab, '[data-shelf-tab="player"]': controls.playerTab, '[data-action="card"]': controls.card };
  // Runs the page's layout effects with focus on `from`, and says where focus went. `absent` names the parts and controls the page
  // does not draw.
  const run = (at: ReturnType<typeof page>, from: El, absent: string[] = []) => {
    focused.length = 0;
    active = from;
    vi.stubGlobal("document", {
      getElementById: (id: string) => (regions[id] && !absent.includes(id) ? { contains: (child: unknown) => regions[id].includes(child as El) } : null),
      querySelector: (selector: string) => (absent.includes(selector) ? null : tabs[selector] ?? null),
      get activeElement() {
        return active;
      },
    });
    for (const effect of at.layout) effect.run();
    return [...focused];
  };

  it("runs as any part's place changes", () => {
    expect(page("").layout.map((effect) => effect.deps)).toEqual([["in", "in", "out", "in"]]);
    stand.narrow = false;
    expect(page("").layout.map((effect) => effect.deps)).toEqual([["out", "out", "out", "out"]]);
  });

  it("leaves every part alone before the page has hydrated, where its place waits on the width", () => {
    stand.server = true;
    const unread = page("");
    expect(unread.layout.map((effect) => effect.deps)).toEqual([["narrow-in", "narrow-in", "out", "narrow-in"]]);
    for (const from of [controls.title, controls.share, controls.next]) expect(run(unread, from), from.name).toEqual([]);
  });

  it("stays on a control of the player's shelf off the card as the card folds, as the past pick's link above it", () => {
    stand.next = { kind: "past", href: "/2026-10-19", line: "A past show", carryOver: () => {} };
    expect(run(page(""), controls.pick)).toEqual([]);
  });

  it("never moves to the strip's control in a settled ride, which draws no strip, no control and no shelves, though the card's place is folded", () => {
    stand.ride = { riding: true, settled: true, sleepEndsAt: null };
    const settled = page("");
    expect(settled.layout.map((effect) => effect.deps)).toEqual([["in", "out", "out", "in"]]);
    const undrawn = ['[data-action="card"]', "shelf-title", "shelf-actions", "shelf-player", '[data-shelf-tab="title"]', '[data-shelf-tab="actions"]', '[data-shelf-tab="player"]'];
    expect(run(settled, controls.next, undrawn)).toEqual([]);
    expect(run(settled, controls.play, undrawn)).toEqual([]);
  });

  it("moves from a control on the card that the fold hides to the strip's control, and stays on the play disc", () => {
    expect(run(page(""), controls.next)).toEqual(["card"]);
    expect(run(page(""), controls.play)).toEqual([]);
    expect(run(page("card:out"), controls.next)).toEqual([]);
  });

  it("moves from a control on a shelf put away to the shelf's tab, as a phone turned upright puts away the title and the buttons", () => {
    expect(run(page(""), controls.title)).toEqual(["title tab"]);
    expect(run(page(""), controls.share)).toEqual(["actions tab"]);
    // A desktop has them out, and a phone the visitor brought them out on: focus stays.
    expect(run(page("title:out,actions:out"), controls.share)).toEqual([]);
    stand.narrow = false;
    expect(run(page(""), controls.title)).toEqual([]);
  });

  it("moves to the buttons' tab as a ride ends on a phone and the buttons fold, and stays while the ride keeps them out", () => {
    stand.ride = { riding: true, settled: false, sleepEndsAt: null };
    expect(run(page(""), controls.share)).toEqual([]);
    stand.ride = { riding: false, settled: false, sleepEndsAt: null };
    expect(run(page(""), controls.share)).toEqual(["actions tab"]);
  });

  it("moves from the player's shelf put away to its tab, and not to the strip's control, which is hidden with it", () => {
    expect(run(page("player"), controls.card)).toEqual(["player tab"]);
    expect(run(page("player"), controls.next)).toEqual(["player tab"]);
  });
});
