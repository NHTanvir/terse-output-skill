# terse-output-skill vs caveman

[caveman](https://github.com/JuliusBrussee/caveman) is the best-known "shorter answers" project for coding agents. This page says plainly where each one fits.

## What caveman does that this does not

- Compresses tool output through a local proxy. In long sessions with lots of tool calls, that can save far more tokens than any answer-style rule, because tool output is often most of the context.
- Picks models for you, compresses browsing, and ships code-mode "Blocks" and other extras.
- Installs into 30+ agents with one `npx @caveman-ai/cli` command.

If you want those, use caveman.

## What this does differently

| | terse-output-skill | caveman |
| --- | --- | --- |
| Scope | One answer-style skill | Voice skill plus proxy, model picker, browse compression, extras |
| Rule size | Body capped at 250 tokens, checked in CI | Its README states about 1,160 input tokens for the voice rules |
| Language | Normal grammar, one level | Caveman voice with several levels |
| Install | Copy one file or one block; no CLI touches your config | Node CLI that finds your agents and edits their config |
| Always-on | Generated blocks for `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot, Cursor | Depends on the agent integration |
| Evidence | 60-prompt, 3-arm harness with a ship gate; results not yet run | Its own note: median 3% shorter than `Answer concisely.`, n=10, measured on the 3.1.0 rules |

## Related caveman issues

- #374 asks for a caveman-only install without the bundled skills. This repo is that by design.
- #573 asks for an always-on mode for Codex. Here, paste `dist/AGENTS.block.md` into `AGENTS.md`.
- #271 asks for a GitHub Copilot plugin. Here, paste `dist/copilot-instructions.block.md` into `.github/copilot-instructions.md`.

## Benchmarks

- This repo: [docs/benchmark.md](benchmark.md). Not yet run.
- caveman: see its README for its own numbers.

Neither project's numbers are re-stated here beyond what each publishes.
