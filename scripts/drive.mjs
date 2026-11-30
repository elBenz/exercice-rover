// Calls MCP tools on the running server, in order: node scripts/drive.mjs 'tool={"arg":1}' tool2
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = new URL(`http://localhost:${process.env.PORT ?? 3000}/mcp`);
const client = new Client({ name: "drive", version: "0" });
await client.connect(new StreamableHTTPClientTransport(url));
for (const call of process.argv.slice(2)) {
  const separator = call.indexOf("=");
  const name = separator === -1 ? call : call.slice(0, separator);
  const args = separator === -1 ? {} : JSON.parse(call.slice(separator + 1));
  const result = await client.callTool({ name, arguments: args });
  console.log(result.content[0].text);
}
await client.close();
