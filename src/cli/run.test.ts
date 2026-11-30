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
