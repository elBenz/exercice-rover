# Mars Rover: scenario runner, 3D viewer and MCP server

Status: ready-for-agent

## Problem Statement

A reviewer of this technical exercise needs to see rovers move across a grid on Mars in a 3D scene, feed the program a text scenario and read the final states, and drive the same rovers from an AI agent through MCP. Today the repository contains only the brief, the glossary and one ADR; nothing can be run.

The brief also leaves several rules open (what `4 8` means, whether rovers can share a position, what happens to commands sent after a rover is lost) and expects malformed input to be handled cleanly, since "quality and robustness" is the single chosen axis.

## Solution

One long-running program that holds a single in-memory world and offers three ways in, all backed by the same domain core:

- A command-line entry that reads a scenario file and prints the final states in the brief's exact output format.
- A web viewer that renders the grid and rovers in 3D, animates each command, lists the final states, and lets the user paste a scenario and run it.
- An MCP endpoint with four tools so that an agent can create a grid, add rovers, send commands and read the world, with responses detailed enough for the agent to correct itself.

The viewer follows whatever the agent or a scenario does, live.

## User Stories

### Scenario and domain rules

1. As a reviewer, I want to run a scenario file from the command line, so that I can compare the output with the brief's expected output.
2. As a reviewer, I want both examples from the brief to produce exactly the expected text, so that I can trust the rules are implemented correctly.
3. As a user, I want the grid line `4 8` to mean that (4, 8) is the north-east corner and a valid position, so that a rover at x=4 is not lost.
4. As a user, I want (0, 0) to be the south-west corner, east to be x+1 and north to be y+1, so that the coordinates match the brief.
5. As a user, I want F to move a rover one position forward in its orientation, so that I can drive it.
6. As a user, I want L and R to turn a rover 90° left or right without moving it, so that I can steer it.
7. As a user, I want a rover that moves off the grid to be marked lost with its last valid position and orientation, so that I know where it disappeared.
8. As a user, I want a lost rover to ignore every remaining command, so that its recorded state stays the last valid one.
9. As a user, I want rovers in a scenario to run one after another in file order, so that the output order matches the input order.
10. As a user, I want several rovers to be able to share a position, so that crossing paths never changes the expected output.
11. As a user, I want a lost rover to leave no trace that affects later rovers, so that each rover is judged only on its own commands.
12. As a user, I want a rover line with no commands to be valid and report its initial state, so that I can simply place a rover.
13. As a user, I want a scenario with a grid and no rovers to be valid, so that an empty world is not an error.
14. As a user, I want blank lines in a scenario to be skipped, so that formatting does not break my input.
15. As a user, I want lower-case letters and irregular spacing to be accepted and normalised, so that understandable input is not refused on form alone.

### Refusals

16. As a user, I want an unknown orientation to be refused with the line and the allowed values, so that I can fix it.
17. As a user, I want an unknown command character to be refused with its line, its position in the sequence and the allowed characters, so that I can fix it.
18. As a user, I want a rover whose start position is outside the grid to be refused with the grid bounds, so that I can place it correctly.
19. As a user, I want negative or non-integer coordinates to be refused, so that the world never holds an impossible state.
20. As a user, I want a grid whose corner exceeds 50 on either axis to be refused with the limit stated, so that the scene stays renderable.
21. As a user, I want a command sequence longer than 100 to be refused with the limit stated, so that I know to split it.
22. As a user, I want a scenario with any invalid line to execute nothing at all, so that I never have to work out how far a partial run got.
23. As a user, I want every problem in a scenario reported at once, so that I fix them in one pass.
24. As a user, I want a refusal to leave the program running and the current world untouched, so that one mistake does not cost me my session.

### MCP

25. As an agent, I want to create a grid by giving its north-east corner, so that I can set up a world.
26. As an agent, I want creating a grid to replace the whole world and say so in the response, so that I am not surprised by rovers disappearing.
27. As an agent, I want to add a rover with a position and orientation and get back a generated id, so that I can address it later.
28. As an agent, I want to send a rover a command string in the brief's notation (for example `LFRFF`), so that I do not have to learn a new format.
29. As an agent, I want the response to list what each command did, so that I can follow the rover step by step.
30. As an agent, I want every response to include the grid bounds and the rover's current state, so that I can plan the next move without another call.
31. As an agent, I want to read the whole world (grid bounds and every rover with its lost flag), so that I can orient myself at any time.
32. As an agent, I want a sequence that loses the rover to be reported as a success showing where it was lost and which commands were not executed, so that I understand the outcome.
33. As an agent, I want commands sent to an already lost rover to be refused with where it was lost and the advice to add a new rover, so that I can recover.
34. As an agent, I want a command string with any invalid character to move nothing and to name the character and its position, so that I can resend a corrected string.
35. As an agent, I want an empty command string to be refused with a pointer to the read tool, so that I use the right tool to inspect state.
36. As an agent, I want an unknown rover id to be refused with the list of existing ids, so that I can pick a valid one.
37. As an agent, I want adding a rover before any grid exists to be refused with the advice to create a grid first, so that I learn the order of operations.
38. As an agent, I want adding a rover outside the grid to be refused with the grid bounds, so that I can choose a valid position.
39. As an agent, I want tool descriptions that state the coordinate system, the inclusive bounds and the meaning of lost, so that I use the tools correctly the first time.
40. As a reviewer, I want to connect an MCP client with a single URL, so that setup takes under two minutes.
41. As a reviewer, I want a natural-language request such as "bring the rover to the north-east corner without losing it" to work, so that I can judge the tool design.

### Viewer

42. As a reviewer, I want to open the viewer in a browser as soon as the program starts, so that I do not need an agent to see anything.
43. As a reviewer, I want to see the grid as a Mars-coloured surface with visible cell lines, so that I can read positions.
44. As a reviewer, I want each rover drawn with a recognisable front and a ground arrow, so that I can read its orientation from any angle.
45. As a reviewer, I want each command to be animated rather than teleported, so that I can follow the movement.
46. As a reviewer, I want a long sequence to play one command after another at a steady pace, so that I can watch the whole path.
47. As a reviewer, I want a lost rover to stay at its last valid position, turn red and carry a LOST label, so that the loss is obvious.
48. As a reviewer, I want a panel listing each rover's state in the brief's output format, so that the final states are readable in the page.
49. As a reviewer, I want to orbit and zoom the camera, so that I can inspect the scene.
50. As a reviewer, I want to paste a scenario and run it from the viewer, so that I can see the text input rendered in 3D.
51. As a reviewer, I want a refused scenario to show its errors in the viewer, so that I can fix the text there.
52. As a reviewer, I want the scene to update live when an agent acts through MCP, so that I can watch the agent drive.
53. As a reviewer, I want a browser opened mid-session to show the world as it is now, so that I do not wait through past moves.
54. As a reviewer, I want two browsers and two agents to see the same world, so that the demo stays consistent.

### Quality

55. As a maintainer, I want the domain core to have no dependency on the server or the viewer, so that the rules live in one place.
56. As a maintainer, I want orientations, commands, coordinates and rover ids to be distinct types, so that the compiler catches mix-ups.
57. As a maintainer, I want type checking, linting, tests and the build to run on every push, so that regressions are caught before review.
58. As a maintainer, I want each domain rule covered by a named test, so that I can change the code in a live interview with confidence.

## Implementation Decisions

- **Language and layout**: strict TypeScript throughout, one package with three modules: core, server and viewer. The core imports nothing from the other two; a lint rule enforces this.
- **Core**: pure and immutable, with no I/O. Applying one command to a world returns a new world and one event: moved, turned, lost, or ignored (for a rover already lost). Running a sequence returns the ordered events. Being lost is a state. Invalid input is returned as a typed error value (a discriminated union); the core never throws for domain or input reasons.
- **Types**: orientation and command are closed unions; coordinates and rover ids are branded.
- **Grid**: defined by its inclusive north-east corner; valid positions satisfy 0 ≤ x ≤ maxX and 0 ≤ y ≤ maxY. Each coordinate of the corner is an integer from 0 to 50.
- **Scenario parser**: part of the core. It normalises case and whitespace, skips blank lines, validates the whole text, and returns either a scenario or the complete list of problems, each with a line number and a reason. A scenario with any problem is not executed.
- **Scenario execution**: rovers run sequentially in file order and are given ids in that order. The formatter that produces the brief's output lines (`(x, y, O)` with ` LOST` appended when lost) is part of the core and is shared by the command line and the viewer panel.
- **Server**: one long-running Node process holding a single in-memory world, with no persistence. It serves the built viewer, a scenario endpoint, a server-sent-events stream and the MCP endpoint, all on one port (see ADR 0001).
- **Event stream**: on connection the server sends a snapshot of the current world, then every subsequent event. There is no history and no replay. The server never waits for the viewer's animation.
- **Scenario endpoint**: accepts scenario text; on success it replaces the world, broadcasts a snapshot of the initial state followed by the events, and returns the final states; on refusal it changes nothing and returns the problems.
- **MCP transport**: Streamable HTTP. The current SDK's HTTP transport API and Claude Desktop's remote-server support must be checked against their documentation before this module is written.
- **MCP tools**: `create_grid(maxX, maxY)`, `add_rover(x, y, orientation)`, `send_commands(roverId, commands)`, `get_world()`. Input schemas are declared with Zod. Rover ids are generated by the server (`rover-1`, `rover-2`, …). Every successful response includes the grid bounds and the state of the rover concerned. Refusals are returned as tool errors whose text names the problem, its location and the next step to take.
- **`send_commands` contract**: the string is validated whole before anything moves (allowed characters F, L, R after normalisation; length 1 to 100). A rover that becomes lost part-way yields a success listing the events up to the loss, the count of commands not executed and the last valid state. A rover already lost yields a refusal.
- **World replacement**: `create_grid` and a scenario run both replace the entire world; the last writer wins.
- **Command line**: reads a scenario file and prints one line per rover in the brief's format, or the list of problems with a non-zero exit code. It uses the core directly and does not need the server.
- **Viewer**: Three.js. A flat Mars-coloured plane with grid lines, one directional light, an orbit camera. A rover is assembled from primitives: chassis, six wheels, a front mast with a camera head, a rear solar panel, plus an arrow on the ground. Events are queued and tweened one at a time at a fixed duration. A lost rover stays on its last valid position, turns red and shows a LOST label. A side panel lists rover states using the shared formatter. A textarea with one Run button posts to the scenario endpoint and shows any problems returned.
- **Tooling**: Vite for the viewer build, Vitest for tests, Biome for lint and format, a GitHub Actions workflow running type check, lint, tests and build.
- **Language of deliverables**: code, glossary, ADRs, commits and tool descriptions in English; the README in French.
- **Delivery**: built in vertical slices, one commit each, in this order: core, command line, server and MCP, viewer, CI, README. If time runs out, the MCP round-trip test is dropped first, then CI; the core, command line, MCP tools, viewer with textarea and README are never dropped.

## Testing Decisions

A good test here states a rule of the domain or a promise of an interface in its name, drives the module through its public interface only, and asserts on what a caller observes (returned world, events, error values, printed text, tool response). It does not assert on internal helpers or on how the result was computed.

There is no prior art in the repository; these tests establish the conventions.

- **Core, through its public functions**: one named test per rule: forward in each orientation, left and right turns, becoming lost on each edge, the north-east corner being valid, a lost rover ignoring commands, shared positions, no scent, sequential execution.
- **Scenario parser**: one test per refusal reason (unknown orientation, unknown command, start outside the grid, negative or non-integer coordinates, corner above the cap, sequence above the cap, malformed line), one for several problems reported together, and tests for the accepted oddities (case, spacing, blank lines, no commands, no rovers).
- **Golden tests**: the brief's two examples run through the same path as the command line and compared with the expected text exactly.
- **MCP round trip**: one test using the SDK's in-memory client against the real tool handlers: a happy path (create grid, add rover, send commands, read world) and one refusal (commands to a lost rover) checking that the error text carries the guidance.
- **Not tested**: the viewer and the event stream.

## Out of Scope

- Collisions or any rule preventing rovers from sharing a position.
- Parallel or real-time execution of several rovers.
- Replay, pause, speed control or event history.
- Viewer controls beyond the scenario textarea and Run button (buttons for single actions, adding or removing rovers, import and export).
- Realistic rendering: textures, skybox, downloaded 3D models.
- Spherical planet, terrain, obstacles.
- Persistence, authentication, several worlds or per-session worlds.
- A stdio MCP transport.
- Dry-run or scenario-running MCP tools.
- Automated tests of the viewer.

## Further Notes

- The brief describes the grid as "m x n" but its first example ends at (4, 4, E) on a `4 8` grid without being lost; inclusive bounds are the only reading that reproduces the expected output. The README must state this.
- The README (in French) must cover: why TypeScript (one core shared by every consumer, strict types as a robustness tool, native to Three.js and the MCP SDK), the arbitrage and what was set aside, the "production tomorrow" versus "investor demo" comparison (to be revisited with the author at the end), the MCP tool design rationale, client configuration for Claude Code and Cursor with a note on bridging Claude Desktop, one natural-language example, and the AI workflow.
- The brief also requires the rules given to the agent, with one real example of a repeated mistake and the rule written to stop it, and the prompt history. Rules are added to the agent instructions file as mistakes occur, each in its own commit, and the session transcript is exported into the repository at the end.
- Deferred candidates if time remains, in no fixed order: action buttons in the viewer, collisions, replay.
