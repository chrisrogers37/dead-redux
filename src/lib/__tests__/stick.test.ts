import { afterEach, describe, expect, it, vi } from "vitest";
import { bindInput, DEAD, REACH, stickAxes } from "../../../public/world/input.js";

describe("stickAxes", () => {
  it("walks forward up the screen and back down it, and turns left to the left and right to the right, as main.js reads the keys", () => {
    expect(stickAxes(0, -REACH)).toEqual({ walk: 1, turn: 0 });
    expect(stickAxes(0, REACH)).toEqual({ walk: -1, turn: 0 });
    expect(stickAxes(-REACH, 0)).toEqual({ walk: 0, turn: 1 });
    expect(stickAxes(REACH, 0)).toEqual({ walk: 0, turn: -1 });
  });

  it("does nothing until a push passes the dead zone along its line", () => {
    expect(stickAxes(0, 0)).toEqual({ walk: 0, turn: 0 });
    expect(stickAxes(REACH * DEAD, -REACH * DEAD)).toEqual({ walk: 0, turn: 0 });
    expect(stickAxes(0, -REACH * (DEAD + 0.01)).walk).toBeGreaterThan(0);
  });

  it("counts each line alone: a push up that strays to the side inside the dead zone only walks, and a diagonal walks and turns", () => {
    expect(stickAxes(REACH * (DEAD - 0.01), -REACH)).toEqual({ walk: 1, turn: 0 });
    expect(stickAxes(-REACH, -REACH)).toEqual({ walk: 1, turn: 1 });
  });

  it("counts a push to the reach or past it, on the stick or off it, as a full one", () => {
    expect(stickAxes(0, -3 * REACH)).toEqual({ walk: 1, turn: 0 });
    expect(stickAxes(5 * REACH, 2 * REACH)).toEqual({ walk: -1, turn: -1 });
  });

  it("eases in: a push halfway from the dead zone to the reach walks or turns at a quarter of full", () => {
    const half = REACH * (DEAD + (1 - DEAD) / 2);
    expect(stickAxes(0, -half).walk).toBeCloseTo(0.25, 12);
    expect(stickAxes(half, 0).turn).toBeCloseTo(-0.25, 12);
  });
});

// The page bindInput binds the controls on (public/world/input.js), played by stand-ins, since node has no DOM: the window, the world's
// container and the stick take listeners, and the document answers bindInput's queries, <main> (none here) and the stick, whose
// centre is at (100, 700), and whose knob's offset (--x and --y) `knob` reads. `on` sends a pointer event from the pointer `id`, at
// (x, y), along the path a browser's would take: from where it lands up to the window. A press lands on the stick or the world; a
// move or a lift lands on the stick while the stick holds the pointer's capture, and on whatever is under the thumb once a browser
// has dropped it: the world, or `hud`, any other element of the page, whose events reach only the window. `primary` is the event's
// isPrimary: a finger is primary while no other is on the screen.
function bindPage() {
  const container = new EventTarget();
  const knob: Record<string, string> = {};
  const stickEl = Object.assign(new EventTarget(), {
    dataset: {} as Record<string, string>,
    style: { setProperty: (name: string, value: string) => void (knob[name] = value) },
    setPointerCapture: (id: number) => void id,
    getBoundingClientRect: () => ({ left: 44, top: 644, width: 112, height: 112 }),
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("HTMLElement", class {});
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { querySelector: (selector: string) => (selector === "[data-stick]" ? stickEl : null) }),
  );
  const walker = { heading: 0, pitch: 0 };
  const { stick } = bindInput(container, walker, () => {});
  const path = { stick: [stickEl, window], world: [container, window], hud: [window] };
  const on = (where: keyof typeof path, type: string, id: number, x: number, y: number, primary = false) => {
    for (const target of path[where])
      target.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId: id, clientX: x, clientY: y, isPrimary: primary }));
  };
  return { stickEl, knob, walker, stick, on };
}

describe("bindInput's pointers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("turns the view only with the pointer that started the drag: a thumb on the stick never does, and its lift ends no drag", () => {
    const { walker, stick, on } = bindPage();
    // The thumb holds the stick forward; a second finger drags the world 100 px to the left.
    on("stick", "pointerdown", 1, 100, 700 - REACH, true);
    on("world", "pointerdown", 2, 300, 300);
    on("world", "pointermove", 2, 200, 300);
    expect(walker.heading).toBeCloseTo(0.5, 12);
    // The thumb slides across the stick and lifts; the stick stops, and the view stays where the finger turned it.
    on("stick", "pointermove", 1, 20, 700 - REACH);
    on("stick", "pointerup", 1, 20, 700 - REACH);
    expect(walker.heading).toBeCloseTo(0.5, 12);
    expect(stick).toEqual({ walk: 0, turn: 0 });
    // The finger drags on, 100 px further.
    on("world", "pointermove", 2, 100, 300);
    expect(walker.heading).toBeCloseTo(1, 12);
  });

  it("goes on steering from a thumb that slides off the stick, wherever its moves land, and pushes in full past the reach", () => {
    const { stickEl, knob, stick, on } = bindPage();
    const capture = vi.spyOn(stickEl, "setPointerCapture");
    on("stick", "pointerdown", 7, 100, 700, true);
    expect(capture.mock.calls).toEqual([[7]]);
    expect(stick).toEqual({ walk: 0, turn: 0 });
    // A third of the way up the screen and well to the left, over the world: a full walk forward and a full turn to the left, with
    // the knob at the reach, toward the thumb.
    on("world", "pointermove", 7, 100 - 3 * REACH, 700 - 4 * REACH);
    expect(stick).toEqual({ walk: 1, turn: 1 });
    expect(parseFloat(knob["--x"]) / REACH).toBeCloseTo(-0.6, 12);
    expect(parseFloat(knob["--y"]) / REACH).toBeCloseTo(-0.8, 12);
    // Over another part of the page, past the stick's right-hand rim: it walks on and turns right, halfway into the ease.
    const half = REACH * (DEAD + (1 - DEAD) / 2);
    on("hud", "pointermove", 7, 100 + half, 700 - 4 * REACH);
    expect(stick.walk).toBe(1);
    expect(stick.turn).toBeCloseTo(-0.25, 12);
    expect(stickEl.dataset.held).toBe("");
  });

  it("holds the press when the browser drops the pointer's capture: lostpointercapture ends nothing, and the thumb steers on", () => {
    const { stickEl, stick, on } = bindPage();
    on("stick", "pointerdown", 7, 100, 700 - REACH, true);
    on("stick", "lostpointercapture", 7, 100, 700 - REACH);
    expect(stick).toEqual({ walk: 1, turn: 0 });
    expect(stickEl.dataset.held).toBe("");
    // Without the capture the thumb's moves land on what is under it, the world here, and still steer.
    on("world", "pointermove", 7, 100 + REACH, 700 + REACH);
    expect(stick).toEqual({ walk: -1, turn: -1 });
  });

  it("ends the press at that pointer's lift wherever it lands, far from the stick, and then no longer follows the pointer", () => {
    const { stickEl, knob, stick, on } = bindPage();
    on("stick", "pointerdown", 7, 100, 700 - REACH, true);
    on("world", "pointermove", 7, 400, 100);
    on("world", "pointerup", 7, 400, 100);
    expect(stick).toEqual({ walk: 0, turn: 0 });
    expect(stickEl.dataset).toEqual({});
    expect([knob["--x"], knob["--y"]]).toEqual(["0px", "0px"]);
    on("world", "pointermove", 7, 100, 700 - REACH);
    expect(stick).toEqual({ walk: 0, turn: 0 });
  });

  it("stops on a cancelled touch, wherever the pointercancel lands", () => {
    const { stickEl, stick, on } = bindPage();
    on("stick", "pointerdown", 7, 100 - REACH, 700 - REACH, true);
    expect(stick).toEqual({ walk: 1, turn: 1 });
    on("hud", "pointercancel", 7, 100 - REACH, 700 - REACH);
    expect(stick).toEqual({ walk: 0, turn: 0 });
    expect(stickEl.dataset).toEqual({});
  });

  it("does nothing with a second finger on the stick: its press, its moves and its lift leave the first finger's push, which ends at the first finger's lift", () => {
    const { stick, on } = bindPage();
    on("stick", "pointerdown", 1, 100, 700 - REACH, true);
    on("stick", "pointerdown", 2, 100 + REACH, 700);
    on("stick", "pointermove", 2, 100 + REACH, 700 + REACH);
    expect(stick).toEqual({ walk: 1, turn: 0 });
    on("stick", "pointerup", 2, 100 + REACH, 700 + REACH);
    expect(stick).toEqual({ walk: 1, turn: 0 });
    on("world", "pointerup", 1, 100, 300);
    expect(stick).toEqual({ walk: 0, turn: 0 });
  });

  it("looks with a finger that starts on the world, and does not walk, however far it slides, over the stick too", () => {
    const { walker, stick, on } = bindPage();
    on("world", "pointerdown", 3, 100, 300, true);
    on("stick", "pointermove", 3, 100 - REACH, 700 - REACH);
    expect(stick).toEqual({ walk: 0, turn: 0 });
    expect(walker.pitch).toBeCloseTo(-0.8, 12);
    on("stick", "pointerup", 3, 100 - REACH, 700 - REACH);
    expect(stick).toEqual({ walk: 0, turn: 0 });
  });

  it("gives the stick to a press that is the only finger on the screen, when the stick still holds one whose lift it never heard", () => {
    const { stick, on } = bindPage();
    on("stick", "pointerdown", 1, 100, 700 - REACH, true);
    // Finger 1's lift is lost. Finger 5 lands on the stick with no other finger on the screen, so the stick is its own.
    on("stick", "pointerdown", 5, 100, 700 + REACH, true);
    expect(stick).toEqual({ walk: -1, turn: 0 });
    on("world", "pointermove", 1, 100 - REACH, 700 - REACH);
    on("world", "pointerup", 1, 100 - REACH, 700 - REACH);
    expect(stick).toEqual({ walk: -1, turn: 0 });
    on("world", "pointerup", 5, 100, 700 + REACH);
    expect(stick).toEqual({ walk: 0, turn: 0 });
  });
});
