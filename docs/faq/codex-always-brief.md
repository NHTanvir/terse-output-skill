# How do I make Codex always answer briefly?

Paste `dist/AGENTS.block.md` into the `AGENTS.md` at your repo root. Codex CLI reads `AGENTS.md` at the start of each session, so the rules apply every time with no extra command.

To turn the rules off for one reply, say "explain fully".

The same block works for other agents that read `AGENTS.md`.
