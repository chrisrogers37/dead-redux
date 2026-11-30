// The HUD's shelves and the now-plate's card, as the shoot finds them and moves them (src/components/world/WorldHome.tsx and
// shelves.ts). A phone at rest has the title's shelf and the page's buttons away on their tabs, and the player's card folded into its
// strip: the play disc, the song and the time, with the rest of the card hidden and the player's own tab with it. A step whose
// control is on one of those names the part it is in (`reach`, "actions" or "card"), and where the control is not on the screen the
// shoot opens that part first, as a visitor does, by the buttons' tab or the strip's control. What the shoot opened stays on its list
// until it is folded again, once the step's stills are taken, so the pages after find the phone's screen as they would have: the
// page keeps both from one load to the next. A desktop, a TV, a phone on its side and the still have nothing folded, and nothing is
// pressed for them. scripts/__tests__/shoot-hud.test.ts takes these with a stand-in for the page.

/** The HUD's shelves, by their tabs' names (shelves.ts). */
export const SHELVES = ["title", "actions", "player"];

/** A shelf's tab, and the tab of a shelf the page marks away ("in") or back on the screen ("out"). */
export const shelfTab = (shelf) => `[data-shelf-tab='${shelf}']`;
export const shelfAt = (shelf, state) => `[data-shelf='${state}'] > ${shelfTab(shelf)}`;

/** The strip's control, which opens the card and folds it again. */
export const CARD = "[data-action='card']";

/** The parts a step may reach into: each one's control, and the page's marks of it folded and open. */
export const PARTS = {
  actions: { control: shelfTab("actions"), folded: shelfAt("actions", "in"), open: shelfAt("actions", "out") },
  card: { control: CARD, folded: "[data-card='in']", open: "[data-card='out']" },
};

// What the server sends for a phone's shelves and card that nobody has moved, before the page's script has read the screen's width:
// the stylesheet draws them folded on a narrow screen and open on a wide one, and once the page has hydrated it marks each as one or
// the other. The shoot reads the HUD once that is done.
const UNREAD = "[data-shelf='narrow-in'], [data-card='narrow-in']";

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
 * next step reaches into too. A part the page no longer marks open leaves the list. One whose control is not on the screen stays
 * on it for a later try: the card's control is on the player's shelf, which a step may have put away. Returns the failure's line of
 * each part pressed that never folded.
 *
 * @param {*} page - The page, or a stand-in for it
 * @param {Set<string>} opened
 * @param {string | null} [keep]
 * @param {number} [ms]
 */
export async function foldBack(page, opened, keep = null, ms = HUD_MS) {
  const failures = [];
  for (const name of [...opened]) {
    if (name === keep) continue;
    const part = PARTS[name];
    if ((await page.locator(part.open).count()) === 0) {
      opened.delete(name);
      continue;
    }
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
