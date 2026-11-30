import type { CommandProblem } from "./commands.ts";
import type { ScenarioProblem } from "./scenario.ts";
import type { Rover, WorldError } from "./world.ts";

/** The brief's output line: `(x, y, O)`, with ` LOST` appended for a lost rover. */
export function formatRover(rover: Rover): string {
  const { x, y } = rover.position;
  return `(${x}, ${y}, ${rover.orientation})${rover.lost ? " LOST" : ""}`;
}

/** One-line description of a world error, without advice on what to do next. */
export function describeWorldError(error: WorldError): string {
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

/** One-line description of a command problem, without advice on what to do next. */
export function describeCommandProblem(problem: CommandProblem): string {
  switch (problem.kind) {
    case "unknown-command":
      return `unknown command "${problem.character}" at position ${problem.position}, expected one of ${problem.allowed.join(", ")}`;
    case "too-many-commands":
      return `${problem.length} commands, the limit is ${problem.limit}`;
  }
}

/** One-line description of a scenario problem, prefixed with its line number. */
export function describeScenarioProblem(problem: ScenarioProblem): string {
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
