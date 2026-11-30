/**
 * The HUD's three shelves: the show's title (top left), the page's buttons (top right) and the now-plate's stack (bottom right). A tab
 * beside each puts it away past its edge of the screen and brings it back, so the world can be seen whole. On a phone the now-plate
 * itself folds too: its card, the track line, the skips, Details and the seek slider, folds into a strip of one line, play, the song
 * and the time, which a control of its own opens again (Transport.tsx).
 */
export const SHELVES = ["title", "actions", "player"] as const;
export type Shelf = (typeof SHELVES)[number];
/** What the stored value keeps a choice for: the three shelves, and the now-plate's card. */
export const PARTS = [...SHELVES, "card"] as const;
export type Part = (typeof PARTS)[number];
/** A choice the visitor made: a shelf put away, or the card folded into its strip ("in"); a shelf brought out, or the card opened ("out"). */
export type Choice = "in" | "out";
/**
 * Where a part stands on the page: "in" or "out", or "narrow-in" while the page cannot know how wide its screen is (the server's
 * render, and the page's until it hydrates): in on a phone, out on anything wider. The stylesheet settles that one by the width.
 */
export type Place = Choice | "narrow-in";

/** The shelves a phone puts away until the visitor brings them out: the title and the buttons. A phone folds the card too (cardPlace). */
export const NARROW_AWAY: readonly Shelf[] = ["title", "actions"];
/** A phone's screen, as the HUD's stylesheet has it (Tailwind's max-sm): under 40rem wide. */
export const NARROW = "(width < 40rem)";

/**
 * localStorage key of the visitor's choices: one entry for each part they have moved, in PARTS' order, joined by commas. A part's bare
 * name says it is in (a shelf put away, the card folded), its name with ":out" that it is out (a shelf brought out, the card open), and
 * a part with no entry stands where its screen puts it (placeOf, cardPlace). So "out by choice" is said, and differs from "out because
 * nothing is stored". A value stored before there were choices to bring out named the shelves put away and nothing else, and reads
 * the same now: each name it holds is put away, and the shelves it leaves out have no choice made.
 */
export const SHELVES_STORAGE = "dead-redux:shelves";
/**
 * The cookie that carries the same string to the server, which renders each part where the visitor left it. Storage alone is read
 * only once the page's script runs, so a shelf put away would load out and then slide off.
 */
export const SHELVES_COOKIE = "dead-redux-shelves";
/** How long the cookie lasts, in seconds: a year. */
const COOKIE_MAX_AGE = 365 * 24 * 60 * 60;
/** Fired on document when a part moves; the storage event reaches only other tabs. */
const SHELVES_EVENT = "dead-redux:shelves-change";
/** The suffix of an entry that brings its part out. */
const OUT = ":out";

/** The choice a stored value makes for each part it names; anything else in it is dropped, and of two entries for one part the later stands. */
function choices(value: string | null): Map<Part, Choice> {
  const made = new Map<Part, Choice>();
  for (const entry of (value ?? "").split(",")) {
    const out = entry.endsWith(OUT);
    const part = PARTS.find((p) => p === (out ? entry.slice(0, -OUT.length) : entry));
    if (part) made.set(part, out ? "out" : "in");
  }
  return made;
}

/** Choices as the stored string: each part's entry in PARTS' order, and "" where none is made. */
function written(made: Map<Part, Choice>): string {
  return PARTS.filter((part) => made.has(part)).map((part) => (made.get(part) === "out" ? `${part}${OUT}` : part)).join(",");
}

/** A stored value as the page reads it: the choices it makes, written again in PARTS' order, each part once, and nothing else. */
export function parseShelves(value: string | null): string {
  return written(choices(value));
}

/**
 * The choices a request's cookie makes, for the server's render: parseShelves' string, so whatever a visitor writes in the cookie, only
 * the four names and their ":out" reach the markup.
 */
export function shelvesFromCookie(value: string | undefined): string {
  return parseShelves(value ?? null);
}

/** The choice `stored` (parseShelves' string) makes for a part, or null where it makes none. */
export function choiceOf(stored: string, part: Part): Choice | null {
  return choices(stored).get(part) ?? null;
}

/**
 * `stored` with a part's choice made (`choice`: "in" for a shelf away or the card folded, "out" for one brought out or the card open)
 * or forgotten (null), and the other parts' choices as they were.
 */
export function withChoice(stored: string, part: Part, choice: Choice | null): string {
  const made = choices(stored);
  if (choice) made.set(part, choice);
  else made.delete(part);
  return written(made);
}

/**
 * Where a shelf stands: as the visitor chose, and else out, but for the title and the buttons on a phone (`narrow`), which stand away
 * until the visitor brings them out, unless `keepOut` says the page needs them out: in the still, which has no world to give the
 * screen to; for the title while the chip under it names the new day; and for the buttons while the visitor rides, since the ride's
 * sleep timer and Leave stand under them. While the page keeps a shelf out, a press this page holds for it (`held`, heldShelves)
 * stands over what is stored. Where the width is not known yet (`narrow` null), a shelf a phone puts away is "narrow-in", which the
 * stylesheet puts away on a phone and leaves out wider.
 */
export function placeOf(stored: string, shelf: Shelf, narrow: boolean | null, keepOut = false, held = ""): Place {
  const choice = (keepOut ? choiceOf(held, shelf) : null) ?? choiceOf(stored, shelf);
  if (choice) return choice;
  if (keepOut || !NARROW_AWAY.includes(shelf)) return "out";
  return narrow === null ? "narrow-in" : narrow ? "in" : "out";
}

/**
 * Where the now-plate's card stands: folded into its strip on a phone until the visitor opens it, and as they left it after that;
 * open on a wider screen, which has no strip, and in the still (`still`), which keeps the whole card. "narrow-in" while the width is
 * not known yet, unless the visitor left it open.
 */
export function cardPlace(stored: string, narrow: boolean | null, still: boolean): Place {
  if (still || narrow === false || choiceOf(stored, "card") === "out") return "out";
  return narrow ? "in" : "narrow-in";
}

/** Where a place stands on this screen now: "narrow-in" is in on a phone and out on anything wider. */
export function placeNow(place: Place): Choice {
  return place === "narrow-in" ? (narrowNow() ? "in" : "out") : place;
}

/**
 * The choices this page made and could not store, where this browser's storage refuses a write (site data blocked): kept here for
 * the page's life, so a press still moves its part, and null once a write goes through or another tab stores a choice.
 */
let unsaved: string | null = null;

/** What storage holds: no choice where nothing is stored, and none whenever storage cannot be read. */
function inStorage(): string {
  try {
    return parseShelves(localStorage.getItem(SHELVES_STORAGE));
  } catch {
    return "";
  }
}

/**
 * The visitor's choices: what storage holds, or the ones this page could not store. None by default. A string, so
 * useSyncExternalStore can compare it.
 */
export function storedShelves(): string {
  return unsaved ?? inStorage();
}

/** Writes the cookie to match `stored`, on every path, for a year; with no choice made it is cleared. */
function writeCookie(stored: string): void {
  try {
    document.cookie = `${SHELVES_COOKIE}=${stored}; path=/; max-age=${stored ? COOKIE_MAX_AGE : 0}; SameSite=Lax`;
  } catch {
    // cookies unavailable: the server renders each part where the screen puts it, and the page moves the stored ones once it has loaded
  }
}

/**
 * Makes a part's choice, or forgets it (null), and tells this tab's listeners. Storage is what this browser goes by, and the cookie is
 * written to match what it holds, so where storage cannot be written the cookie names no choice either: the page keeps the choices
 * itself until it is left (`unsaved`), and the next load stands each part where its screen puts it.
 */
export function setChoice(part: Part, choice: Choice | null): void {
  const next = withChoice(storedShelves(), part, choice);
  try {
    localStorage.setItem(SHELVES_STORAGE, next);
    unsaved = null;
  } catch {
    unsaved = next;
  }
  writeCookie(inStorage());
  document.dispatchEvent(new Event(SHELVES_EVENT));
}

/**
 * The presses this page made while it kept a part out for a while (a ride, the new day's chip) that took the part to the place its
 * screen gives it with nothing stored: none is stored, so none outlives the keep-out or reaches another width, and each is held here
 * so the part stays where the visitor put it until the keep-out ends (letGo). Written as the stored value is; "" holds none.
 */
let holding = "";

/** The presses this page holds while it keeps a part out (`holding`), for placeOf; a string, so useSyncExternalStore can compare it. */
export function heldShelves(): string {
  return holding;
}

/**
 * A press on a part's control: the part goes `to` the place the visitor chose. `plain` is the place the screen gives the part with
 * nothing stored (placeOf's or cardPlace's for ""), and `kept` the place the page gives it now, which differs while the page keeps it
 * out for a while (a ride's buttons, the title under the new day's chip). A press away from both is stored. One back at either
 * forgets the part's choice, so each width keeps its own default: a phone visitor who brings the title out and puts it away again
 * leaves a desktop's title out, and one who puts the title away and brings it back on a phone on its side, which has a desktop's
 * screen, leaves it away upright. While a keep-out lasts, then, nothing is stored: a press back at `plain`, as the buttons folded
 * mid-ride, is held for the page until the keep-out ends (letGo), and one back where the keep-out puts the part lets that go.
 */
export function choose(part: Part, to: Choice, plain: Place, kept: Place = plain): void {
  const atPlain = to === placeNow(plain), atKept = to === placeNow(kept);
  holding = withChoice(holding, part, atPlain && !atKept ? to : null);
  setChoice(part, atPlain || atKept ? null : to);
}

/** Once the page no longer keeps a part out, lets go the press it held for it (choose), and tells the listeners where one was held. */
export function letGo(part: Part): void {
  if (choiceOf(holding, part) === null) return;
  holding = withChoice(holding, part, null);
  document.dispatchEvent(new Event(SHELVES_EVENT));
}

/**
 * Once the page has hydrated: where the choices stored here differ from `sent`, the ones the request's cookie made and the server
 * rendered, the stored ones stand (useSyncExternalStore has drawn them by then) and the cookie is rewritten to match, so the next
 * load's HTML is right. That is a visitor whose cookie was cleared, or who moved a shelf before there was a cookie. While any choice
 * is stored the cookie is written again on every load, which keeps it a year from the last visit, or a week where the browser caps a
 * script's cookie at that (Safari): it would otherwise be dropped a week after the last press on a tab, however often the visitor came.
 */
export function matchShelvesCookie(sent: string): void {
  const stored = inStorage();
  if (stored !== sent || stored) writeCookie(stored);
}

/**
 * Subscribes to the parts' moves, from this tab or another, for useSyncExternalStore. Another tab's move is in storage, which then
 * stands over any choice this page could not store: a storage event for the choices' key, or for storage cleared (a null key). One
 * for any other key is not the parts'.
 */
export function subscribeShelves(onChange: () => void): () => void {
  const fromStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== SHELVES_STORAGE) return;
    unsaved = null;
    onChange();
  };
  window.addEventListener("storage", fromStorage);
  document.addEventListener(SHELVES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", fromStorage);
    document.removeEventListener(SHELVES_EVENT, onChange);
  };
}

/**
 * Once a part has folded away, as a shelf does where its screen puts it away (a phone on its side turned upright, or a ride over on a
 * phone) and the card into its strip: focus on a control the fold hid would fall to the page's body, so it moves to the part's own
 * control (`control`, a selector), the shelf's tab or the strip's control, which brings the part back. The part is the element
 * `regionId` names. Focus anywhere else, on that control, or on one the fold leaves on the screen (`stays`, by data-action: the
 * strip's play disc), stays where it is. So does focus where that control is not drawn: not on the page, as the strip's is not in a
 * settled ride, or not rendered (checkVisibility), as it is not on a wider screen. Run as the fold is drawn into the page and before
 * the browser paints it, while the hidden control still has focus.
 */
export function refocusFolded(regionId: string, control: string, stays: readonly string[] = []): void {
  const region = document.getElementById(regionId);
  const to = document.querySelector<HTMLElement>(control);
  const active = document.activeElement as HTMLElement | null;
  if (!region || !to || !active || active === to || !region.contains(active) || stays.includes(active.dataset.action ?? "")) return;
  if (to.checkVisibility?.() === false) return;
  to.focus({ preventScroll: true });
}

/** Whether the screen is a phone's (NARROW); false where the browser cannot say. */
export function narrowNow(): boolean {
  return typeof matchMedia === "function" && matchMedia(NARROW).matches;
}

/** Subscribes to the screen's crossing NARROW, as a phone turned on its side does, for useSyncExternalStore. */
export function subscribeNarrow(onChange: () => void): () => void {
  if (typeof matchMedia !== "function") return () => {};
  const query = matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
