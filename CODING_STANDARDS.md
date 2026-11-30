# Coding standards

Read during review. Only judgement calls live here; anything mechanical belongs in `biome.json` or `tsconfig.json`.

## Domain rules live in the core

`src/core` is the single source of truth for how the world behaves: movement, turning, bounds, lost rovers, validation limits and their wording. The CLI, server and viewer consume what the core returns (events, resulting rover states, described problems). Flag any code outside `src/core` that recomputes a position, an orientation, a limit or an error message the core already produces.

## Names match the glossary

Identifiers, messages, tool descriptions and comments use the terms in `GLOSSARY.md`, spelled the same way. Flag a synonym for an existing term, and flag a new domain concept that has no glossary entry.
