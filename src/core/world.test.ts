import { describe, expect, it } from "vitest";
import { addRover, applyCommand, createWorld, type Orientation, type World } from "./index.ts";

function ok<T>(result: { ok: true; value: T } | { ok: false }): T {
  if (!result.ok) throw new Error("expected ok result");
  return result.value;
}

function worldWithRover(x: number, y: number, orientation: Orientation, maxX = 5, maxY = 5) {
  return ok(addRover(ok(createWorld(maxX, maxY)), x, y, orientation));
}

function roverState(world: World) {
  const [rover] = world.rovers;
  return (
    rover && { x: rover.position.x, y: rover.position.y, o: rover.orientation, lost: rover.lost }
  );
}

describe("forward", () => {
  it("F facing north increases y by one", () => {
    const { world, roverId } = worldWithRover(2, 2, "N");
    const step = ok(applyCommand(world, roverId, "F"));
    expect(roverState(step.world)).toEqual({ x: 2, y: 3, o: "N", lost: false });
    expect(step.event).toEqual({
      type: "moved",
      roverId,
      from: { x: 2, y: 2 },
      to: { x: 2, y: 3 },
    });
  });

  it("F facing east increases x by one", () => {
    const { world, roverId } = worldWithRover(2, 2, "E");
    expect(roverState(ok(applyCommand(world, roverId, "F")).world)).toEqual({
      x: 3,
      y: 2,
      o: "E",
      lost: false,
    });
  });

  it("F facing south decreases y by one", () => {
    const { world, roverId } = worldWithRover(2, 2, "S");
    expect(roverState(ok(applyCommand(world, roverId, "F")).world)).toEqual({
      x: 2,
      y: 1,
      o: "S",
      lost: false,
    });
  });

  it("F facing west decreases x by one", () => {
    const { world, roverId } = worldWithRover(2, 2, "W");
    expect(roverState(ok(applyCommand(world, roverId, "F")).world)).toEqual({
      x: 1,
      y: 2,
      o: "W",
      lost: false,
    });
  });
});

describe("turning", () => {
  it("L turns the rover 90° left without moving it", () => {
    const { world, roverId } = worldWithRover(2, 2, "N");
    const step = ok(applyCommand(world, roverId, "L"));
    expect(roverState(step.world)).toEqual({ x: 2, y: 2, o: "W", lost: false });
    expect(step.event).toEqual({ type: "turned", roverId, from: "N", to: "W" });
  });

  it("R turns the rover 90° right without moving it", () => {
    const { world, roverId } = worldWithRover(2, 2, "W");
    const step = ok(applyCommand(world, roverId, "R"));
    expect(roverState(step.world)).toEqual({ x: 2, y: 2, o: "N", lost: false });
    expect(step.event).toEqual({ type: "turned", roverId, from: "W", to: "N" });
  });

  it("four L turns bring the rover back to its orientation through W, S, E", () => {
    let { world, roverId } = worldWithRover(2, 2, "N");
    const seen: Orientation[] = [];
    for (let i = 0; i < 4; i++) {
      world = ok(applyCommand(world, roverId, "L")).world;
      seen.push(world.rovers[0]?.orientation as Orientation);
    }
    expect(seen).toEqual(["W", "S", "E", "N"]);
  });
});

describe("grid bounds", () => {
  it("the north-east corner is a valid position", () => {
    const { world, roverId } = worldWithRover(4, 7, "N", 4, 8);
    expect(roverState(ok(applyCommand(world, roverId, "F")).world)).toEqual({
      x: 4,
      y: 8,
      o: "N",
      lost: false,
    });
  });

  it.each([
    { edge: "north", x: 1, y: 3, o: "N" },
    { edge: "east", x: 3, y: 1, o: "E" },
    { edge: "south", x: 1, y: 0, o: "S" },
    { edge: "west", x: 0, y: 1, o: "W" },
  ] as const)(
    "moving off the $edge edge makes the rover lost at its last valid state",
    ({ x, y, o }) => {
      const { world, roverId } = worldWithRover(x, y, o, 3, 3);
      const step = ok(applyCommand(world, roverId, "F"));
      expect(roverState(step.world)).toEqual({ x, y, o, lost: true });
      expect(step.event).toEqual({ type: "lost", roverId, at: { x, y }, orientation: o });
    },
  );
});

describe("lost rover", () => {
  it.each(["F", "L", "R"] as const)(
    "a lost rover ignores %s and keeps its last valid state",
    (command) => {
      const { world, roverId } = worldWithRover(0, 0, "S", 3, 3);
      const lost = ok(applyCommand(world, roverId, "F")).world;
      const step = ok(applyCommand(lost, roverId, command));
      expect(roverState(step.world)).toEqual({ x: 0, y: 0, o: "S", lost: true });
      expect(step.event).toEqual({ type: "ignored", roverId, command });
    },
  );
});

describe("several rovers", () => {
  it("rovers may share a position", () => {
    const first = worldWithRover(1, 1, "N");
    const second = ok(addRover(first.world, 1, 2, "S"));
    const world = ok(applyCommand(second.world, second.roverId, "F")).world;
    expect(world.rovers.map((r) => r.position)).toEqual([
      { x: 1, y: 1 },
      { x: 1, y: 1 },
    ]);
    expect(world.rovers.every((r) => !r.lost)).toBe(true);
  });

  it("a lost rover leaves nothing that affects later rovers", () => {
    const first = worldWithRover(1, 3, "N", 3, 3);
    const afterLoss = ok(applyCommand(first.world, first.roverId, "F")).world;
    const second = ok(addRover(afterLoss, 1, 3, "N"));
    const step = ok(applyCommand(second.world, second.roverId, "F"));
    expect(step.event).toEqual({
      type: "lost",
      roverId: second.roverId,
      at: { x: 1, y: 3 },
      orientation: "N",
    });
  });

  it("a command changes only the rover it is addressed to", () => {
    const first = worldWithRover(1, 1, "N");
    const second = ok(addRover(first.world, 3, 3, "E"));
    const world = ok(applyCommand(second.world, second.roverId, "F")).world;
    expect(world.rovers[0]).toEqual(first.world.rovers[0]);
  });
});
