import { readFileSync } from "fs";
import { resolve } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  claimJoin,
  joinMoves,
  refusalOf,
  showRefused,
  unjoin,
  type JoinMoves,
  type JoinState,
  type JoinView,
} from "../../components/player/join";
import { listenForFirstMove } from "../../components/player/useFirstMove";

// A reordered or awaited play() is silent on a phone while a desktop browser still plays, so the order of the join's moves is checked
// here, not by listening. Its moves are the player's own, played by recorders, and the player:start event it dispatches on document,
// which node does not have, played by a stand-in. All of them note themselves on one list, which is then the order they were made in;
// every test reads it right after a call that is not awaited. The player's view, as a refusal sets it, notes itself there too.
type Call =
  | ["goTo", number, number]
  | ["recue"]
  | ["play"]
  | ["refused"]
  | ["event", string]
  | ["setState", string]
  | ["setJoined", boolean]
  | ["clearNote"];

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
    refused: () => {
      calls.push(["refused"]);
    },
  };
}

// The player's view (Player.tsx), played by recorders.
const view: JoinView = {
  setState: (state) => {
    calls.push(["setState", state]);
  },
  setJoined: (joined) => {
    calls.push(["setJoined", joined]);
  },
  clearNote: () => {
    calls.push(["clearNote"]);
  },
};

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

  it("hands a play() the browser refuses for want of user activation to `refused`, after player:start and before the next event", async () => {
    joinMoves(null, false, recorders(refusal));
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
    await settle();
    expect(calls).toEqual([["play"], ["event", "player:start"], ["refused"]]);
  });

  it("hands `refused` no other refusal, which an element event follows, and no play() that starts", async () => {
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
    // The player's join, its guard and its refusal as Player.tsx's are (playerJoin). This browser refuses the touch's start, as Chrome
    // does, and lets in its lift.
    let refuse = true;
    const g: JoinState = { joined: false, wantPlay: false };
    const join = playerJoin(g, () => (refuse ? refusal() : new Promise<void>(() => {})));
    const stop = listenForFirstMove(() => join(true));
    send("touchstart", stick);
    await settle();
    expect(g).toEqual({ joined: false, wantPlay: false });
    expect(calls).toEqual([
      ["play"], ["event", "player:start"],
      ["clearNote"], ["setJoined", false], ["setState", "idle"], ["event", "player:refused"],
    ]);
    calls = [];
    refuse = false;
    send("pointerup", stick, { pointerType: "touch" });
    send("touchend", stick);
    await settle();
    expect(g).toEqual({ joined: true, wantPlay: true });
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
    stop();
  });

});


// The player's join (Player.tsx join) as these tests make it: the real guard (claimJoin), the real moves (joinMoves) and the real
// refusal (refusalOf), in the order join() calls them. join() itself closes over the player's React state, and these tests run in
// node with no renderer, so they compose its parts. Its play() wants playback, as the player's playActive does.
function playerJoin(g: JoinState, play: () => Promise<void> | undefined) {
  return (byFirstMove = false) => {
    if (!claimJoin(g)) return;
    joinMoves(null, false, {
      ...recorders(() => {
        g.wantPlay = true;
        return play();
      }),
      refused: refusalOf(byFirstMove, g, view),
    });
  };
}

describe("claimJoin", () => {
  it("takes the join once: true the first time, which joins the show, then false", () => {
    const g: JoinState = { joined: false, wantPlay: false };
    expect(claimJoin(g)).toBe(true);
    expect(g.joined).toBe(true);
    expect(claimJoin(g)).toBe(false);
    expect(g.joined).toBe(true);
  });
});

describe("showRefused", () => {
  it("shows paused and wants no playback, and keeps the show joined, the note and the hint", () => {
    const g: JoinState = { joined: true, wantPlay: true };
    showRefused(g, view);
    expect(g).toEqual({ joined: true, wantPlay: false });
    expect(calls).toEqual([["setState", "paused"]]);
  });
});

describe("unjoin", () => {
  it("leaves the show not joined and wanting no playback, takes down the note, shows idle, and sends player:refused", () => {
    const g: JoinState = { joined: true, wantPlay: true };
    unjoin(g, view);
    expect(g).toEqual({ joined: false, wantPlay: false });
    expect(calls).toEqual([["clearNote"], ["setJoined", false], ["setState", "idle"], ["event", "player:refused"]]);
  });
});

describe("refusalOf", () => {
  it("undoes a join the first move made", () => {
    const g: JoinState = { joined: true, wantPlay: true };
    refusalOf(true, g, view)();
    expect(g).toEqual({ joined: false, wantPlay: false });
    expect(calls).toContainEqual(["event", "player:refused"]);
  });

  it("shows any other join paused, and keeps it joined", () => {
    const g: JoinState = { joined: true, wantPlay: true };
    refusalOf(false, g, view)();
    expect(g).toEqual({ joined: true, wantPlay: false });
    expect(calls).toEqual([["setState", "paused"]]);
  });
});

describe("a refused join", () => {
  it("made by the first move is undone, so the first move listens on and the next activating event joins", async () => {
    let refuse = true;
    const g: JoinState = { joined: false, wantPlay: false };
    const join = playerJoin(g, () => (refuse ? refusal() : Promise.resolve()));
    join(true);
    await settle();
    expect(g).toEqual({ joined: false, wantPlay: false });
    expect(calls.slice(2)).toEqual([["clearNote"], ["setJoined", false], ["setState", "idle"], ["event", "player:refused"]]);
    calls = [];
    refuse = false;
    join(true);
    await settle();
    expect(g).toEqual({ joined: true, wantPlay: true });
    expect(calls).toEqual([["play"], ["event", "player:start"]]);
  });

  it("made by any other caller, the carry's player:join on arrival among them, stays joined and shows paused, as on main", async () => {
    // NextShow's arrival dispatches player:join, whose listener in the player calls join() with no argument, as the play button, a
    // key, the ride and the lock screen do (by way of toggle): none is the first move.
    const g: JoinState = { joined: false, wantPlay: false };
    const join = playerJoin(g, refusal);
    join();
    await settle();
    expect(g).toEqual({ joined: true, wantPlay: false });
    expect(calls).toEqual([["play"], ["event", "player:start"], ["setState", "paused"]]);
    // Joined, the show does not join again: the next press of play plays (toggle), and the first move has stopped listening.
    calls = [];
    join();
    join(true);
    expect(calls).toEqual([]);
  });
});

describe("the player's joins", () => {
  // Which join a refused play() undoes is the player's wiring, and node cannot render the player. So it is read from Player.tsx's source:
  // the first move's join passes true, and the play button's (through toggle) and player:join's pass nothing. A first move that lost its
  // true would leave a walk refused at its start paused and spent again; another caller that gained it would bring the hint back on a
  // refused arrival.
  const source = readFileSync(resolve(__dirname, "../../components/player/Player.tsx"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
  const args = [...source.matchAll(/(?<![.\w]|function )join\(([^)]*)\)/g)].map((m) => m[1]);

  it("passes true from the first move, and from nowhere else", () => {
    expect(source).toMatch(/useFirstMove\(\(\) => join\(true\),/);
    expect(args.filter((a) => a === "true")).toHaveLength(1);
  });

  it("passes nothing from toggle and from player:join", () => {
    expect(source).toMatch(/if \(!g\.joined\) \{\s*join\(\);/);
    expect(source).toMatch(/"player:join", \(\) => join\(\)\)/);
    expect(args.filter((a) => a !== "true")).toEqual(["", ""]);
  });
});
