import type { Command, Result } from "./world.ts";

export type CommandProblem =
  | {
      readonly kind: "unknown-command";
      readonly character: string;
      /** 1-based position in the normalised sequence. */
      readonly position: number;
      readonly allowed: readonly Command[];
    }
  | { readonly kind: "too-many-commands"; readonly length: number; readonly limit: number };

const COMMANDS: readonly Command[] = ["F", "L", "R"];
export const MAX_COMMANDS = 100;

/**
 * Validates a whole command sequence in the brief's notation (for example `LFRFF`).
 * Case and whitespace are normalised; an empty sequence is valid.
 */
export function parseCommands(text: string): Result<Command[], readonly CommandProblem[]> {
  const characters = [...text.toUpperCase().replace(/\s/g, "")];
  const problems: CommandProblem[] = [];
  if (characters.length > MAX_COMMANDS) {
    problems.push({ kind: "too-many-commands", length: characters.length, limit: MAX_COMMANDS });
  }
  characters.forEach((character, index) => {
    if (!isCommand(character)) {
      problems.push({ kind: "unknown-command", character, position: index + 1, allowed: COMMANDS });
    }
  });
  return problems.length > 0
    ? { ok: false, error: problems }
    : { ok: true, value: characters as Command[] };
}

function isCommand(value: string): value is Command {
  return (COMMANDS as readonly string[]).includes(value);
}
