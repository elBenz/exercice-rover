import { describe, expect, it } from "vitest";
import { formatRover, parseScenario, runScenario } from "./index.ts";

function finalLines(text: string): string[] {
  const parsed = parseScenario(text);
  if (!parsed.ok) throw new Error("expected a valid scenario");
  return runScenario(parsed.value).world.rovers.map(formatRover);
}

describe("scenario execution", () => {
  it("rovers run sequentially in file order and are reported in that order", () => {
    const parsed = parseScenario("3 3\n(0, 0, N) F\n(3, 3, S) F\n");
    if (!parsed.ok) throw new Error("expected a valid scenario");
    const { events } = runScenario(parsed.value);
    expect(events.map((e) => e.roverId)).toEqual(["rover-1", "rover-2"]);
    expect(events.map((e) => e.type)).toEqual(["moved", "moved"]);
  });

  it("a lost rover is reported with its last valid position and LOST appended", () => {
    expect(finalLines("3 3\n(1, 3, N) FRF\n")).toEqual(["(1, 3, N) LOST"]);
  });

  it("a rover that stays on the grid is reported without LOST", () => {
    expect(finalLines("3 3\n(1, 1, E) FL\n")).toEqual(["(2, 1, N)"]);
  });
});
