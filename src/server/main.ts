import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer, type WorldStore } from "./mcp.ts";

const PORT = Number(process.env.PORT ?? 3000);
const HOST = "127.0.0.1";
/** Host header check against DNS rebinding, since the server listens on localhost. */
const ALLOWED_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

const store: WorldStore = { world: undefined };

function reject(res: import("node:http").ServerResponse, status: number, message: string) {
  res
    .writeHead(status, { "content-type": "application/json" })
    .end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }));
}

createServer(async (req, res) => {
  const hostname = new URL(`http://${req.headers.host ?? ""}`).hostname;
  if (!ALLOWED_HOSTNAMES.has(hostname)) return reject(res, 403, `Host ${hostname} not allowed.`);
  if (new URL(req.url ?? "/", "http://localhost").pathname !== "/mcp") {
    return reject(res, 404, "Not found. The MCP endpoint is /mcp.");
  }
  if (req.method !== "POST") return reject(res, 405, "Method not allowed.");

  // Stateless: one MCP server and transport per request, all sharing the one world.
  const server = createMcpServer(store);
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
  console.log(`Mars Rover MCP server: http://localhost:${PORT}/mcp`);
});
