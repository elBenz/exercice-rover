# 05: Run a scenario from the viewer

**What to build:** A user pastes a scenario into the viewer, presses Run, and watches the rovers execute it in the 3D scene, with the final states shown in the panel. A malformed scenario shows its problems in the page and changes nothing. The server gains a scenario endpoint that uses the same core parsing and execution as the command line.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] The viewer has a textarea and one Run button, and no other controls
- [ ] Running a valid scenario replaces the whole world; rovers get ids in file order
- [ ] The scene shows the rovers at their initial states, then animates their commands sequentially
- [ ] The panel shows the same final states the command line prints for that scenario
- [ ] A refused scenario lists every problem with its line in the page
- [ ] A refused scenario leaves the current world and scene untouched
- [ ] Other connected browsers see the scenario play too
- [ ] Verified by hand with both examples from the brief
