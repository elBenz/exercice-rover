import { describeScenarioProblem, formatRover, parseScenario, runScenario } from "../core/index.ts";
import type { WorldStore } from "./mcp.ts";
import type { WorldMessage } from "./messages.ts";

export type ScenarioResponse =
  | { readonly ok: true; readonly rovers: readonly string[] }
  | { readonly ok: false; readonly problems: readonly string[] };

/** Runs scenario text against the shared world, the way the scenario endpoint does. */
export function runScenarioText(
  store: WorldStore,
  publish: (message: WorldMessage) => void,
  text: string,
): ScenarioResponse {
  const parsed = parseScenario(text);
  if (!parsed.ok) return { ok: false, problems: parsed.error.map(describeScenarioProblem) };
  const { world, steps } = runScenario(parsed.value);
  store.world = world;
  publish({ type: "snapshot", world: parsed.value.world });
  for (const { event, rover } of steps) publish({ type: "event", event, rover });
  return { ok: true, rovers: world.rovers.map((rover) => `${rover.id} ${formatRover(rover)}`) };
}
