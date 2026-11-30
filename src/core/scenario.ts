import { type CommandProblem, parseCommands } from "./commands.ts";
import {
  addRover,
  type Command,
  createWorld,
  type Orientation,
  type Result,
  type Rover,
  type RoverEvent,
  step,
  type World,
  type WorldError,
} from "./world.ts";

/** A validated scenario: the initial world (rovers in file order) and each rover's commands. */
export type Scenario = {
  readonly world: World;
  /** `programs[i]` holds the commands of `world.rovers[i]`. */
  readonly programs: readonly (readonly Command[])[];
};

export type ScenarioProblem =
  | { readonly kind: "malformed-line"; readonly line: number; readonly expected: "grid" | "rover" }
  | { readonly kind: "invalid-world"; readonly line: number; readonly error: WorldError }
  | {
      readonly kind: "unknown-orientation";
      readonly line: number;
      readonly value: string;
      readonly allowed: readonly Orientation[];
    }
  | (CommandProblem & { readonly line: number });

const ORIENTATIONS: readonly Orientation[] = ["N", "E", "S", "W"];

const NUMBER = String.raw`\s*([-+]?\d+(?:\.\d+)?)\s*`;
const GRID_LINE = new RegExp(`^${NUMBER}\\s${NUMBER}$`);
const ROVER_LINE = new RegExp(`^\\(${NUMBER},${NUMBER},([^,()]*)\\)(.*)$`);

export function parseScenario(text: string): Result<Scenario, readonly ScenarioProblem[]> {
  const lines = text
    .split("\n")
    .map((content, index) => ({ number: index + 1, content: content.trim().toUpperCase() }))
    .filter((line) => line.content !== "");

  const problems: ScenarioProblem[] = [];
  const [gridLine, ...roverLines] = lines;
  const gridMatch = gridLine?.content.match(GRID_LINE);
  // Without a valid grid, rover lines are still checked but cannot be placed.
  let world: World | undefined;
  if (gridLine === undefined || !gridMatch) {
    problems.push({ kind: "malformed-line", line: gridLine?.number ?? 1, expected: "grid" });
  } else {
    const created = createWorld(Number(gridMatch[1]), Number(gridMatch[2]));
    if (created.ok) world = created.value;
    else problems.push({ kind: "invalid-world", line: gridLine.number, error: created.error });
  }

  const programs: Command[][] = [];
  for (const line of roverLines) {
    const match = line.content.match(ROVER_LINE);
    if (!match) {
      problems.push({ kind: "malformed-line", line: line.number, expected: "rover" });
      continue;
    }
    const orientation = (match[3] ?? "").trim();
    if (!isOrientation(orientation)) {
      problems.push({
        kind: "unknown-orientation",
        line: line.number,
        value: orientation,
        allowed: ORIENTATIONS,
      });
    }
    const commands = parseCommands(match[4] ?? "");
    if (!commands.ok) {
      problems.push(...commands.error.map((problem) => ({ ...problem, line: line.number })));
    }
    if (world !== undefined) {
      // Placement does not depend on orientation, so the position is checked even when
      // the orientation is unknown; the rover is kept only if the whole line is valid.
      const placed = isOrientation(orientation) ? orientation : "N";
      const added = addRover(world, Number(match[1]), Number(match[2]), placed);
      if (!added.ok) {
        problems.push({ kind: "invalid-world", line: line.number, error: added.error });
      } else if (isOrientation(orientation) && commands.ok) {
        world = added.value.world;
        programs.push(commands.value);
      }
    }
  }
  return problems.length > 0 || world === undefined
    ? { ok: false, error: problems }
    : { ok: true, value: { world, programs } };
}

function isOrientation(value: string): value is Orientation {
  return (ORIENTATIONS as readonly string[]).includes(value);
}

/** A command's event and the rover state it leaves. */
export type ScenarioStep = { readonly event: RoverEvent; readonly rover: Rover };

/** Runs each rover's commands in file order, one rover after another. */
export function runScenario(scenario: Scenario): { world: World; steps: readonly ScenarioStep[] } {
  const steps: ScenarioStep[] = [];
  const rovers = scenario.world.rovers.map((initial, index) => {
    let rover = initial;
    for (const command of scenario.programs[index] ?? []) {
      const next = step(scenario.world.grid, rover, command);
      rover = next.rover;
      steps.push(next);
    }
    return rover;
  });
  return { world: { ...scenario.world, rovers }, steps };
}
