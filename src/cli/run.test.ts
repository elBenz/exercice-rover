import { describe, expect, it } from "vitest";
import { run } from "./run.ts";

describe("golden: the brief's examples", () => {
  it("first example", () => {
    const input = "4 8\n(2, 3, E) LFRFF\n(0, 2, N) FFLFRFF\n";
    expect(run(input)).toEqual({ output: "(4, 4, E)\n(0, 4, W) LOST\n", exitCode: 0 });
  });

  it("second example", () => {
    const input = "4 8\n(2, 3, N) FLLFR\n(1, 0, S) FFRLF\n";
    expect(run(input)).toEqual({ output: "(2, 3, W)\n(1, 0, S) LOST\n", exitCode: 0 });
  });
});

describe("refused scenario", () => {
  it("prints every problem, runs nothing and exits non-zero", () => {
    const input = `4 8\n(2, 3, E) LFRFF\n(9, 1, x) FZ\n(1, 1, N) ${"F".repeat(101)}\n60 8\n`;
    expect(run(input)).toEqual({
      output: [
        'line 3: unknown orientation "X", expected one of N, E, S, W',
        'line 3: unknown command "Z" at position 2, expected one of F, L, R',
        "line 3: (9, 1) is outside the grid (0, 0) to (4, 8)",
        "line 4: 101 commands, the limit is 100",
        'line 5: expected a rover line such as "(2, 3, E) LFRFF"',
        "",
      ].join("\n"),
      exitCode: 1,
    });
  });

  it("states the grid bounds and the grid limit", () => {
    expect(run("4 8\n(5, 1, N)\n").output).toBe(
      "line 2: (5, 1) is outside the grid (0, 0) to (4, 8)\n",
    );
    expect(run("51 8\n").output).toBe("line 1: 51 exceeds the grid corner limit of 50\n");
  });
});
