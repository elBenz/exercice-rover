# 02: Refuse malformed scenarios

**What to build:** A user who passes a scenario with mistakes is told every problem at once, each with its line and what is wrong, and nothing is executed. Understandable input that differs only in letter case or spacing is normalised and accepted. Invalid input is returned by the core as a typed error value (a discriminated union), never thrown. The validation of a command sequence must be reusable on its own, since ticket 03 applies it to commands sent by an agent.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] An unknown orientation is refused, naming the line and the allowed values
- [ ] An unknown command character is refused, naming the line, its position in the sequence and the allowed characters
- [ ] A start position outside the grid is refused, stating the grid bounds
- [ ] Negative or non-integer coordinates are refused
- [ ] A grid corner above 50 on either axis is refused, stating the limit
- [ ] A command sequence longer than 100 is refused, stating the limit
- [ ] A line that matches no expected shape is refused with its line number
- [ ] A scenario with several problems reports all of them together
- [ ] A scenario with any problem executes nothing
- [ ] Lower-case letters and irregular whitespace are normalised and accepted
- [ ] Blank lines are skipped
- [ ] A rover line with no commands is valid and reports its initial state
- [ ] A scenario with a grid and no rovers is valid
- [ ] The command line prints the problems and exits with a non-zero code on refusal
- [ ] One test per refusal reason and per accepted oddity, through the parser's public interface
