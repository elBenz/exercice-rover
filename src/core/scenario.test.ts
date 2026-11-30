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
    const { steps } = runScenario(parsed.value);
    expect(steps.map(({ event }) => event.roverId)).toEqual(["rover-1", "rover-2"]);
    expect(steps.map(({ event }) => event.type)).toEqual(["moved", "moved"]);
  });

  it("a lost rover is reported with its last valid position and LOST appended", () => {
    expect(finalLines("3 3\n(1, 3, N) FRF\n")).toEqual(["(1, 3, N) LOST"]);
  });

  it("a rover that stays on the grid is reported without LOST", () => {
    expect(finalLines("3 3\n(1, 1, E) FL\n")).toEqual(["(2, 1, N)"]);
  });
});

function problems(text: string) {
  const parsed = parseScenario(text);
  if (parsed.ok) throw new Error("expected a refused scenario");
  return parsed.error;
}

describe("scenario refusals", () => {
  it("an unknown orientation is refused with its line and the allowed values", () => {
    expect(problems("4 8\n(1, 1, X) F\n")).toEqual([
      { kind: "unknown-orientation", line: 2, value: "X", allowed: ["N", "E", "S", "W"] },
    ]);
  });

  it("an unknown command character is refused with its line, position and the allowed characters", () => {
    expect(problems("4 8\n(1, 1, N) FFXL\n")).toEqual([
      { kind: "unknown-command", line: 2, character: "X", position: 3, allowed: ["F", "L", "R"] },
    ]);
  });

  it("a start position outside the grid is refused with the grid bounds", () => {
    expect(problems("4 8\n(5, 1, N)\n")).toEqual([
      {
        kind: "invalid-world",
        line: 2,
        error: { kind: "outside-grid", x: 5, y: 1, grid: { maxX: 4, maxY: 8 } },
      },
    ]);
  });

  it("a negative coordinate is refused", () => {
    expect(problems("4 8\n(-1, 1, N)\n")).toEqual([
      { kind: "invalid-world", line: 2, error: { kind: "invalid-coordinate", value: -1 } },
    ]);
  });

  it("a non-integer coordinate is refused", () => {
    expect(problems("4.5 8\n")).toEqual([
      { kind: "invalid-world", line: 1, error: { kind: "invalid-coordinate", value: 4.5 } },
    ]);
  });

  it("a grid corner above 50 on either axis is refused with the limit", () => {
    expect(problems("4 51\n")).toEqual([
      { kind: "invalid-world", line: 1, error: { kind: "grid-too-large", value: 51, limit: 50 } },
    ]);
  });

  it("a command sequence longer than 100 is refused with the limit", () => {
    expect(problems(`4 8\n(1, 1, N) ${"L".repeat(101)}\n`)).toEqual([
      { kind: "too-many-commands", line: 2, length: 101, limit: 100 },
    ]);
  });

  it("a line that matches no expected shape is refused with its line number", () => {
    expect(problems("4 8\nhello rover\n")).toEqual([
      { kind: "malformed-line", line: 2, expected: "rover" },
    ]);
  });

  it("a scenario with several problems reports all of them together", () => {
    expect(problems("60 8\n(1, 1, X)\nhello\n(1, 1, N) FQ\n")).toEqual([
      { kind: "invalid-world", line: 1, error: { kind: "grid-too-large", value: 60, limit: 50 } },
      { kind: "unknown-orientation", line: 2, value: "X", allowed: ["N", "E", "S", "W"] },
      { kind: "malformed-line", line: 3, expected: "rover" },
      { kind: "unknown-command", line: 4, character: "Q", position: 2, allowed: ["F", "L", "R"] },
    ]);
  });
});

describe("accepted oddities", () => {
  it("lower-case letters and irregular whitespace are normalised", () => {
    expect(finalLines("  4\t 8 \n(  1 ,1,e )  l f r\n")).toEqual(["(1, 2, E)"]);
  });

  it("blank lines are skipped", () => {
    expect(finalLines("\n4 8\n\n   \n(1, 1, N) F\n\n")).toEqual(["(1, 2, N)"]);
  });

  it("a rover line with no commands reports its initial state", () => {
    expect(finalLines("4 8\n(1, 1, N)\n")).toEqual(["(1, 1, N)"]);
  });

  it("a scenario with a grid and no rovers is valid", () => {
    expect(finalLines("4 8\n")).toEqual([]);
  });
});
