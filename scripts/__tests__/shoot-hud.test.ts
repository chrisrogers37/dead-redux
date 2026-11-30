import { readFileSync } from "fs";
import { join } from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CARD, foldBack, hudNow, PARTS, reach, shelfAt, shelfTab } from "../../.github/screenshots/hud.mjs";

// The shoot's reach into a phone's folded HUD (.github/screenshots/hud.mjs), taken here with a stand-in for the page: a phone at rest
// has the title and the buttons away on their tabs and the player's card folded into its strip, and a step whose control is on one
// of those has it opened first, as a visitor opens it, and folded again once its stills are taken. The stand-in draws the HUD as
// WorldHome.tsx does: a shelf's controls are on the screen while it is out, the card's while it is open and the player is out, the
// strip's control while the player is out, and the player's tab while the card is open or the player is away.

type Place = "in" | "out";
type Hud = { title: Place; actions: Place; player: Place; card: Place | null };

const DETAILS = "[data-action='details']", RIDE = "[data-action='ride']", PLAY = "[data-action='play']";
// The ride's button as a recording waits for it, once the world is ready (recordings.mjs).
const ONCE_READY = `#world[data-world='ready'] ~ div ${RIDE}`;
const UNREAD = "[data-shelf='narrow-in'], [data-card='narrow-in']";

function standIn(hud: Hud, { deaf = false, ready = true } = {}) {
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
      if (deaf) return;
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
  it("folds the card again once the step is done, and leaves it open while the next step reaches into it too", async () => {
    const hud = phoneAtRest(), page = standIn(hud), opened = new Set<string>();
    if ((await reach(page, "card", DETAILS, 50)).opened) opened.add("card");
    expect(await foldBack(page, opened, "card", 50)).toEqual([]);
    expect([hud.card, [...opened]]).toEqual(["out", ["card"]]);
    expect(await foldBack(page, opened, undefined, 50)).toEqual([]);
    expect([hud.card, [...opened]]).toEqual(["in", []]);
    expect(clicks(page)).toEqual([CARD, CARD]);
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

  it("drops a part the page no longer marks open, as a settled ride's page has no shelves, and fails one pressed that never folded", async () => {
    const opened = new Set(["card"]);
    expect(await foldBack(standIn({ ...phoneAtRest(), card: null }), opened, undefined, 50)).toEqual([]);
    expect([...opened]).toEqual([]);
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

  const shoot = readFileSync(join(__dirname, "../../.github/screenshots/shoot.mjs"), "utf8");

  it("is named by every press of a control on the card, wherever the page is shot, and by the player's shelf step", () => {
    // A step that is shot on a desktop alone today names it too: on a desktop it presses nothing, and a phone added to its page later
    // finds its control.
    const presses = [...shoot.matchAll(/(click|focus): "\[data-action='(details|prev|next|retry|seek)'\]"/g)];
    expect(presses.length).toBeGreaterThanOrEqual(5);
    for (const press of presses) expect(shoot.slice(press.index, press.index + 80), press[0]).toMatch(/^[^}]*reach: "card"/);
    expect(shoot).toContain('...(shelf === "player" ? { reach: "card" } : {}),');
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
    expect(shoot).toContain("for (const failure of await foldBack(page, opened)) failures.push(`${device} ${path}, after its steps: ${failure}`);");
    // The list of what was opened is the device's, as the page keeps the HUD from one load to the next.
    expect(shoot.indexOf("const opened = new Set();")).toBeGreaterThan(shoot.indexOf("const page = await context.newPage();"));
    expect(shoot.indexOf("const opened = new Set();")).toBeLessThan(shoot.indexOf("for (const [k, { path, shots, steps"));
    // A recording reaches before its press.
    expect(shoot).toContain("if (click && part) {\n      const { failure } = await reach(page, part, click);\n      if (failure) failures.push(`${file}: ${failure}`);");
    expect(shoot.indexOf("const { failure } = await reach(page, part, click);")).toBeLessThan(shoot.indexOf("const pressed = await press(page, click, waitFor, file);"));
    // Pages shot whole reach the player's tab through the card, and hand back the HUD as the run found them.
    expect(shoot).toContain('const { failure } = await reach(page, "card", shelfTab(shelf));');
    expect(shoot).toContain("if (whole) handBack ??= now;");
    expect(shoot).toContain('const want = whole ? SHELVES.map(() => "in") : SHELVES.map((_, k) => handBack?.shelves[k] ?? "out");');
  });
});
