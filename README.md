# terse-output-skill: make AI coding agents less verbose (and prove it)

A 250-token skill that makes any coding agent answer short and plain — with a re-runnable benchmark against "Answer concisely.".

```sh
npx skills add NHTanvir/terse-output-skill
# always-on: paste dist/AGENTS.block.md into AGENTS.md or CLAUDE.md
# turn off for one reply: "explain fully"
```

## What it does

One `SKILL.md` with six rules:

- The answer or result comes in the first sentence. No greeting, "let me", recap or apology.
- Bullets over prose, one idea per bullet, no hedges.
- Code, commands, paths, error text, numbers and units stay verbatim.
- Full sentences for security warnings, data loss or irreversible steps.
- At most one question, and only when blocked.
- "explain fully" turns the rules off for one reply.

It uses normal grammar, so the output is safe to paste into client-facing text. The rule body is about 131 tokens today and capped at 250 by `npm run validate`.

## Install

Pick one.

**As a skill** (loaded when the agent decides it applies):

```sh
npx skills add NHTanvir/terse-output-skill
```

Or copy `skills/terse-output/` into your agent's skills folder, for example `.claude/skills/terse-output/`.

**Always on** (loaded every session). Paste the matching block from `dist/`:

| Agent | Paste this | Into |
| --- | --- | --- |
| Codex CLI and other `AGENTS.md` readers | `dist/AGENTS.block.md` | `AGENTS.md` |
| Claude Code | `dist/CLAUDE.block.md` | `CLAUDE.md` |
| Gemini CLI | `dist/GEMINI.block.md` | `GEMINI.md` |
| GitHub Copilot | `dist/copilot-instructions.block.md` | `.github/copilot-instructions.md` |
| Cursor | `dist/terse-output.mdc` | `.cursor/rules/terse-output.mdc` |

Each block sits between `<!-- terse-output:start vX -->` and `<!-- terse-output:end -->`, so upgrading is a find-and-replace. Every block has the same rule text; only the wrapper differs.

For Copilot, the gain is reading time rather than cost, since Copilot bills per request.

## Benchmark

`bench/` compares three arms on 60 fixed developer questions: no instruction, `Answer concisely.`, and this skill. Output tokens come from the API `usage` fields, and each answer is checked for its required facts.

A release ships only if the skill beats `Answer concisely.` by at least 15% in median output tokens with no lower pass rate.

**Results: not yet run.** See [docs/benchmark.md](docs/benchmark.md) for the method and how to run it with your own key.

## Comparison

| | terse-output-skill | caveman |
| --- | --- | --- |
| Scope | Answer style only | Voice skill plus tool-output proxy, model picker, browse compression, extras |
| Rule size | ≤ 250 tokens, checked in CI | About 1,160 input tokens, per its README |
| Style | Plain English, one level | Caveman voice, several levels |
| Install | Copy a file or block | Node CLI that edits agent config |
| Benchmark | 60 prompts × 3 arms, ship gate, not yet run | Its own note: 3% shorter than `Answer concisely.` at the median, n=10 |

Use terse-output-skill when you only want shorter, readable answers at near-zero context cost, with numbers you can re-run. Use [caveman](https://github.com/JuliusBrussee/caveman) when you also want tool-output compression, model routing and its proxy or app; in long tool-heavy sessions that can save more than any answer-style rule. Details: [docs/vs-caveman.md](docs/vs-caveman.md).

## FAQ

- [How do I make Claude Code less verbose?](docs/faq/make-claude-code-less-verbose.md)
- [Does "Answer concisely" work as well as a skill?](docs/faq/answer-concisely-vs-skill.md)
- [How many tokens does an always-on skill cost?](docs/faq/always-on-token-cost.md)
- [How do I make Codex always answer briefly?](docs/faq/codex-always-brief.md)
- [Does terse output lower answer quality?](docs/faq/terse-output-quality.md)

## Development

Node 22 or newer. No runtime dependencies.

```sh
npm ci
npm run build      # regenerate dist/ from SKILL.md
npm run validate   # frontmatter, token budget, required rules, dist in sync
npm test           # node --test, network mocked
npm run lint:md
```

Edit only `skills/terse-output/SKILL.md` and `src/targets.json`; `dist/` is generated.

## What this is not

No proxy, no tool-output compression, no model routing, no prompt rewriting, no hooks or installer, no account, no dashboard. One rule text, one level.

## License

MIT
