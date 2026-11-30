import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  addRover,
  applyCommand,
  createWorld,
  describeCommandProblem,
  describeWorldError,
  formatRover,
  type Grid,
  MAX_COMMANDS,
  MAX_GRID_CORNER,
  parseCommands,
  type Rover,
  type RoverEvent,
  type RoverId,
  type World,
} from "../core/index.ts";
import type { WorldMessage } from "./messages.ts";

/** The single in-memory world shared by every MCP session. */
export type WorldStore = { world: World | undefined };

const COORDINATES =
  "Coordinates are integers. (0, 0) is the south-west corner; x grows east and y grows north. " +
  "Both grid corners are inclusive: a position is valid when 0 ≤ x ≤ maxX and 0 ≤ y ≤ maxY.";
const LOST =
  "A rover that moves forward off the grid is lost: it stays at its last valid position and " +
  "orientation and accepts no further commands.";

const ok = (text: string) => ({ content: [{ type: "text" as const, text }] });
const NO_GRID = "No grid exists yet. Create one with create_grid first.";
/** A refusal: the world is left unchanged and the text says what to do next. */
const refuse = (text: string) => ({ ...ok(text), isError: true });

export function createMcpServer(
  store: WorldStore,
  publish: (message: WorldMessage) => void,
): McpServer {
  const server = new McpServer({ name: "mars-rover", version: "0.1.0" });

  server.registerTool(
    "create_grid",
    {
      description: `Create a new grid defined by its north-east corner (maxX, maxY). This replaces the whole world: every existing rover is removed. ${COORDINATES} ${LOST}`,
      inputSchema: {
        maxX: z
          .number()
          .describe(`x of the north-east corner, an integer from 0 to ${MAX_GRID_CORNER}`),
        maxY: z
          .number()
          .describe(`y of the north-east corner, an integer from 0 to ${MAX_GRID_CORNER}`),
      },
    },
    ({ maxX, maxY }) => {
      const created = createWorld(maxX, maxY);
      if (!created.ok) {
        return refuse(
          `${describeWorldError(created.error)}. Give a north-east corner with integers from 0 to ${MAX_GRID_CORNER}.`,
        );
      }
      const replaced = store.world
        ? `, replacing the previous one and its ${store.world.rovers.length} rover(s)`
        : "";
      store.world = created.value;
      publish({ type: "snapshot", world: store.world });
      return ok(
        `Created a new world${replaced}. Grid: ${bounds(created.value.grid)}. No rovers yet: add one with add_rover.`,
      );
    },
  );

  server.registerTool(
    "add_rover",
    {
      description: `Add a rover to the grid at (x, y) facing an orientation. Returns its id (rover-1, rover-2, …). Several rovers may share a position. ${COORDINATES} ${LOST}`,
      inputSchema: {
        x: z.number().describe("Integer x of the start position"),
        y: z.number().describe("Integer y of the start position"),
        orientation: z.enum(["N", "E", "S", "W"]).describe("N, E, S or W"),
      },
    },
    ({ x, y, orientation }) => {
      if (store.world === undefined) return refuse(NO_GRID);
      const added = addRover(store.world, x, y, orientation);
      if (!added.ok) {
        const { maxX, maxY } = store.world.grid;
        return refuse(
          `${describeWorldError(added.error)}. Choose a position with 0 ≤ x ≤ ${maxX} and 0 ≤ y ≤ ${maxY}.`,
        );
      }
      store.world = added.value.world;
      const rover = findRover(store.world, added.value.roverId) as Rover;
      publish({ type: "rover-added", rover });
      return ok(`Added ${describeRover(rover)}. Grid: ${bounds(store.world.grid)}.`);
    },
  );

  server.registerTool(
    "send_commands",
    {
      description: `Send a command sequence to one rover, for example "LFRFF". F moves forward one cell, L and R turn 90° left or right in place. Case and whitespace are ignored; 1 to ${MAX_COMMANDS} commands. The whole string is validated before anything moves. ${LOST} ${COORDINATES}`,
      inputSchema: {
        roverId: z.string().describe("Id returned by add_rover, such as rover-1"),
        commands: z.string().describe("Commands from F, L and R, such as LFRFF"),
      },
    },
    ({ roverId, commands }) => {
      if (store.world === undefined) return refuse(NO_GRID);
      const parsed = parseCommands(commands);
      if (!parsed.ok) {
        const problems = parsed.error.map(
          (problem) => `${capitalise(describeCommandProblem(problem))}.`,
        );
        return refuse(`Nothing moved. ${problems.join(" ")} Resend the corrected sequence.`);
      }
      if (parsed.value.length === 0) {
        return refuse(
          `No commands given. Send 1 to ${MAX_COMMANDS} commands from F, L, R; to read a rover's state, use get_world.`,
        );
      }
      const target = findRover(store.world, roverId);
      if (target === undefined) {
        const ids =
          store.world.rovers.map((rover) => rover.id).join(", ") || "none, add one with add_rover";
        return refuse(`Unknown rover ${roverId}. Existing rovers: ${ids}.`);
      }
      if (target.lost) {
        const { x, y } = target.position;
        return refuse(
          `${roverId} is lost: it left the grid from (${x}, ${y}) facing ${target.orientation} and accepts no further commands. Add a new rover with add_rover.`,
        );
      }
      let world = store.world;
      const lines: string[] = [];
      const changes: WorldMessage[] = [];
      for (const [index, command] of parsed.value.entries()) {
        const applied = applyCommand(world, roverId as RoverId, command);
        if (!applied.ok) throw new Error(`unreachable: ${roverId} was found above`);
        world = applied.value.world;
        const { event } = applied.value;
        changes.push({ type: "event", event, rover: findRover(world, roverId) as Rover });
        lines.push(`${index + 1}. ${command}: ${describeEvent(event)}`);
        if (event.type === "lost") {
          const skipped = parsed.value.length - index - 1;
          lines.push(`${skipped} command(s) not executed because the rover is lost.`);
          break;
        }
      }
      store.world = world;
      for (const change of changes) publish(change);
      const rover = findRover(world, roverId) as Rover;
      const where = rover.lost ? ", its last valid position" : "";
      lines.push(`Final state: ${describeRover(rover)}${where}. Grid: ${bounds(world.grid)}.`);
      return ok(lines.join("\n"));
    },
  );

  server.registerTool(
    "get_world",
    {
      description: `Read the grid bounds and every rover with its position, orientation and lost flag. ${LOST} ${COORDINATES}`,
    },
    () => {
      const { world } = store;
      if (world === undefined) return ok(NO_GRID);
      const rovers = world.rovers.map(
        (rover) => `- ${describeRover(rover)}, lost: ${rover.lost ? "yes" : "no"}`,
      );
      return ok(
        [`Grid: ${bounds(world.grid)}.`, ...(rovers.length ? rovers : ["No rovers."])].join("\n"),
      );
    },
  );

  return server;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function bounds(grid: Grid): string {
  return `(0, 0) to (${grid.maxX}, ${grid.maxY})`;
}

function findRover(world: World, roverId: string): Rover | undefined {
  return world.rovers.find((rover) => rover.id === roverId);
}

function describeRover(rover: Rover): string {
  return `${rover.id} ${formatRover(rover)}`;
}

function describeEvent(event: RoverEvent): string {
  switch (event.type) {
    case "moved":
      return `moved from (${event.from.x}, ${event.from.y}) to (${event.to.x}, ${event.to.y})`;
    case "turned":
      return `turned from ${event.from} to ${event.to}`;
    case "lost":
      return `moved off the grid from (${event.at.x}, ${event.at.y}) facing ${event.orientation}: the rover is LOST`;
    case "ignored":
      return "ignored, the rover is lost";
  }
}
