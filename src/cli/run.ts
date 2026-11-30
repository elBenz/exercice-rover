import {
  describeCommandProblem,
  describeWorldError,
  formatRover,
  parseScenario,
  runScenario,
  type ScenarioProblem,
} from "../core/index.ts";

/** Runs scenario text the way the command line does and returns what it prints. */
export function run(text: string): { output: string; exitCode: number } {
  const parsed = parseScenario(text);
  if (!parsed.ok) {
    return { output: parsed.error.map(describeProblem).join("\n").concat("\n"), exitCode: 1 };
  }
  const { world } = runScenario(parsed.value);
  return { output: world.rovers.map((rover) => `${formatRover(rover)}\n`).join(""), exitCode: 0 };
}

function describeProblem(problem: ScenarioProblem): string {
  switch (problem.kind) {
    case "malformed-line":
      return problem.expected === "grid"
        ? `line ${problem.line}: expected a grid line such as "4 8"`
        : `line ${problem.line}: expected a rover line such as "(2, 3, E) LFRFF"`;
    case "invalid-world":
      return `line ${problem.line}: ${describeWorldError(problem.error)}`;
    case "unknown-orientation":
      return `line ${problem.line}: unknown orientation "${problem.value}", expected one of ${problem.allowed.join(", ")}`;
    case "unknown-command":
    case "too-many-commands":
      return `line ${problem.line}: ${describeCommandProblem(problem)}`;
  }
}
