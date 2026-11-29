import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { joinMoves, type JoinMoves } from "../../components/player/join";
import { listenForFirstMove } from "../../components/player/useFirstMove";

// A reordered or awaited play() is silent on a phone while a desktop browser still plays, so the order of the join's moves is checked
// here, not by listening. Its moves are the player's own, played by recorders, and the player:start event it dispatches on document,
// which node does not have, played by a stand-in. All of them note themselves on one list, which is then the order they were made in;
// every test reads it right after a call that is not awaited.
type Call = ["goTo", number, number] | ["recue"] | ["play"] | ["undo"] | ["event", string];

let calls: Call[];

beforeEach(() => {
  calls = [];
  vi.stubGlobal("document", {
    dispatchEvent: (e: Event) => {
      calls.push(["event", e.type]);
      return true;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// `play` is what the recorded play() returns: a real play() starts a promise, which the join must not wait for.
function recorders(play: () => Promise<void> | undefined = () => undefined): JoinMoves {
  return {
    goTo: (index, seconds) => {
      calls.push(["goTo", index, seconds]);
    },
    recue: () => {
      calls.push(["recue"]);
    },
    play: () => {
      calls.push(["play"]);
      return play();
    },
    undo: () => {
      calls.push(["undo"]);
    },
  };
}

// What a browser's play() hands back when it refuses to play for want of user activation, and when it is interrupted.
const refusal = () => Promise.reject(new DOMException("play() needs user activation", "NotAllowedError"));
const interruption = () => Promise.reject(new DOMException("The play() request was interrupted", "AbortError"));
// Lets a settled play()'s reactions run, as they do before the browser's next event.
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("joinMoves", () => {
  it("goes to the point it is given, its track and its position, then plays, then dispatches player:start", () => {
    joinMoves({ index: 4, seconds: 93.5 }, false, recorders());
    expect(calls).toEqual([["goTo", 4, 93.5], ["play"], ["event", "player:start"]]);
  });

  it("goes to the point and does not cue the track again when the source had failed", () => {
    joinMoves({ index: 4, seconds: 93.5 }, true, recorders());
    expect(calls).toEqual([["goTo", 4, 93.5], ["play"], ["event", "player:start"]]);
  });

  it("cues the active track again, then plays, then dispatches player:start, when the source failed and there is no point", () => {
    joinMoves(null, true, recorders());
    expect(calls).toEqual([["recue"], ["play"], ["event", "player:start"]]);
  });

  it("plays, then dispatches player:start, when there is no point and nothing failed", () => {
    joinMoves(null, false, recorders());
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
  });

  it("does not wait for play: it dispatches player:start while play's promise is still pending, and returns nothing to wait on", () => {
    const returned = joinMoves(null, false, recorders(() => new Promise<void>(() => {})));
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
    expect(returned).toBeUndefined();
  });

  it("undoes the join once the browser refuses its play() for want of user activation, after player:start, so the next event can join", async () => {
    joinMoves(null, false, recorders(refusal));
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
    await settle();
    expect(calls).toEqual([["play"], ["event", "player:start"], ["undo"]]);
  });

  it("keeps the join through any other refusal, which an element event follows, and once play() starts", async () => {
    joinMoves(null, false, recorders(interruption));
    joinMoves(null, false, recorders(() => Promise.resolve()));
    await settle();
    expect(calls).toEqual([["play"], ["event", "player:start"], ["play"], ["event", "player:start"]]);
  });
});

// The first move's listeners (listenForFirstMove), on a window played by a stand-in, as is the page: an element is the stick, the
// world, or a part of the page outside both (`hud`), and `send` sends the window an event whose target is one of them, as a browser's
// passes through the window on its way to its target in the capture phase.
describe("listenForFirstMove", () => {
  class Part {
    constructor(readonly inside: "#world" | "[data-stick]" | null) {}
    closest(selector: string) {
      return this.inside && selector.split(", ").includes(this.inside) ? this : null;
    }
  }
  const stick = new Part("[data-stick]"), world = new Part("#world"), hud = new Part(null);
  const send = (type: string, target: Part, fields: Record<string, unknown> = {}) => {
    const e = Object.assign(new Event(type), fields);
    Object.defineProperty(e, "target", { value: target });
    window.dispatchEvent(e);
  };

  beforeEach(() => {
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("Element", Part);
    vi.stubGlobal("HTMLElement", class {});
  });

  it("hears a touch on the stick or the world at its start and at its lift, a mouse at its press, and a walking key; nothing else", () => {
    const heard: number[] = [];
    let n = 0;
    const stop = listenForFirstMove(() => heard.push(n));
    const touch = { pointerType: "touch" }, mouse = { pointerType: "mouse" };
    for (const [type, target, fields] of [
      ["touchstart", stick], ["pointerdown", stick, touch], ["pointerup", stick, touch], ["touchend", stick],
      ["touchstart", world], ["pointerup", world, touch], ["touchend", world],
      ["pointerdown", world, mouse], ["pointerup", world, mouse],
      ["touchstart", hud], ["pointerup", hud, touch], ["touchend", hud], ["pointerdown", hud, mouse],
      ["keydown", hud, { code: "ArrowUp" }], ["keydown", hud, { code: "KeyK" }],
    ] as [string, Part, Record<string, unknown>?][]) {
      n += 1;
      send(type, target, fields);
    }
    // Heard: the stick's touchstart, pointerup and touchend (1, 3, 4), the world's (5, 6, 7), the mouse's press (8) and the arrow (14).
    expect(heard).toEqual([1, 3, 4, 5, 6, 7, 8, 14]);
    stop();
    send("touchstart", stick);
    expect(heard).toHaveLength(8);
  });

  it("stays to hear the next touch when the browser refuses the first's play(): a walk refused at its start joins at its lift, once", async () => {
    // The player's join (Player.tsx): it starts the show once, through joinMoves, and the undo lets it start again. This browser
    // refuses the touch's start, as Chrome does, and lets in its lift.
    let joined = false, refuse = true;
    const join = () => {
      if (joined) return;
      joined = true;
      joinMoves(null, false, { ...recorders(() => (refuse ? refusal() : new Promise<void>(() => {}))), undo: () => (joined = false) });
    };
    const stop = listenForFirstMove(join);
    send("touchstart", stick);
    await settle();
    expect(joined).toBe(false);
    refuse = false;
    send("pointerup", stick, { pointerType: "touch" });
    send("touchend", stick);
    await settle();
    expect(joined).toBe(true);
    expect(calls).toEqual([["play"], ["event", "player:start"], ["play"], ["event", "player:start"]]);
    stop();
  });
});

