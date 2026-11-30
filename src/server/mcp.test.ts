import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { beforeEach, describe, expect, it } from "vitest";
import { createMcpServer, type WorldStore } from "./mcp.ts";
import type { WorldMessage } from "./messages.ts";

let client: Client;
let published: WorldMessage[];

beforeEach(async () => {
  const store: WorldStore = { world: undefined };
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  published = [];
  await createMcpServer(store, (message) => published.push(message)).connect(serverTransport);
  client = new Client({ name: "test", version: "0" });
  await client.connect(clientTransport);
});

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const [content] = result.content as { type: string; text: string }[];
  return { text: content?.text ?? "", isError: result.isError === true };
}

describe("round trip", () => {
  it("creates a grid, adds a rover, moves it and reads the world", async () => {
    expect(await call("create_grid", { maxX: 4, maxY: 8 })).toEqual({
      isError: false,
      text: expect.stringContaining("(0, 0) to (4, 8)"),
    });
    const added = await call("add_rover", { x: 2, y: 3, orientation: "E" });
    expect(added.text).toContain("rover-1 (2, 3, E)");

    const moved = await call("send_commands", { roverId: "rover-1", commands: "LFRFF" });
    expect(moved.isError).toBe(false);
    expect(moved.text).toContain("Final state: rover-1 (4, 4, E)");
    expect(moved.text).toContain("Grid: (0, 0) to (4, 8)");

    const world = await call("get_world");
    expect(world.text).toContain("Grid: (0, 0) to (4, 8)");
    expect(world.text).toContain("rover-1 (4, 4, E), lost: no");
  });
});

async function roverOn(maxX: number, maxY: number, x: number, y: number, orientation: string) {
  await call("create_grid", { maxX, maxY });
  await call("add_rover", { x, y, orientation });
}

describe("lost rover", () => {
  it("a sequence that loses the rover succeeds with the events up to the loss and what was skipped", async () => {
    await roverOn(4, 8, 0, 2, "N");
    const result = await call("send_commands", { roverId: "rover-1", commands: "FFLFRFF" });
    expect(result.isError).toBe(false);
    expect(result.text).toBe(
      [
        "1. F: moved from (0, 2) to (0, 3)",
        "2. F: moved from (0, 3) to (0, 4)",
        "3. L: turned from N to W",
        "4. F: moved off the grid from (0, 4) facing W: the rover is LOST",
        "3 command(s) not executed because the rover is lost.",
        "Final state: rover-1 (0, 4, W) LOST, its last valid position. Grid: (0, 0) to (4, 8).",
      ].join("\n"),
    );
  });

  it("commands to an already lost rover are refused with where it was lost and advice to add a new rover", async () => {
    await roverOn(3, 3, 1, 3, "N");
    await call("send_commands", { roverId: "rover-1", commands: "F" });
    const before = await call("get_world");

    const result = await call("send_commands", { roverId: "rover-1", commands: "R" });
    expect(result).toEqual({
      isError: true,
      text: "rover-1 is lost: it left the grid from (1, 3) facing N and accepts no further commands. Add a new rover with add_rover.",
    });
    expect(await call("get_world")).toEqual(before);
  });
});

describe("command validation", () => {
  it("a string with an invalid character moves nothing and names the character and its position", async () => {
    await roverOn(4, 8, 1, 1, "N");
    const result = await call("send_commands", { roverId: "rover-1", commands: "ff x" });
    expect(result).toEqual({
      isError: true,
      text: 'Nothing moved. Unknown command "X" at position 3, expected one of F, L, R. Resend the corrected sequence.',
    });
    expect((await call("get_world")).text).toContain("rover-1 (1, 1, N)");
  });

  it("an empty command string is refused and points to get_world", async () => {
    await roverOn(4, 8, 1, 1, "N");
    expect(await call("send_commands", { roverId: "rover-1", commands: "  " })).toEqual({
      isError: true,
      text: "No commands given. Send 1 to 100 commands from F, L, R; to read a rover's state, use get_world.",
    });
  });
});

describe("rover and grid refusals", () => {
  it("an unknown rover id is refused and lists the existing ids", async () => {
    await roverOn(4, 8, 1, 1, "N");
    await call("add_rover", { x: 2, y: 2, orientation: "S" });
    expect(await call("send_commands", { roverId: "rover-9", commands: "F" })).toEqual({
      isError: true,
      text: "Unknown rover rover-9. Existing rovers: rover-1, rover-2.",
    });
  });

  it("add_rover before any grid exists is refused and advises creating a grid first", async () => {
    expect(await call("add_rover", { x: 0, y: 0, orientation: "N" })).toEqual({
      isError: true,
      text: "No grid exists yet. Create one with create_grid first.",
    });
  });

  it("add_rover outside the grid is refused and states the bounds", async () => {
    await call("create_grid", { maxX: 4, maxY: 8 });
    expect(await call("add_rover", { x: 5, y: 1, orientation: "N" })).toEqual({
      isError: true,
      text: "(5, 1) is outside the grid (0, 0) to (4, 8). Choose a position with 0 ≤ x ≤ 4 and 0 ≤ y ≤ 8.",
    });
    expect((await call("get_world")).text).toBe("Grid: (0, 0) to (4, 8).\nNo rovers.");
  });
});

describe("create_grid", () => {
  it("replaces the whole world and says so", async () => {
    await roverOn(4, 8, 1, 1, "N");
    expect(await call("create_grid", { maxX: 2, maxY: 2 })).toEqual({
      isError: false,
      text: "Created a new world, replacing the previous one and its 1 rover(s). Grid: (0, 0) to (2, 2). No rovers yet: add one with add_rover.",
    });
    expect((await call("get_world")).text).toBe("Grid: (0, 0) to (2, 2).\nNo rovers.");
  });

  it("an invalid corner is refused with the limit and leaves the world unchanged", async () => {
    await roverOn(4, 8, 1, 1, "N");
    const before = await call("get_world");
    expect(await call("create_grid", { maxX: 51, maxY: 8 })).toEqual({
      isError: true,
      text: "51 exceeds the grid corner limit of 50. Give a north-east corner with integers from 0 to 50.",
    });
    expect(await call("get_world")).toEqual(before);
  });
});

describe("published messages for the viewer", () => {
  it("create_grid publishes a snapshot of the new world", async () => {
    await call("create_grid", { maxX: 4, maxY: 8 });
    expect(published).toEqual([
      { type: "snapshot", world: { grid: { maxX: 4, maxY: 8 }, rovers: [] } },
    ]);
  });

  it("add_rover publishes the new rover", async () => {
    await roverOn(4, 8, 2, 3, "E");
    expect(published.at(-1)).toEqual({
      type: "rover-added",
      rover: { id: "rover-1", position: { x: 2, y: 3 }, orientation: "E", lost: false },
    });
  });

  it("send_commands publishes each event with the rover state it leaves, up to the loss", async () => {
    await roverOn(1, 1, 1, 1, "N");
    published = [];
    await call("send_commands", { roverId: "rover-1", commands: "RFF" });
    expect(published).toEqual([
      {
        type: "event",
        event: { type: "turned", roverId: "rover-1", from: "N", to: "E" },
        rover: { id: "rover-1", position: { x: 1, y: 1 }, orientation: "E", lost: false },
      },
      {
        type: "event",
        event: { type: "lost", roverId: "rover-1", at: { x: 1, y: 1 }, orientation: "E" },
        rover: { id: "rover-1", position: { x: 1, y: 1 }, orientation: "E", lost: true },
      },
    ]);
  });

  it("a refusal publishes nothing", async () => {
    await roverOn(4, 8, 1, 1, "N");
    published = [];
    await call("send_commands", { roverId: "rover-1", commands: "FX" });
    await call("add_rover", { x: 9, y: 9, orientation: "N" });
    await call("create_grid", { maxX: 99, maxY: 1 });
    expect(published).toEqual([]);
  });
});
