import { readFileSync } from "fs";
import { join } from "path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cardPlace, choiceOf, choose, heldShelves, letGo, matchShelvesCookie, NARROW, NARROW_AWAY, narrowNow, parseShelves, PARTS, placeNow, placeOf, refocusFolded, setChoice, SHELVES,
  SHELVES_COOKIE, shelvesFromCookie, storedShelves, subscribeNarrow, subscribeShelves, withChoice,
} from "../../components/world/shelves";
import { WorldHome } from "../../components/world/WorldHome";
import type { ShowSummary, Source } from "../types";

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

describe("withChoice", () => {
  it("puts one part in or brings it out, by a choice it writes down either way, and leaves the others' choices as they were", () => {
    expect(withChoice("", "player", "in")).toBe("player");
    expect(withChoice("player", "title", "in")).toBe("title,player");
    expect(withChoice("title,player", "title", "out")).toBe("title:out,player");
    expect(withChoice("player", "player", "in")).toBe("player");
    expect(withChoice("", "actions", "out")).toBe("actions:out");
    expect(withChoice("actions:out", "card", "out")).toBe("actions:out,card:out");
    expect(withChoice("actions:out,card:out", "card", "in")).toBe("actions:out,card");
  });

  it("forgets one part's choice, and only that part's, for none", () => {
    expect(withChoice("title:out,player,card:out", "player", null)).toBe("title:out,card:out");
    expect(withChoice("title:out,card:out", "card", null)).toBe("title:out");
    expect(withChoice("title:out", "title", null)).toBe("");
    expect(withChoice("", "actions", null)).toBe("");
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

  it("puts a press the page holds over what is stored while the page keeps the shelf out, and nowhere else", () => {
    expect(placeOf("title:out", "title", true, true, "title")).toBe("in");
    expect(placeOf("title:out", "title", true, false, "title")).toBe("out");
    expect(placeOf("", "actions", true, true, "actions")).toBe("in");
    expect(placeOf("", "actions", false, false, "actions")).toBe("out");
    expect(placeOf("", "actions", true, true, "title")).toBe("out");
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

  it("starts with no choice made, remembers each move, a move out as much as one away, forgets one where told, and tells this tab's listeners of each", () => {
    const heard = vi.fn();
    const stop = subscribeShelves(heard);
    expect(storedShelves()).toBe("");
    setChoice("player", "in");
    setChoice("title", "out");
    expect(storedShelves()).toBe("title:out,player");
    expect(stored.get("dead-redux:shelves")).toBe("title:out,player");
    setChoice("player", "out");
    setChoice("card", "out");
    expect(storedShelves()).toBe("title:out,player:out,card:out");
    setChoice("player", null);
    expect(storedShelves()).toBe("title:out,card:out");
    expect(heard).toHaveBeenCalledTimes(5);
    stop();
    setChoice("title", "in");
    expect(heard).toHaveBeenCalledTimes(5);
  });

  it("writes a cookie that carries the choices, for a year on every path, and clears it only where no choice is stored", () => {
    expect(SHELVES_COOKIE).toBe("dead-redux-shelves");
    setChoice("player", "in");
    setChoice("title", "out");
    setChoice("player", "out");
    expect(cookies).toEqual([cookieFor("player"), cookieFor("title:out,player"), cookieFor("title:out,player:out")]);
    // Each cookie's value, as a request carries it back, makes to the server the choices storage held when it was written.
    const value = (cookie: string) => cookie.slice(cookie.indexOf("=") + 1, cookie.indexOf(";"));
    expect(cookies.map((cookie) => shelvesFromCookie(value(cookie)))).toEqual(["player", "title:out,player", "title:out,player:out"]);
    setChoice("title", null);
    setChoice("player", null);
    expect(cookies.slice(-2)).toEqual([cookieFor("player:out"), CLEARED]);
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

  // A storage event as another tab's write fires it: for `key`, or for storage cleared (null).
  const storageEvent = (key: string | null) => Object.assign(new Event("storage"), { key });

  it("hears another tab's move through the storage event for the choices' key, or for storage cleared, and not for another key", () => {
    const heard = vi.fn();
    subscribeShelves(heard);
    window.dispatchEvent(storageEvent("dead-redux:shelves"));
    window.dispatchEvent(storageEvent(null));
    expect(heard).toHaveBeenCalledTimes(2);
    window.dispatchEvent(storageEvent("dead-redux:position"));
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("still moves the part and tells the listeners where the cookie cannot be written", () => {
    vi.stubGlobal("document", Object.defineProperty(new EventTarget(), "cookie", { set: () => { throw new Error("blocked"); } }));
    const heard = vi.fn();
    subscribeShelves(heard);
    expect(() => setChoice("player", "in")).not.toThrow();
    expect(storedShelves()).toBe("player");
    expect(heard).toHaveBeenCalledTimes(1);
    expect(() => matchShelvesCookie("")).not.toThrow();
  });

  describe("where storage refuses a write", () => {
    // The page keeps the choices it could not store for its life (shelves.ts `unsaved`), so each test loads the module afresh.
    const fresh = async () => {
      vi.resetModules();
      return import("../../components/world/shelves");
    };
    const BLOCKED = () => {
      throw new Error("blocked");
    };

    it("keeps each press in the page where storage can be neither read nor written, so the part moves, the next press finds it moved, and the listeners hear each", async () => {
      vi.stubGlobal("localStorage", { getItem: BLOCKED, setItem: BLOCKED });
      const shelves = await fresh();
      const heard = vi.fn();
      shelves.subscribeShelves(heard);
      expect(shelves.storedShelves()).toBe("");
      expect(() => shelves.setChoice("title", "out")).not.toThrow();
      expect(shelves.storedShelves()).toBe("title:out");
      shelves.setChoice("card", "out");
      expect(shelves.storedShelves()).toBe("title:out,card:out");
      shelves.setChoice("title", null);
      expect(shelves.storedShelves()).toBe("card:out");
      expect(heard).toHaveBeenCalledTimes(3);
    });

    it("makes no choice in the cookie, as the next load will make none, and clears a cookie that still makes one", async () => {
      vi.stubGlobal("localStorage", { getItem: BLOCKED, setItem: BLOCKED });
      const shelves = await fresh();
      shelves.setChoice("title", "in");
      expect(cookies).toEqual([CLEARED]);
      shelves.matchShelvesCookie("title");
      expect(cookies).toEqual([CLEARED, CLEARED]);
    });

    it("builds on what storage holds where it can be read and not written, and writes the cookie to what storage holds", async () => {
      stored.set("dead-redux:shelves", "player");
      vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: BLOCKED });
      const shelves = await fresh();
      shelves.setChoice("title", "out");
      expect(shelves.storedShelves()).toBe("title:out,player");
      expect(stored.get("dead-redux:shelves")).toBe("player");
      expect(cookies).toEqual([cookieFor("player")]);
    });

    it("goes by storage again once a write goes through, with the choices kept in the page written into it", async () => {
      let refuse = true;
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => stored.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (refuse) throw new Error("full");
          stored.set(k, v);
        },
      });
      const shelves = await fresh();
      shelves.setChoice("title", "out");
      refuse = false;
      shelves.setChoice("actions", "out");
      expect(stored.get("dead-redux:shelves")).toBe("title:out,actions:out");
      stored.set("dead-redux:shelves", "player");
      expect(shelves.storedShelves()).toBe("player");
    });

    it("goes by storage again once another tab stores a choice", async () => {
      let refuse = true;
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => stored.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (refuse) throw new Error("full");
          stored.set(k, v);
        },
      });
      const shelves = await fresh();
      const heard = vi.fn();
      shelves.subscribeShelves(heard);
      shelves.setChoice("title", "out");
      expect(shelves.storedShelves()).toBe("title:out");
      // Another tab's write of something else leaves the page's choices standing.
      window.dispatchEvent(Object.assign(new Event("storage"), { key: "dead-redux:position" }));
      expect(shelves.storedShelves()).toBe("title:out");
      refuse = false;
      stored.set("dead-redux:shelves", "actions");
      window.dispatchEvent(Object.assign(new Event("storage"), { key: "dead-redux:shelves" }));
      expect(shelves.storedShelves()).toBe("actions");
      expect(heard).toHaveBeenCalledTimes(2);
      // And so does storage cleared.
      refuse = true;
      shelves.setChoice("card", "out");
      expect(shelves.storedShelves()).toBe("actions,card:out");
      stored.clear();
      window.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
      expect(shelves.storedShelves()).toBe("");
    });

    it("keeps a choice forgotten in the page where storage still holds it and will not take the change", async () => {
      stored.set("dead-redux:shelves", "title");
      vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: BLOCKED });
      const shelves = await fresh();
      shelves.setChoice("title", null);
      expect(shelves.storedShelves()).toBe("");
      expect(stored.get("dead-redux:shelves")).toBe("title");
    });
  });

  describe("a press", () => {
    let phone = true;
    beforeEach(() => {
      phone = true;
      vi.stubGlobal("matchMedia", () => ({ matches: phone }));
    });
    afterEach(() => {
      for (const part of PARTS) letGo(part);
    });
    // A press on a tab as the page makes it on this screen: the shelf goes to its other place, held to the screen's place with nothing
    // stored, and to the page's while it keeps the shelf out for now (`keepOut`, WorldHome.tsx ShelfTab). Returns where it stands then.
    const at = (shelf: (typeof SHELVES)[number], keepOut = false) => placeOf(storedShelves(), shelf, phone, keepOut, heldShelves());
    const tab = (shelf: (typeof SHELVES)[number], keepOut = false) => {
      choose(shelf, placeNow(at(shelf, keepOut)) === "in" ? "out" : "in", placeOf("", shelf, phone), placeOf("", shelf, phone, keepOut));
      return at(shelf, keepOut);
    };
    // A press on the strip's control or the card's: open or fold (WorldHome.tsx onCard).
    const card = (open: boolean) => {
      choose("card", open ? "out" : "in", cardPlace("", phone, false));
      return cardPlace(storedShelves(), phone, false);
    };

    it("reads a place left to the screen's width as the screen stands now", () => {
      expect(placeNow("narrow-in")).toBe("in");
      phone = false;
      expect(placeNow("narrow-in")).toBe("out");
      expect(placeNow("in")).toBe("in");
      expect(placeNow("out")).toBe("out");
    });

    it("keeps a press away from where the screen puts a part, and forgets the choice of one that takes it back there", () => {
      choose("title", "out", "in");
      expect(storedShelves()).toBe("title:out");
      choose("title", "in", "in");
      expect(storedShelves()).toBe("");
      choose("actions", "in", "out");
      choose("card", "out", "in");
      expect(storedShelves()).toBe("actions,card:out");
      choose("card", "in", "in");
      expect(storedShelves()).toBe("actions");
      // A default left to the width is the screen's now: in on a phone, out wider.
      choose("title", "in", "narrow-in");
      expect(storedShelves()).toBe("actions");
      phone = false;
      choose("title", "out", "narrow-in");
      expect(storedShelves()).toBe("actions");
      choose("title", "in", "narrow-in");
      expect(storedShelves()).toBe("title,actions");
    });

    it("on a phone, brings the title and the buttons out and puts them away again, and leaves nothing stored that would put them away on a desktop", () => {
      expect([tab("title"), tab("actions")]).toEqual(["out", "out"]);
      expect(storedShelves()).toBe("title:out,actions:out");
      expect([tab("title"), tab("actions")]).toEqual(["in", "in"]);
      expect(storedShelves()).toBe("");
      phone = false;
      expect(SHELVES.map((shelf) => placeOf(storedShelves(), shelf, phone))).toEqual(["out", "out", "out"]);
    });

    it("on a desktop, puts each shelf away and brings it back, and leaves nothing stored that would bring a phone's title or buttons out", () => {
      phone = false;
      expect(SHELVES.map((shelf) => tab(shelf))).toEqual(["in", "in", "in"]);
      expect(storedShelves()).toBe("title,actions,player");
      expect(SHELVES.map((shelf) => tab(shelf))).toEqual(["out", "out", "out"]);
      expect(storedShelves()).toBe("");
      phone = true;
      expect(SHELVES.map((shelf) => placeOf(storedShelves(), shelf, phone))).toEqual(["in", "in", "out"]);
    });

    it("keeps a choice made on one screen on the other where it differs from that screen's place: a phone's title brought out is out on a desktop, which is its place there, and a desktop's player put away is away on a phone", () => {
      tab("title");
      phone = false;
      tab("player");
      expect(storedShelves()).toBe("title:out,player");
      phone = true;
      expect(SHELVES.map((shelf) => placeOf(storedShelves(), shelf, phone))).toEqual(["out", "in", "in"]);
      // Put away on the phone, where that is its place, the title's choice is forgotten, and the desktop has its title out.
      tab("title");
      expect(storedShelves()).toBe("player");
    });

    it("opens a phone's card and folds it again with nothing left stored, and stores nothing for a desktop, whose card is always whole", () => {
      expect(card(true)).toBe("out");
      expect(storedShelves()).toBe("card:out");
      expect(card(false)).toBe("in");
      expect(storedShelves()).toBe("");
      phone = false;
      expect(card(true)).toBe("out");
      expect(storedShelves()).toBe("");
    });

    it("holds a phone's press that puts a shelf back where the phone puts it while the page keeps it out, stores none, and lets it go once the keep-out ends", () => {
      expect(tab("actions", true)).toBe("in");
      expect([storedShelves(), heldShelves()]).toEqual(["", "actions"]);
      // Over: the shelf is where a phone puts it with nothing stored, and a desktop has it out, its own place.
      expect(at("actions")).toBe("in");
      phone = false;
      expect(at("actions")).toBe("out");
      phone = true;
      letGo("actions");
      expect([heldShelves(), at("actions", true)]).toEqual(["", "out"]);
    });

    it("stores nothing for a press back where the page keeps the shelf out, and lets a held press go", () => {
      tab("title", true);
      expect(tab("title", true)).toBe("out");
      expect([storedShelves(), heldShelves()]).toEqual(["", ""]);
      // A press there forgets what was stored for the shelf, as a press back at the screen's place does.
      setChoice("title", "in");
      expect(at("title", true)).toBe("in");
      expect(tab("title", true)).toBe("out");
      expect([storedShelves(), heldShelves()]).toEqual(["", ""]);
    });

    it("stores a desktop's press that puts a shelf away while the page keeps it out, where out is a desktop's own place", () => {
      phone = false;
      expect(tab("actions", true)).toBe("in");
      expect([storedShelves(), heldShelves()]).toEqual(["actions", ""]);
      expect(tab("actions", true)).toBe("out");
      expect(storedShelves()).toBe("");
    });

    it("holds nothing for a press made before the page knows the width, whose places wait on it alike", () => {
      choose("title", "in", "narrow-in", "narrow-in");
      expect([storedShelves(), heldShelves()]).toEqual(["", ""]);
      choose("title", "out", "narrow-in", "narrow-in");
      expect([storedShelves(), heldShelves()]).toEqual(["title:out", ""]);
    });

    it("reads a plain place that waits on the width as the screen stands, under a keep-out too: a phone's fold under the chip is held", () => {
      choose("title", "in", "narrow-in", "out");
      expect([storedShelves(), heldShelves()]).toEqual(["", "title"]);
      letGo("title");
      phone = false;
      choose("title", "in", "narrow-in", "out");
      expect([storedShelves(), heldShelves()]).toEqual(["title", ""]);
    });

    it("lets go only the part it names, and tells the listeners only where it held one", () => {
      const heard = vi.fn();
      subscribeShelves(heard);
      tab("title", true);
      tab("actions", true);
      expect(heldShelves()).toBe("title,actions");
      heard.mockClear();
      letGo("player");
      expect(heard).not.toHaveBeenCalled();
      letGo("title");
      expect([heldShelves(), heard.mock.calls.length]).toEqual(["actions", 1]);
    });
  });
});

describe("refocusFolded", () => {
  // A stand-in for a part that has folded, the now-plate, and what may have focus: its own control (the strip's), the play disc the
  // fold leaves beside it, a control the fold hides, and one off the plate.
  const control = { dataset: { action: "card" }, focus: vi.fn() };
  const play = { dataset: { action: "play" }, focus: vi.fn() };
  const hidden = { dataset: { action: "next" }, focus: vi.fn() };
  const bare = { dataset: {}, focus: vi.fn() };
  const outside = { dataset: { action: "share" }, focus: vi.fn() };
  const plate = { contains: (el: unknown) => el === control || el === play || el === hidden || el === bare };
  const focusOn = (active: unknown, { region = plate as unknown, to = control as unknown, stays = ["play"] } = {}) => {
    control.focus.mockClear();
    vi.stubGlobal("document", {
      getElementById: (id: string) => (id === "now-plate" ? region : null),
      querySelector: (selector: string) => (selector === "[data-action='card']" ? to : null),
      activeElement: active,
    });
    refocusFolded("now-plate", "[data-action='card']", stays);
    return control.focus.mock.calls;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("moves focus from a control the fold hides to the part's own control, without scrolling to it", () => {
    expect(focusOn(hidden)).toEqual([[{ preventScroll: true }]]);
    expect(focusOn(bare)).toHaveLength(1);
  });

  it("leaves focus on a control the fold leaves on the screen, on the part's own control, off the part, or where there is none", () => {
    expect(focusOn(play)).toEqual([]);
    expect(focusOn(control)).toEqual([]);
    expect(focusOn(outside)).toEqual([]);
    expect(focusOn(null)).toEqual([]);
    // With nothing named to stay, the play disc is a control the fold hides like any other.
    expect(focusOn(play, { stays: [] })).toHaveLength(1);
  });

  it("does nothing where there is no part, or no control of its own on the page, or one the browser does not render", () => {
    expect(focusOn(hidden, { region: null })).toEqual([]);
    expect(focusOn(hidden, { to: null })).toEqual([]);
    const unrendered = { ...control, checkVisibility: () => false };
    expect(focusOn(hidden, { to: unrendered })).toEqual([]);
    expect(focusOn(hidden, { to: { ...control, checkVisibility: () => true } })).toHaveLength(1);
  });
});

describe("the page the server sends", () => {
  const show: ShowSummary = { date: "1977-05-08", venue: "Barton Hall, Cornell University", location: "Ithaca, NY, USA", avgRating: 9, sourceCount: 1, hasSoundboard: true };
  // A recording of one song, for a day with a player.
  const source = {
    id: 1, uuid: "u", upstreamIdentifier: "gd1977-05-08.sbd.test", isSoundboard: true, isRemaster: false, avgRating: 9, avgRatingWeighted: 9, duration: 98, numReviews: 9, flacType: "",
    description: null, taperNotes: null, source: null, taper: null, lineage: null, transferrer: null, unlabeled: false,
    sets: [{ name: "Set 1", tracks: [{ title: "Tuning", duration: 98, trackPosition: 1, mp3Url: "https://archive.org/t.mp3", flacUrl: null }] }],
  } satisfies Source;
  // The world's page as the server renders it for a request whose cookie holds `cookie`, on a day without a recording, or with one.
  const page = (cookie: string | undefined, recording = false) =>
    renderToStaticMarkup(
      createElement(WorldHome, {
        show, featuredDate: "2026-02-16", today: "2026-02-16", renderedAt: 0, pastPick: null, bestSource: recording ? source : null, isToday: true, tourName: null,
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
    // The buttons wait on the width, so the server cannot say whether they are out, and their tab says nothing of it.
    expect(SHELVES.map((shelf) => /aria-expanded="(\w+)"/.exec(tab(html, shelf))?.[1])).toEqual(["false", undefined, "false"]);
    expect(shelves(page("title:out,actions:out"))).toEqual(["out", "out", "out"]);
  });

  it("leaves the top shelves to the stylesheet for a request without the cookie, or with one that makes no choice: away on a phone, out wider, and drawn as out, with their tabs saying nothing of a state the server cannot know", () => {
    for (const cookie of [undefined, "", "sidebar"]) {
      const html = page(cookie);
      expect(shelves(html)).toEqual(["narrow-in", "narrow-in", "out"]);
      expect(SHELVES.map((shelf) => /aria-expanded="(\w+)"/.exec(tab(html, shelf))?.[1])).toEqual([undefined, undefined, "true"]);
      expect(html).not.toContain("data-shelves");
    }
  });

  it("leaves the card to the stylesheet too, with the strip's control saying it is shut, which is so wherever it is drawn: a phone draws the card folded, and a wider screen does not draw the control", () => {
    const html = page(undefined, true);
    expect(html).toMatch(/<div id="now-plate" data-card="narrow-in" class="plate /);
    const control = /<button[^>]* data-action="card"[^>]*>/.exec(html)?.[0] ?? "";
    expect(control).toContain('aria-expanded="false"');
    expect(control).toMatch(/class="[^"]*\bsm:hidden\b/);
    // Beside the strip, a phone draws no tab for the player; a wider screen does.
    expect(tab(html, "player")).toMatch(/class="[^"]*\bmax-sm:hidden\b/);
    // Opened by the visitor, the card is whole on every screen, its control says so, and the player's tab stands beside it.
    const open = page("card:out", true);
    expect(open).toMatch(/<div id="now-plate" data-card="out" class="plate /);
    expect(/<button[^>]* data-action="card"[^>]*>/.exec(open)?.[0]).toContain('aria-expanded="true"');
    expect(tab(open, "player")).not.toContain("max-sm:hidden");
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
    // The strip is one row: the play disc, the song and the time, and the card's control, on the plate's padding.
    expect(rule(strip, FOLDED)).toBe("display: flex; align-items: center; gap: 12px; padding: 8px;");
    expect(rule(strip, `${FOLDED} > :is(.card-line, .card-failed, .seek)`)).toBe("display: none;");
    expect(rule(strip, `${FOLDED} > .card-row`)).toBe("display: contents;");
    expect(rule(strip, `${FOLDED} > .card-row > :not([data-action="play"], .strip-time, .card-toggle)`)).toBe("display: none;");
    // On one line: the play disc first and fixed, then the title, which takes what is left and gives way to an ellipsis, as far as it
    // must, then the time or its sentence, whole on one line however long, and never cut, then the card's control.
    expect(rule(strip, `${FOLDED} [data-action="play"]`)).toBe("order: 1; flex: none;");
    expect(rule(strip, `${FOLDED} > .card-title`)).toBe("order: 2; flex: 1 1 auto; min-width: 0; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;");
    expect(rule(strip, `${FOLDED} .strip-time`)).toBe("display: block; order: 3; flex: none; white-space: nowrap;");
    expect(rule(strip, `${FOLDED} .card-toggle`)).toBe("order: 4; margin-left: 0;");
    // The strip's time shows only in the strip, and the card's control turns its chevron down once the card is open.
    expect(rule(css, ".strip-time")).toBe("display: none;");
    expect(rule(css, '.card-toggle[aria-expanded="true"] svg')).toBe("transform: rotate(180deg);");
    // Every rule of the strip is in that block, and each is for a card folded or waiting on the width alike.
    expect(css.split("data-card=").length - 1).toBe(strip.split("data-card=").length - 1);
    const rules = strip.split("\n").map((line) => line.trim()).filter(Boolean);
    expect(rules.length).toBeGreaterThan(5);
    for (const line of rules) expect(line.startsWith(`${FOLDED} `), line).toBe(true);
  });
});
