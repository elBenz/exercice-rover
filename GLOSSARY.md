# Mars Rover

Rovers receive commands and move across a rectangular area of the Martian surface.

## Language

**Grid**:
The rectangle of valid positions, defined by its north-east corner (maxX, maxY); the south-west corner is (0, 0) and both corners are inclusive. Several rovers may share a position.
_Avoid_: Map, board, width, height, size

**Rover**:
A robot on the grid with a position (x, y) and an orientation.
_Avoid_: Robot, vehicle

**Orientation**:
The cardinal direction a rover faces: N, E, S or W. East is x+1, north is y+1.
_Avoid_: Direction, heading

**Command**:
A single instruction to a rover: F (forward one cell), L (turn left 90°) or R (turn right 90°).
_Avoid_: Instruction, move, action

**Lost**:
The permanent state of a rover that moved off the grid. It keeps its last valid position and orientation and accepts no further commands.
_Avoid_: Dead, out of bounds, crashed

**Scenario**:
A grid definition followed by rovers, each with an initial state and a command sequence, executed one rover after another.
_Avoid_: Input file, program
