import {
  formatRover,
  parseScenario,
  runScenario,
  type ScenarioProblem,
  type WorldError,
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
      return `line ${problem.line}: unknown command "${problem.character}" at position ${problem.position}, expected one of ${problem.allowed.join(", ")}`;
    case "too-many-commands":
      return `line ${problem.line}: ${problem.length} commands, the limit is ${problem.limit}`;
  }
}

function describeWorldError(error: WorldError): string {
  switch (error.kind) {
    case "invalid-coordinate":
      return `${error.value} is not a non-negative integer`;
    case "grid-too-large":
      return `${error.value} exceeds the grid corner limit of ${error.limit}`;
    case "outside-grid":
      return `(${error.x}, ${error.y}) is outside the grid (0, 0) to (${error.grid.maxX}, ${error.grid.maxY})`;
    case "unknown-rover":
      return `unknown rover ${error.roverId}`;
  }
}
