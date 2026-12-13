# How do I make Claude Code less verbose?

Install the skill, or paste the always-on block into `CLAUDE.md`.

- As a skill: `npx skills add NHTanvir/terse-output-skill`, or copy `skills/terse-output/` into `.claude/skills/` in your project or `~/.claude/skills/` for all projects.
- Always on: paste `dist/CLAUDE.block.md` into your project `CLAUDE.md` or `~/.claude/CLAUDE.md`. It loads every session.
- For one long answer, say "explain fully".

The block is wrapped in `<!-- terse-output:start vX -->` and `<!-- terse-output:end -->` markers so you can find and replace it on upgrade.
