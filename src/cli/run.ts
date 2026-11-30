import { describeScenarioProblem, formatRover, parseScenario, runScenario } from "../core/index.ts";

/** Runs scenario text the way the command line does and returns what it prints. */
export function run(text: string): { output: string; exitCode: number } {
  const parsed = parseScenario(text);
  if (!parsed.ok) {
    return {
      output: parsed.error.map(describeScenarioProblem).join("\n").concat("\n"),
      exitCode: 1,
    };
  }
  const { world } = runScenario(parsed.value);
  return { output: world.rovers.map((rover) => `${formatRover(rover)}\n`).join(""), exitCode: 0 };
}
