# Benchmark

The benchmark answers one question: does this skill make answers shorter than just saying `Answer concisely.`, without dropping facts?

## Status

Not yet run. No results are published for v0.1.0. The harness is complete and tested with mocked network calls; the table below fills in when the owner runs it by hand with a real API key.

## Method

- **Prompts:** `bench/prompts.jsonl` holds 60 fixed developer questions, 12 each for debug, explain, review, shell and git. Each has 1 to 3 `must_include` terms that a correct answer contains.
- **Arms:** `none` (no system prompt), `concise` (system prompt `Answer concisely.`), `skill` (system prompt = the `SKILL.md` body).
- **Tokens:** taken from the API response, `usage.output_tokens` (Anthropic) or `usage.completion_tokens` (OpenAI-compatible). No local tokenizer guesses.
- **Quality:** an answer passes when it contains every `must_include` term, case-insensitive. This is a floor check, not a full grade.
- **Stats:** median output tokens per arm, pass rate, and a bootstrap 95% confidence interval for the median (2,000 resamples, fixed seed, so re-scoring gives the same numbers).

## Ship gate

A release ships only when, on the same model:

1. the `skill` median is at least 15% below the `concise` median, and
2. the `skill` pass rate is not lower than the `concise` pass rate.

If the gate fails, the miss is written here instead of hidden.

## Run it yourself

```sh
export ANTHROPIC_API_KEY=...
node bench/run.mjs --provider anthropic --model <model-id>
node bench/score.mjs bench/raw/<date>-<model-id>.json
```

For any OpenAI-compatible endpoint (OpenAI, a local server, a gateway):

```sh
export OPENAI_API_KEY=...
node bench/run.mjs --provider openai --model <model-id> --base-url http://localhost:11434/v1
```

Flags: `--n 10` runs only the first 10 prompts, `--arms concise,skill` picks arms, `--out file.json` sets the raw output path. Keys are read from the environment only. The bench never runs in CI.

`score.mjs` writes `bench/results/<version>-<model>.json` and `.md`, and appends rows to the table below.

## Results

<!-- bench:start -->
| model | arm | median output tokens | pass rate | 95% CI | skill version | date |
| --- | --- | --- | --- | --- | --- | --- |
<!-- bench:end -->
