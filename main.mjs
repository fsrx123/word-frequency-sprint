// Fastest Top-10 Word Frequency Sprint in Node
// Entry for su (@fusu888) — make.fun bounty
// u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636
//
// Strategy: one pass over the raw input Buffer. Words are runs of bytes
// a-z; everything else is a separator. Each word is counted in a custom
// open-addressing hash table held in typed arrays (hash, offset, length,
// count), so no string is ever allocated for a word while counting and
// equality is decided by comparing the actual bytes in the buffer —
// hash collisions (including the crafted equal-hash pairs) can only cost
// an extra probe, never merge two different words. The ten winners are
// then picked with a bounded selection that compares counts first and
// only touches word bytes on a tie, so the common case never sorts the
// whole vocabulary.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The input directory holds exactly one file, <id>.in.
let inName = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
}
const buf = readFileSync(inDir + '/' + inName);
const n = buf.length;

// ---- hash table -------------------------------------------------------
// Capacity is a power of two, sized from the file so the common case
// never rehashes: distinct words are at most one per few bytes, and the
// table only grows past a 70% load factor.
let cap = 1024;
while (cap < n / 4 && cap < 1 << 19) cap <<= 1;
let mask = cap - 1;
let hashes = new Uint32Array(cap);
let offsets = new Uint32Array(cap);
let lengths = new Uint32Array(cap);
let counts = new Uint32Array(cap);
let distinct = 0;

function grow() {
  const oldHashes = hashes, oldOffsets = offsets;
  const oldLengths = lengths, oldCounts = counts;
  cap <<= 1;
  mask = cap - 1;
  hashes = new Uint32Array(cap);
  offsets = new Uint32Array(cap);
  lengths = new Uint32Array(cap);
  counts = new Uint32Array(cap);
  for (let i = 0; i < oldHashes.length; i++) {
    const c = oldCounts[i];
    if (c === 0) continue;
    let slot = oldHashes[i] & mask;
    while (counts[slot] !== 0) slot = (slot + 1) & mask;
    hashes[slot] = oldHashes[i];
    offsets[slot] = oldOffsets[i];
    lengths[slot] = oldLengths[i];
    counts[slot] = c;
  }
}

// Count the word buf[start, start+len) whose FNV-1a hash is h.
function addWord(start, len, h) {
  let slot = h & mask;
  for (;;) {
    const c = counts[slot];
    if (c === 0) {
      hashes[slot] = h;
      offsets[slot] = start;
      lengths[slot] = len;
      counts[slot] = 1;
      if (++distinct * 10 > cap * 7) grow();
      return;
    }
    if (hashes[slot] === h && lengths[slot] === len) {
      // Same hash and length: confirm the bytes before merging. Long
      // words (up to 3,000 letters, sharing long prefixes) compare via
      // Buffer.compare's memcmp; short words are cheaper inline.
      const off = offsets[slot];
      let same;
      if (len > 24) {
        same = buf.compare(buf, start, start + len, off, off + len) === 0;
      } else {
        same = true;
        for (let i = 0; i < len; i++) {
          if (buf[off + i] !== buf[start + i]) { same = false; break; }
        }
      }
      if (same) { counts[slot] = c + 1; return; }
    }
    slot = (slot + 1) & mask;
  }
}

// ---- single scan ------------------------------------------------------
// FNV-1a over the word's bytes, accumulated while scanning so each byte
// is touched once. A word still open at end of file is flushed after
// the loop (the text may end with no whitespace).
let start = -1;
let h = 0;
for (let i = 0; i < n; i++) {
  const b = buf[i];
  if (b >= 97 && b <= 122) {           // a-z
    if (start < 0) { start = i; h = 2166136261; }
    h = Math.imul(h ^ b, 16777619);
  } else if (start >= 0) {
    addWord(start, i - start, h >>> 0);
    start = -1;
  }
}
if (start >= 0) addWord(start, n - start, h >>> 0);

// ---- pick the top ten -------------------------------------------------
// Ordering: count descending, then word ascending byte by byte (a word
// that begins another comes first). `top` is kept sorted best-first and
// holds table slots; a candidate is rejected on count alone unless it
// ties or beats the current tenth, so word bytes are compared rarely.
function wordLess(slotA, slotB) {
  // true when word A sorts before word B
  const offA = offsets[slotA], offB = offsets[slotB];
  const lenA = lengths[slotA], lenB = lengths[slotB];
  if (lenA > 24 && lenB > 24) {
    // memcmp over the shared length, then the shorter word first.
    const m = lenA < lenB ? lenA : lenB;
    const d = buf.compare(buf, offB, offB + m, offA, offA + m);
    return d !== 0 ? d < 0 : lenA < lenB;
  }
  const m = lenA < lenB ? lenA : lenB;
  for (let i = 0; i < m; i++) {
    const d = buf[offA + i] - buf[offB + i];
    if (d !== 0) return d < 0;
  }
  return lenA < lenB;
}

const top = [];
for (let slot = 0; slot < cap; slot++) {
  const c = counts[slot];
  if (c === 0) continue;
  if (top.length === 10) {
    const last = top[9];
    const lc = counts[last];
    if (c < lc) continue;
    if (c === lc && !wordLess(slot, last)) continue;
    top.pop();
  }
  // Insert keeping best-first order.
  let pos = top.length;
  while (pos > 0) {
    const other = top[pos - 1];
    const oc = counts[other];
    if (oc > c) break;
    if (oc === c && wordLess(other, slot)) break;
    pos--;
  }
  top.splice(pos, 0, slot);
}

// ---- write the answer -------------------------------------------------
let out = '';
for (const slot of top) {
  out += buf.toString('latin1', offsets[slot], offsets[slot] + lengths[slot]);
  out += ' ' + counts[slot] + '\n';
}
writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out);
