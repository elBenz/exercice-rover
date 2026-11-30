# 01: Run a valid scenario from the command line

**What to build:** A user passes a scenario file to a command and gets one line per rover in the brief's exact output format. This is the first full path through the project, so it also sets up the package: strict TypeScript, the test runner, lint and format. The domain core is pure and immutable: applying a command to a world returns a new world and one event (moved, turned, lost, or ignored for a rover already lost). Only well-formed scenarios are in scope here; refusals come in ticket 02. See the spec (`../spec.md`) and `GLOSSARY.md` for the vocabulary.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The package builds and type-checks under strict TypeScript, with test, lint and format scripts
- [ ] Orientation and command are closed union types; coordinates and rover ids are branded
- [ ] F moves a rover one position forward in each of the four orientations (east is x+1, north is y+1)
- [ ] L and R turn a rover 90° without moving it
- [ ] The north-east corner of the grid is a valid position (inclusive bounds)
- [ ] A rover moving off any edge becomes lost and keeps its last valid position and orientation
- [ ] A lost rover ignores every remaining command
- [ ] Several rovers may share a position, and a lost rover leaves nothing that affects later rovers
- [ ] Rovers in a scenario run sequentially in file order
- [ ] Each rule above has its own named test, written against the core's public functions only
- [ ] The command prints `(x, y, O)` per rover, with ` LOST` appended for a lost rover
- [ ] Golden tests: both examples from the brief produce exactly the expected text
- [ ] The core performs no I/O and never throws for domain reasons
