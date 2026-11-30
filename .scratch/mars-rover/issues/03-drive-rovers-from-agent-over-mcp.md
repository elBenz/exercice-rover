# 03: Drive rovers from an agent over MCP

**What to build:** A user starts one long-running server, connects an MCP client with a single URL, and asks an agent in natural language to create a grid, add rovers, move them and report their state, including when a rover is lost. The server holds a single in-memory world and exposes four tools over Streamable HTTP (see `docs/adr/0001-mcp-over-streamable-http.md`): `create_grid(maxX, maxY)`, `add_rover(x, y, orientation)`, `send_commands(roverId, commands)`, `get_world()`. All rules come from the core; none are rewritten in the server. Responses are verbose enough for an agent to correct itself.

Before writing the server, check the current MCP SDK documentation for the Streamable HTTP server transport and for the in-memory client used in tests, and check how Claude Desktop connects to a remote server today. Do not rely on memory for these APIs.

**Blocked by:** 02

**Status:** ready-for-human (only the manual check from Claude Code is left)

- [x] One command starts the server; an MCP client connects with one URL
- [x] Tool input schemas are declared with Zod, and tool descriptions state the coordinate system, the inclusive bounds and what lost means
- [x] `create_grid` replaces the whole world and says so in its response
- [x] `add_rover` returns a server-generated id (`rover-1`, `rover-2`, …)
- [x] `send_commands` accepts the brief's notation (for example `LFRFF`), normalised for case and whitespace
- [x] `send_commands` returns what each command did, plus the rover's final state
- [x] Every successful response includes the grid bounds and the state of the rover concerned
- [x] `get_world` returns the grid bounds and every rover with its lost flag
- [x] A sequence that loses the rover is a success showing the events up to the loss, how many commands were not executed and the last valid state
- [x] Commands to an already lost rover are refused, saying where it was lost and advising to add a new rover
- [x] A command string with any invalid character moves nothing and names the character and its position
- [x] An empty command string is refused and points to `get_world`
- [x] An unknown rover id is refused and lists the existing ids
- [x] `add_rover` before any grid exists is refused and advises creating a grid first
- [x] `add_rover` outside the grid is refused and states the bounds
- [x] A refusal leaves the world unchanged and the server running
- [x] Round-trip test through the SDK's in-memory client: one happy path (create grid, add rover, send commands, read world) and one refusal (commands to a lost rover) asserting the guidance text
- [ ] Verified by hand from Claude Code: "bring the rover to the north-east corner without losing it" succeeds
