declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type Coordinate = Brand<number, "Coordinate">;
export type RoverId = Brand<string, "RoverId">;
export type Orientation = "N" | "E" | "S" | "W";
export type Command = "F" | "L" | "R";

export type Position = { readonly x: Coordinate; readonly y: Coordinate };
/** Inclusive north-east corner; the south-west corner is (0, 0). */
export type Grid = { readonly maxX: Coordinate; readonly maxY: Coordinate };
export type Rover = {
  readonly id: RoverId;
  readonly position: Position;
  readonly orientation: Orientation;
  readonly lost: boolean;
};
export type World = { readonly grid: Grid; readonly rovers: readonly Rover[] };

export type RoverEvent =
  | {
      readonly type: "moved";
      readonly roverId: RoverId;
      readonly from: Position;
      readonly to: Position;
    }
  | {
      readonly type: "turned";
      readonly roverId: RoverId;
      readonly from: Orientation;
      readonly to: Orientation;
    }
  | {
      readonly type: "lost";
      readonly roverId: RoverId;
      readonly at: Position;
      readonly orientation: Orientation;
    }
  | { readonly type: "ignored"; readonly roverId: RoverId; readonly command: Command };

export type WorldError =
  | { readonly kind: "invalid-coordinate"; readonly value: number }
  | { readonly kind: "grid-too-large"; readonly value: number; readonly limit: number }
  | { readonly kind: "outside-grid"; readonly x: number; readonly y: number; readonly grid: Grid }
  | { readonly kind: "unknown-rover"; readonly roverId: string };

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const success = <T>(value: T): Result<T, never> => ({ ok: true, value });
const failure = <E>(error: E): Result<never, E> => ({ ok: false, error });

function toCoordinate(value: number): Coordinate | undefined {
  return Number.isInteger(value) && value >= 0 ? (value as Coordinate) : undefined;
}

/** Largest allowed grid corner coordinate on either axis. */
export const MAX_GRID_CORNER = 50;

export function createWorld(maxX: number, maxY: number): Result<World, WorldError> {
  for (const value of [maxX, maxY]) {
    if (toCoordinate(value) === undefined) return failure({ kind: "invalid-coordinate", value });
    if (value > MAX_GRID_CORNER) {
      return failure({ kind: "grid-too-large", value, limit: MAX_GRID_CORNER });
    }
  }
  const x = maxX as Coordinate;
  const y = maxY as Coordinate;
  return success({ grid: { maxX: x, maxY: y }, rovers: [] });
}

export function addRover(
  world: World,
  x: number,
  y: number,
  orientation: Orientation,
): Result<{ world: World; roverId: RoverId }, WorldError> {
  for (const value of [x, y]) {
    if (toCoordinate(value) === undefined) return failure({ kind: "invalid-coordinate", value });
  }
  const position = toPosition(world.grid, x, y);
  if (position === undefined) return failure({ kind: "outside-grid", x, y, grid: world.grid });
  const id = `rover-${world.rovers.length + 1}` as RoverId;
  const rover: Rover = { id, position, orientation, lost: false };
  return success({ world: { ...world, rovers: [...world.rovers, rover] }, roverId: id });
}

function toPosition(grid: Grid, x: number, y: number): Position | undefined {
  const cx = toCoordinate(x);
  const cy = toCoordinate(y);
  if (cx === undefined || cy === undefined || cx > grid.maxX || cy > grid.maxY) return undefined;
  return { x: cx, y: cy };
}

export function applyCommand(
  world: World,
  roverId: RoverId,
  command: Command,
): Result<{ world: World; event: RoverEvent }, WorldError> {
  const rover = world.rovers.find((r) => r.id === roverId);
  if (rover === undefined) return failure({ kind: "unknown-rover", roverId });
  const { rover: next, event } = step(world.grid, rover, command);
  const rovers = world.rovers.map((r) => (r.id === roverId ? next : r));
  return success({ world: { ...world, rovers }, event });
}

const FORWARD: Record<Orientation, { readonly dx: number; readonly dy: number }> = {
  N: { dx: 0, dy: 1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: -1 },
  W: { dx: -1, dy: 0 },
};

/** Orientations in clockwise order: R moves one step forward in this list, L one step back. */
const CLOCKWISE: readonly Orientation[] = ["N", "E", "S", "W"];

function turn(orientation: Orientation, command: "L" | "R"): Orientation {
  const offset = command === "R" ? 1 : CLOCKWISE.length - 1;
  return CLOCKWISE[(CLOCKWISE.indexOf(orientation) + offset) % CLOCKWISE.length] as Orientation;
}

/** Internal: applies one command to one rover. Not part of the public API (see index.ts). */
export function step(
  grid: Grid,
  rover: Rover,
  command: Command,
): { rover: Rover; event: RoverEvent } {
  if (rover.lost) return { rover, event: { type: "ignored", roverId: rover.id, command } };
  if (command !== "F") {
    const to = turn(rover.orientation, command);
    return {
      rover: { ...rover, orientation: to },
      event: { type: "turned", roverId: rover.id, from: rover.orientation, to },
    };
  }
  const { dx, dy } = FORWARD[rover.orientation];
  const to = toPosition(grid, rover.position.x + dx, rover.position.y + dy);
  if (to === undefined) {
    return {
      rover: { ...rover, lost: true },
      event: {
        type: "lost",
        roverId: rover.id,
        at: rover.position,
        orientation: rover.orientation,
      },
    };
  }
  return {
    rover: { ...rover, position: to },
    event: { type: "moved", roverId: rover.id, from: rover.position, to },
  };
}
