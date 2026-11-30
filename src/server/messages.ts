import type { Rover, RoverEvent, World } from "../core/index.ts";

/**
 * What the server streams to the viewer: the whole world to show now (on connection and on
 * `create_grid`), or one change to animate. A world of `undefined` means no grid exists yet.
 * An event carries the rover state it leaves, so the viewer never re-derives the rules.
 */
export type WorldMessage =
  | { readonly type: "snapshot"; readonly world: World | undefined }
  | { readonly type: "rover-added"; readonly rover: Rover }
  | { readonly type: "event"; readonly event: RoverEvent; readonly rover: Rover };
