# Does terse output lower answer quality?

It can, which is why the skill and the benchmark guard against it.

- The skill never shortens code, commands, paths, error text, numbers or units.
- Security warnings, data loss and irreversible steps get full sentences.
- The benchmark checks each answer for required facts (`must_include`). The ship gate fails if the skill's pass rate is lower than plain `Answer concisely.`.

The fact check is a floor, not a full grade: it catches dropped facts, not every kind of worse answer. If you need depth for one reply, say "explain fully".

Results: not yet run. See [the benchmark page](../benchmark.md).
