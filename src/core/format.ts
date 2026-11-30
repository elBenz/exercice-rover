import type { Rover } from "./world.ts";

/** The brief's output line: `(x, y, O)`, with ` LOST` appended for a lost rover. */
export function formatRover(rover: Rover): string {
  const { x, y } = rover.position;
  return `(${x}, ${y}, ${rover.orientation})${rover.lost ? " LOST" : ""}`;
}
