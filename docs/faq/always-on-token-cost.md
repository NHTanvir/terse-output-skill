# How many tokens does an always-on skill cost?

An always-on rule is sent as input on every request, so its size is a fixed cost per turn.

- This skill's body is capped at 250 tokens (estimated as characters / 4) and `npm run validate` fails the build if it grows past that. v0.1.0 is about 131 tokens.
- Prompt caching on many providers makes repeated input cheaper, but the rule still takes context space.
- Output tokens usually cost more per token than input tokens, so a small fixed input can pay for itself if answers get shorter. Whether it does is what [the benchmark](../benchmark.md) measures.
