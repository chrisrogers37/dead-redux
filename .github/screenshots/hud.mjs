// The HUD's shelves and the now-plate's card, as the shoot finds them and moves them (src/components/world/WorldHome.tsx and
// shelves.ts). A phone at rest has the title's shelf and the page's buttons away on their tabs, and the player's card folded into its
// strip: the play disc, the song and the time, with the rest of the card hidden and the player's own tab with it. A step whose
// control is on one of those names the part it is in (`reach`, "actions" or "card"), and where the control is not on the screen the
// shoot opens that part first, as a visitor does, by the buttons' tab or the strip's control. What the shoot opened stays on its list
// until it is folded again, once the step's stills are taken, so the next step finds the phone's screen at rest: a part folded back
// to where the screen puts it forgets the choice the opening made (shelves.ts choose). The buttons stay out while the visitor rides,
// as the page keeps them. Each page then loads as on a first visit, with nothing stored for the shelves or the card (forgetShelves),
// but one that reads what the page before it left (keepsShelves). A desktop, a TV, a phone on its side and the still have nothing
// folded, and nothing is pressed for them. scripts/__tests__/shoot-hud.test.ts takes these with a stand-in for the page.

/** The HUD's shelves, by their tabs' names (shelves.ts). */
export const SHELVES = ["title", "actions", "player"];

/** A shelf's tab, and the tab of a shelf the page marks away ("in") or back on the screen ("out"). */
export const shelfTab = (shelf) => `[data-shelf-tab='${shelf}']`;
export const shelfAt = (shelf, state) => `[data-shelf='${state}'] > ${shelfTab(shelf)}`;

/** The strip's control, which opens the card and folds it again. */
export const CARD = "[data-action='card']";

/**
 * The parts a step may reach into: each one's control, and the page's marks of it folded and open. The buttons have a mark, too, of
 * the page keeping them out (`held`): a ride, under whose buttons the ride's own stand on a phone.
 */
export const PARTS = {
  actions: { control: shelfTab("actions"), folded: shelfAt("actions", "in"), open: shelfAt("actions", "out"), held: "main[data-ride]" },
  card: { control: CARD, folded: "[data-card='in']", open: "[data-card='out']" },
};

/**
 * What the server sends for a phone's shelves and card that nobody has moved, before the page's script has read the screen's width:
 * the stylesheet draws them folded on a narrow screen and open on a wide one, and once the page has hydrated it marks each as one or
 * the other. The shoot reads the HUD once that is done.
 */
export const UNREAD = "[data-shelf='narrow-in'], [data-card='narrow-in']";

/** Where the page stores the shelves and the card: its storage's key and its cookie's name (shelves.ts). */
export const STORED = "dead-redux:shelves";
export const STORED_COOKIE = "dead-redux-shelves";

/**
 * Whether the page at `k` of a device's list loads with what the page before it left of the shelves and the card: one that checks
 * the HTML the server sends for it (`served`), and one shot whole after another, which finds the HUD put away already. Every other
 * page, and the first, loads as on a first visit, with nothing stored. Past the list's end there is no page to keep anything for.
 */
export function keepsShelves(pages, k) {
  return k > 0 && k < pages.length && (Boolean(pages[k].served) || Boolean(pages[k].whole && pages[k - 1].whole));
}

/**
 * Forgets what the page has stored of the shelves and the card, in storage and in the cookie, so that the next page loads as on a
 * first visit. The page is on the site, as every page the shoot loads is.
 */
export async function forgetShelves(page) {
  // A page a step navigated, as by the new day's link, is read once it has loaded.
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate((key) => localStorage.removeItem(key), STORED);
  await page.context().clearCookies({ name: STORED_COOKIE });
}

/** How long the page gets to hydrate, and a part to open or fold once its control is pressed, in ms. */
export const HUD_MS = 15_000;

const hydrated = (page, ms) => page.waitForSelector(UNREAD, { state: "detached", timeout: ms }).catch(() => {});

/**
 * Opens the part `name` for a step whose control (`control`, a selector) is not on the screen, where the page has that part folded:
 * a press on the part's control, then the page's mark of it open. Returns whether it was pressed (`opened`), and a failure's line
 * where the part never opened, or null. A control on the screen already, or a part that is not folded, is left as it is.
 */
export async function reach(page, name, control, ms = HUD_MS) {
  const part = PARTS[name];
  await hydrated(page, ms);
  if (await page.locator(control).first().isVisible()) return { opened: false, failure: null };
  if ((await page.locator(part.folded).count()) === 0 || !(await page.locator(part.control).isVisible())) return { opened: false, failure: null };
  await page.click(part.control);
  const came = await page.waitForSelector(part.open, { timeout: ms }).then(() => true, () => false);
  return { opened: true, failure: came ? null : `the ${name} was pressed open, and ${part.open} had not come ${ms} ms later` };
}

/**
 * Folds again each part in `opened` (a Set of the names `reach` opened) that the page has open, but the one `keep` names, which the
 * next step reaches into too. A part the page marks folded already leaves the list. One that stays on it for a later try: a part the
 * page does not draw now, as a settled ride draws no shelves; the buttons while the page keeps them out for a ride; and a part whose
 * control is not on the screen, as the card's is not with the player's shelf put away. Returns the failure's line of each part
 * pressed that never folded.
 *
 * @param {*} page - The page, or a stand-in for it
 * @param {Set<string>} opened
 * @param {string | null} [keep]
 * @param {number} [ms]
 */
export async function foldBack(page, opened, keep = null, ms = HUD_MS) {
  const failures = [];
  if (opened.size > 0) await hydrated(page, ms);
  for (const name of [...opened]) {
    if (name === keep) continue;
    const part = PARTS[name];
    if ((await page.locator(part.folded).count()) > 0) {
      opened.delete(name);
      continue;
    }
    if ((await page.locator(part.open).count()) === 0) continue;
    if (part.held && (await page.locator(part.held).count()) > 0) continue;
    if (!(await page.locator(part.control).isVisible())) continue;
    await page.click(part.control);
    opened.delete(name);
    const went = await page.waitForSelector(part.folded, { timeout: ms }).then(() => true, () => false);
    if (!went) failures.push(`the ${name} was pressed shut, and ${part.folded} had not come ${ms} ms later`);
  }
  return failures;
}

/**
 * The HUD as the page has it once hydrated: each shelf's place, "in" or "out" (null for a shelf whose tab the page does not have),
 * and the card's, "in", "out" or null.
 */
export async function hudNow(page, ms = HUD_MS) {
  await hydrated(page, ms);
  return page.evaluate(
    (tabs) => ({
      shelves: tabs.map((tab) => document.querySelector(tab)?.parentElement?.dataset.shelf ?? null),
      card: document.querySelector("[data-card]")?.dataset.card ?? null,
    }),
    SHELVES.map(shelfTab),
  );
}

// Moves each shelf to its place in `want`, by its tab, the player's reached through a phone's folded card (reach). Returns the
// failures' lines and whether anything moved.
async function moveShelves(page, now, want, ms) {
  const failures = [];
  let moved = false;
  for (const [k, shelf] of SHELVES.entries()) {
    if (now.shelves[k] === want[k]) continue;
    if (now.shelves[k] === null) {
      failures.push(`no tab for the ${shelf} shelf`);
      continue;
    }
    if (shelf === "player") {
      // Where the card never opened, the player's tab is not on the screen to press: the failure is the line, and the shelf is left.
      const { failure } = await reach(page, "card", shelfTab(shelf), ms);
      if (failure) {
        failures.push(failure);
        continue;
      }
    }
    await page.click(shelfTab(shelf));
    const went = await page.waitForSelector(shelfAt(shelf, want[k]), { timeout: ms }).then(() => true, () => false);
    if (!went) failures.push(`the ${shelf} shelf was never ${want[k] === "in" ? "put away" : "brought back"}`);
    moved = true;
  }
  return { failures, moved };
}

/**
 * Whether the HTML the server sent (`html`) holds `served`, a page's text to look for before any script runs, as the stored shelves'
 * page names the value the pages before it left: null where it does, and the failure's line where it does not.
 */
export function servedFailure(html, served) {
  return html.includes(served) ? null : `the HTML arrived without ${served}`;
}

/**
 * Puts the three shelves away for a page shot whole, each by its tab and only where it is out. Returns the failures' lines and whether
 * anything moved. Nothing hands them back: the page after the run's last loads as on a first visit (keepsShelves).
 */
export async function hudAway(page, ms = HUD_MS) {
  return moveShelves(page, await hudNow(page, ms), SHELVES.map(() => "in"), ms);
}
