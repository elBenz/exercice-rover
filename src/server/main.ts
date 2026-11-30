import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer, type WorldStore } from "./mcp.ts";
import type { WorldMessage } from "./messages.ts";
import { runScenarioText } from "./scenario.ts";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = "127.0.0.1";
/** Host header check against DNS rebinding, since the server listens on localhost. */
const ALLOWED_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** The viewer built by `npm run build:viewer`. */
const VIEWER_DIR = fileURLToPath(new URL("../../dist/viewer", import.meta.url));
const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

const store: WorldStore = { world: undefined };
/** Open server-sent-events streams, one per viewer. */
const viewers = new Set<ServerResponse>();
/** Unsent bytes after which a viewer counts as stalled, far above any burst of one tool call. */
const MAX_BUFFERED_BYTES = 1_000_000;
/** Largest scenario request accepted, far above any scenario a person pastes. */
const MAX_SCENARIO_BYTES = 100_000;

const sse = (message: WorldMessage) => `data: ${JSON.stringify(message)}\n\n`;

/**
 * Sends a change to every viewer. Never waits for them: the viewer animates at its own pace.
 * A viewer that cannot keep up is closed; its browser reconnects and gets a fresh snapshot.
 */
function publish(message: WorldMessage) {
  const data = sse(message);
  for (const viewer of viewers) {
    viewer.write(data);
    if (viewer.writableLength > MAX_BUFFERED_BYTES) {
      viewers.delete(viewer);
      viewer.end();
    }
  }
}

/** A new viewer gets the world as it is now, then every later message; nothing is replayed. */
function subscribe(res: ServerResponse) {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  res.write(sse({ type: "snapshot", world: store.world }));
  viewers.add(res);
  res.on("close", () => viewers.delete(res));
}

async function serveViewer(pathname: string, res: ServerResponse) {
  const file = resolve(VIEWER_DIR, `.${pathname === "/" ? "/index.html" : pathname}`);
  const type = CONTENT_TYPES[extname(file)];
  if (!file.startsWith(VIEWER_DIR + sep) || type === undefined) {
    return reject(
      res,
      404,
      "Not found. The viewer is at /, the scenario endpoint at /scenario and the MCP endpoint at /mcp.",
    );
  }
  try {
    res.writeHead(200, { "content-type": type }).end(await readFile(file));
  } catch {
    reject(res, 404, "Not found. If the viewer is missing, run npm run build:viewer.");
  }
}

/**
 * Runs `{ "text": "<scenario>" }` and answers with the final states or the problems.
 * Requiring JSON makes a cross-site request need a CORS preflight, which this server never grants.
 */
async function handleScenario(req: IncomingMessage, res: ServerResponse) {
  const usage = 'Send the scenario as JSON: {"text": "..."}.';
  if (!req.headers["content-type"]?.startsWith("application/json")) return reject(res, 415, usage);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_SCENARIO_BYTES) {
      return reject(res, 413, `Scenario too large, the limit is ${MAX_SCENARIO_BYTES} bytes.`);
    }
    chunks.push(chunk);
  }
  let text: unknown;
  try {
    // Decoded once at the end, so a character split across chunks stays whole.
    ({ text } = JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {}
  if (typeof text !== "string") return reject(res, 400, usage);
  const result = runScenarioText(store, publish, text);
  res
    .writeHead(result.ok ? 200 : 422, { "content-type": "application/json" })
    .end(JSON.stringify(result));
}

function reject(res: ServerResponse, status: number, message: string) {
  res
    .writeHead(status, { "content-type": "application/json" })
    .end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }));
}

createServer(async (req, res) => {
  const hostname = new URL(`http://${req.headers.host ?? ""}`).hostname;
  if (!ALLOWED_HOSTNAMES.has(hostname)) return reject(res, 403, `Host ${hostname} not allowed.`);
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  if (pathname === "/scenario") {
    if (req.method !== "POST") return reject(res, 405, "Method not allowed.");
    return handleScenario(req, res);
  }
  if (pathname !== "/mcp") {
    if (req.method !== "GET") return reject(res, 405, "Method not allowed.");
    return pathname === "/events" ? subscribe(res) : serveViewer(pathname, res);
  }
  if (req.method !== "POST") return reject(res, 405, "Method not allowed.");

  // Stateless: one MCP server and transport per request, all sharing the one world.
  const server = createMcpServer(store, publish);
  const transport = new StreamableHTTPServerTransport(); // no sessionIdGenerator: stateless
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) reject(res, 500, "Internal server error.");
  }
}).listen(PORT, HOST, () => {
  console.log(`Mars Rover viewer: http://localhost:${PORT}/`);
  console.log(`Mars Rover MCP server: http://localhost:${PORT}/mcp`);
});
