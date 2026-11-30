import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShowSummary, Source } from "../types";

// Where the page puts its shelves and the now-plate's card once it has hydrated (src/components/world/WorldHome.tsx), on a phone, on
// a desktop and in the still, and what its tabs and the card's control store when pressed (shelves.ts). Node has no page to draw on,
// so WorldHome is called as the function it is, with React's hooks played by stand-ins: a state is its first value, an effect is
// dropped, and a store reads what the browser would once the page has hydrated, from stand-ins for storage, the screen's width and
// the world's container. The ride and the next show's hook are stand-ins too. What comes back is the page's tree of elements, whose
// props the tests read.

const stand = vi.hoisted(() => ({
  ride: { riding: false, settled: false, sleepEndsAt: null as number | null },
  next: null as unknown,
  narrow: true,
  world: "ready",
  stored: new Map<string, string>(),
}));

vi.mock("react", async (original) => ({
  ...(await original<object>()),
  useState: (first: unknown) => [typeof first === "function" ? (first as () => unknown)() : first, () => {}],
  useEffect: () => {},
  useMemo: (make: () => unknown) => make(),
  useRef: (current: unknown) => ({ current }),
  useEffectEvent: (handler: unknown) => handler,
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));
vi.mock("../../components/world/ride", async (original) => ({
  ...(await original<object>()),
  createRide: () => ({ state: () => stand.ride, subscribe: () => () => {}, start: () => () => {}, toggle() {}, leave() {}, pressSleep() {}, arrive() {}, refocus() {} }),
}));
vi.mock("../../components/world/NextShow", async (original) => ({ ...(await original<object>()), useNextShow: () => stand.next }));

const { WorldHome } = await import("../../components/world/WorldHome");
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
  Object.assign(stand, { ride: { riding: false, settled: false, sleepEndsAt: null }, next: null, narrow: true, world: "ready" });
  cookies = [];
  const doc = Object.assign(new EventTarget(), { getElementById: (id: string) => (id === "world" ? { dataset: { world: stand.world, tier: "phone" } } : null) });
  vi.stubGlobal("document", Object.defineProperty(doc, "cookie", { set: (value: string) => void cookies.push(value) }));
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { search: "" } }));
  vi.stubGlobal("localStorage", { getItem: (k: string) => stand.stored.get(k) ?? null, setItem: (k: string, v: string) => void stand.stored.set(k, v) });
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(width < 40rem)" && stand.narrow, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// The page as this browser draws it, with `stored` the visitor's choices: each shelf's place, the plate's mark of its card, what the
// player is told of the card, and the tabs.
function page(stored = stand.stored.get("dead-redux:shelves") ?? "", { recording = true } = {}) {
  stand.stored.set("dead-redux:shelves", stored);
  const nodes = all(WorldHome({
    show, featuredDate: "2026-10-20", today: "2026-10-20", renderedAt: 0, pastPick: null, bestSource: recording ? source : null, isToday: true, tourName: null,
    testHooks: false, lookupFailed: false, shelves: "",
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

  it("marks no card on a settled ride's plate, nor on a page without a player", () => {
    stand.ride = { riding: true, settled: true, sleepEndsAt: null };
    expect(page("").plate?.props["data-card"]).toBeUndefined();
    stand.ride = { riding: false, settled: false, sleepEndsAt: null };
    const none = page("", { recording: false });
    expect(none.plate).toBeUndefined();
    expect(none.card).toBe(null);
  });
});

describe("the tabs and the card's control, pressed", () => {
  it("bring a top shelf out on a phone and keep it out on the next load, and put it away again by the same tab", () => {
    page("");
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title:out");
    expect(cookies.at(-1)).toMatch(/^dead-redux-shelves=title:out; /);
    expect(page().shelves).toEqual(["out", "in", "out"]);
    page().press("actions");
    expect(page().shelves).toEqual(["out", "out", "out"]);
    page().press("title");
    expect(stand.stored.get("dead-redux:shelves")).toBe("title,actions:out");
    expect(page().shelves).toEqual(["in", "out", "out"]);
  });

  it("put a shelf away on a desktop, as before, and bring it back as a choice", () => {
    stand.narrow = false;
    page("");
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("actions");
    expect(page().shelves).toEqual(["out", "in", "out"]);
    page().press("actions");
    expect(stand.stored.get("dead-redux:shelves")).toBe("actions:out");
  });

  it("open the card from its strip and fold it again by the one control, the choice kept for the next load and marked on <main> for the world", () => {
    page("");
    page().card!.onCard(true);
    expect(stand.stored.get("dead-redux:shelves")).toBe("card:out");
    const open = page();
    expect([open.plate?.props["data-card"], open.card?.open, open.main.props["data-shelves"]]).toEqual(["out", true, "card:out"]);
    open.card!.onCard(false);
    const folded = page();
    expect([folded.plate?.props["data-card"], folded.card?.open, folded.main.props["data-shelves"]]).toEqual(["in", false, "card"]);
  });
});
