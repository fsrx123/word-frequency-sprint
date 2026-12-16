# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/fsrx123/word-frequency-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/fsrx123/word-frequency-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Entry by @fusu888 for the make.fun bounty "Fastest Top-10 Word Frequency
Sprint in Node": read the text in `/input/<id>.in` (lowercase words a-z
separated by whitespace), write the ten most frequent words to
`/output/<id>.out` as `<word> <count>`, count descending then word
ascending. Least CPU time wins.

## How it works

`main.ts` is the entrypoint the Node 22 runtime runs; it imports
`main.mjs`, where the program lives. Node standard library only.

- **One pass over the raw Buffer.** Words are runs of bytes `a`–`z`;
  every other byte is a separator, so spaces, tabs, LFs, CRs and runs
  of them all behave the same, and a word still open at end of file is
  flushed after the loop.
- **No string per word.** Counting uses a custom open-addressing hash
  table in typed arrays (hash, offset, length, count). The FNV-1a hash
  is accumulated during the scan, so each byte is touched once. A probe
  that matches on hash and length still compares the actual bytes in
  the buffer before merging, so equal-hash word pairs are counted
  separately and `constructor` is just another word. Counts are
  32-bit, far past the largest expected count.
- **Long words compare in C.** Words over 24 letters confirm equality
  and tie order through `Buffer.compare` (memcmp) instead of a JS byte
  loop, so 3,000-letter words sharing a 2,999-letter prefix stay cheap.
- **Bounded top-10 selection.** The winners are kept in a sorted
  ten-slot list; a candidate is rejected on count alone unless it
  ties or beats the current tenth, so word bytes are compared only on
  ties and the whole vocabulary is never sorted. Ties at the tenth
  place resolve by ascending byte order, a word that begins another
  coming first.
- Input/output directories come from `MAKEFUN_INPUT_DIR` /
  `MAKEFUN_OUTPUT_DIR`, falling back to `/input` and `/output`.

## Verification

All four kit examples pass byte-for-byte, including the practice test.
Output was also cross-checked against a naive regex + Map + full-sort
implementation on 60 randomized texts covering ties at the tenth
place, fewer than ten distinct words, `constructor`, prefix words
(`ab`/`aba`/`abab`/`abb`/`b`), mixed whitespace runs, leading
whitespace, no trailing whitespace, and long words. On this machine
the entry's own work measured ahead of a latin1-split + Map reference
on both a 1.37 MB prose-like text and a ~4 MB long-word text.

## License

MIT — see `LICENSE`.
