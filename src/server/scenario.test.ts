import { beforeEach, describe, expect, it } from "vitest";
import type { WorldStore } from "./mcp.ts";
import type { WorldMessage } from "./messages.ts";
import { runScenarioText } from "./scenario.ts";

let store: WorldStore;
let published: WorldMessage[];
const run = (text: string) => runScenarioText(store, (message) => published.push(message), text);

beforeEach(() => {
  store = { world: undefined };
  published = [];
});

describe("valid scenario", () => {
  it("returns the final states the command line prints for the brief's first example", () => {
    expect(run("4 8\n(2, 3, E) LFRFF\n(0, 2, N) FFLFRFF\n")).toEqual({
      ok: true,
      rovers: ["rover-1 (4, 4, E)", "rover-2 (0, 4, W) LOST"],
    });
  });

  it("replaces the world, then publishes the initial world followed by every event", () => {
    run("1 1\n(0, 0, N)\n");
    published = [];
    run("4 8\n(2, 3, N) F\n(0, 0, S) F\n");

    expect(store.world?.grid).toEqual({ maxX: 4, maxY: 8 });
    expect(published).toEqual([
      {
        type: "snapshot",
        world: {
          grid: { maxX: 4, maxY: 8 },
          rovers: [
            { id: "rover-1", position: { x: 2, y: 3 }, orientation: "N", lost: false },
            { id: "rover-2", position: { x: 0, y: 0 }, orientation: "S", lost: false },
          ],
        },
      },
      {
        type: "event",
        event: { type: "moved", roverId: "rover-1", from: { x: 2, y: 3 }, to: { x: 2, y: 4 } },
        rover: { id: "rover-1", position: { x: 2, y: 4 }, orientation: "N", lost: false },
      },
      {
        type: "event",
        event: { type: "lost", roverId: "rover-2", at: { x: 0, y: 0 }, orientation: "S" },
        rover: { id: "rover-2", position: { x: 0, y: 0 }, orientation: "S", lost: true },
      },
    ]);
    expect(store.world?.rovers.map((rover) => rover.position)).toEqual([
      { x: 2, y: 4 },
      { x: 0, y: 0 },
    ]);
  });
});

describe("refused scenario", () => {
  it("returns every problem with its line, leaves the world unchanged and publishes nothing", () => {
    run("4 8\n(2, 3, E) LFRFF\n");
    const before = store.world;
    published = [];

    expect(run("4 8\n(9, 1, x) FZ\n")).toEqual({
      ok: false,
      problems: [
        'line 2: unknown orientation "X", expected one of N, E, S, W',
        'line 2: unknown command "Z" at position 2, expected one of F, L, R',
        "line 2: (9, 1) is outside the grid (0, 0) to (4, 8)",
      ],
    });
    expect(store.world).toBe(before);
    expect(published).toEqual([]);
  });
});
