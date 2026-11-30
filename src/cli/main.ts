import { readFile } from "node:fs/promises";
import { run } from "./run.ts";

const [path] = process.argv.slice(2);
if (path === undefined) {
  process.stderr.write("usage: npm run rover -- <scenario-file>\n");
  process.exit(2);
}

let text: string;
try {
  text = await readFile(path, "utf8");
} catch (error) {
  process.stderr.write(`cannot read ${path}: ${(error as Error).message}\n`);
  process.exit(2);
}

const { output, exitCode } = run(text);
(exitCode === 0 ? process.stdout : process.stderr).write(output);
process.exitCode = exitCode;
