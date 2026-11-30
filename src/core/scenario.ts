import {
  addRover,
  type Command,
  createWorld,
  type Orientation,
  type Result,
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
  | { readonly kind: "invalid-world"; readonly line: number; readonly error: WorldError };

const GRID_LINE = /^(\d+)\s+(\d+)$/;
const ROVER_LINE = /^\((\d+),\s*(\d+),\s*([NESW])\)\s*([FLR]*)$/;

export function parseScenario(text: string): Result<Scenario, readonly ScenarioProblem[]> {
  const lines = text
    .split("\n")
    .map((content, index) => ({ number: index + 1, content: content.trim() }))
    .filter((line) => line.content !== "");

  const [gridLine, ...roverLines] = lines;
  const gridMatch = gridLine?.content.match(GRID_LINE);
  if (gridLine === undefined || !gridMatch) {
    return {
      ok: false,
      error: [{ kind: "malformed-line", line: gridLine?.number ?? 1, expected: "grid" }],
    };
  }
  const created = createWorld(Number(gridMatch[1]), Number(gridMatch[2]));
  if (!created.ok) {
    return {
      ok: false,
      error: [{ kind: "invalid-world", line: gridLine.number, error: created.error }],
    };
  }

  let world = created.value;
  const programs: Command[][] = [];
  const problems: ScenarioProblem[] = [];
  for (const line of roverLines) {
    const match = line.content.match(ROVER_LINE);
    if (!match) {
      problems.push({ kind: "malformed-line", line: line.number, expected: "rover" });
      continue;
    }
    const added = addRover(world, Number(match[1]), Number(match[2]), match[3] as Orientation);
    if (!added.ok) {
      problems.push({ kind: "invalid-world", line: line.number, error: added.error });
      continue;
    }
    world = added.value.world;
    programs.push([...(match[4] ?? "")] as Command[]);
  }
  return problems.length > 0
    ? { ok: false, error: problems }
    : { ok: true, value: { world, programs } };
}

/** Runs each rover's commands in file order, one rover after another. */
export function runScenario(scenario: Scenario): { world: World; events: readonly RoverEvent[] } {
  const events: RoverEvent[] = [];
  const rovers = scenario.world.rovers.map((initial, index) => {
    let rover = initial;
    for (const command of scenario.programs[index] ?? []) {
      const next = step(scenario.world.grid, rover, command);
      rover = next.rover;
      events.push(next.event);
    }
    return rover;
  });
  return { world: { ...scenario.world, rovers }, events };
}
