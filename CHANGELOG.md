# Changelog

## Unreleased

## 0.1.0

- First release of the `terse-output` skill: answer first, no filler, code and numbers kept verbatim, full sentences for safety warnings, and an "explain fully" off switch.
- Generated always-on blocks for `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` and `.cursor/rules/terse-output.mdc`.
- Validator that keeps the skill body under 250 tokens and the generated blocks in sync.
- Benchmark harness: 60 dev questions, three arms, median output tokens, pass rate, bootstrap 95% CI and a 15% ship gate. Not yet run against a live model.
