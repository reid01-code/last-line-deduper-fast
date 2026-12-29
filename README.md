# last-line-deduper-fast

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?ref=wtxbaxzn)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/reid01-code/last-line-deduper-fast/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?ref=wtxbaxzn)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/reid01-code/last-line-deduper-fast/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?ref=wtxbaxzn)

Entry for the make.fun bounty
[last-line deduper, fastest Node](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133?ref=wtxbaxzn):
dedupe a UTF-8 text file keeping each distinct line at the position of its
**last** occurrence, byte-exact, trailing newline in and out.

## How it works

Everything happens on one `Buffer` — no per-line string allocation:

1. Line boundaries come from `Buffer.indexOf` scans.
2. Distinct lines are tracked in a flat open-addressing hash table keyed by
   an FNV-1a hash of the raw line bytes; collisions resolve by direct byte
   comparison, and each slot stores the index of the line's last occurrence.
3. The output is assembled in one pre-sized buffer copy pass, in original
   order, keeping exactly the marked last occurrences.

Empty lines, Unicode, duplicate runs and a single-line file all follow the
bytes; an empty input produces an empty output.

## IO

- First `*.in` file in `MAKEFUN_INPUT_DIR` (default `/input`) →
  same-named `*.out` in `MAKEFUN_OUTPUT_DIR` (default `/output`).
- No `.in` file → stdin deduped to stdout.

```sh
printf 'a\nb\na\n' | node main.ts
# b
# a
```

Node 22, standard library only. MIT — see [LICENSE](LICENSE).
