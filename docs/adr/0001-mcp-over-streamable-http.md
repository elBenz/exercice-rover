# MCP over Streamable HTTP, not stdio

The MCP server, the 3D viewer and the scenario endpoint are served by one long-running Node process, and agents connect to it over Streamable HTTP rather than spawning it over stdio. We chose this so the world outlives any single agent session, the viewer can be opened before an agent connects, and several clients share one world instead of each spawning its own process on the same port.

## Consequences

- The server must be started by hand (`npm start`) before a client connects.
- Clients that only spawn stdio commands from their config file (Claude Desktop) need a bridge such as `mcp-remote`.
