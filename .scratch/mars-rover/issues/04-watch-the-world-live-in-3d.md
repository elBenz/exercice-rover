# 04: Watch the world live in 3D

**What to build:** A user opens the server's URL in a browser and sees the grid and its rovers in a 3D scene that follows, live, whatever an agent does through MCP. The server serves the built viewer and a server-sent-events stream: a snapshot of the current world on connection, then every event. The viewer is a pure spectator in this ticket; it sends nothing back. The server never waits for animation.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The viewer is served by the same server and port as the MCP endpoint
- [ ] The scene is rendered with Three.js: a flat Mars-coloured plane with visible grid lines, one directional light, an orbit camera with zoom
- [ ] (0, 0) appears at the south-west corner, with east as x+1 and north as y+1
- [ ] A rover is assembled from primitives (chassis, six wheels, front mast with camera head, rear solar panel) with an arrow on the ground, so its orientation reads from any angle
- [ ] Each command is animated, not teleported; a sequence plays one command after another at a fixed duration from a queue
- [ ] A lost rover stays on its last valid position, turns red and shows a LOST label
- [ ] A side panel lists each rover's state in the brief's output format, using the core's formatter
- [ ] A browser opened mid-session shows the world as it is now, with no replay of past events
- [ ] `create_grid` from an agent resets the scene to the new world
- [ ] Two browsers show the same world
- [ ] Verified by hand: driving a rover from an agent moves it in the open viewer
