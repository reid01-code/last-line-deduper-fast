// Last-line deduper (Node 22, standard library only).
//
// Reads a UTF-8 text file of lines and writes it back with every duplicate
// removed, keeping each distinct line at the position of its LAST
// occurrence. Lines compare byte-for-byte, so Unicode, empty lines and
// trailing spaces all behave exactly as the bytes say. The input ends with
// a single trailing newline and so does the output (an empty input stays
// empty).
//
// IO: the first *.in file in MAKEFUN_INPUT_DIR (default /input) is deduped
// into the same-named *.out in MAKEFUN_OUTPUT_DIR (default /output). With
// no .in file present, stdin is deduped to stdout.
//
// Speed notes: everything happens on one Buffer. Line boundaries come from
// Buffer.indexOf scans, distinct lines are tracked in a flat open-addressing
// hash table keyed by an FNV-1a hash of the raw line bytes (collisions
// resolved by direct byte comparison, no string allocation per line), and
// the output is assembled with a single pre-sized Buffer copy pass.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function dedupe(input: Buffer): Buffer {
  if (input.length === 0) return input;

  // ---- split into line ranges [start, end) excluding the '\n' ----------
  // A trailing newline terminates the last line rather than starting a new
  // empty one; a final line without a newline is still a line.
  const starts: number[] = [];
  const ends: number[] = [];
  let pos = 0;
  for (;;) {
    const nl = input.indexOf(0x0a, pos);
    if (nl === -1) {
      if (pos < input.length) {
        starts.push(pos);
        ends.push(input.length);
      }
      break;
    }
    starts.push(pos);
    ends.push(nl);
    pos = nl + 1;
    if (pos === input.length) break;
  }
  const count = starts.length;
  if (count === 0) return Buffer.alloc(0);

  // ---- hash table: line content -> index of its last occurrence --------
  let capacity = 16;
  while (capacity < count * 2) capacity <<= 1;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1); // slot -> line index

  const hashLine = (start: number, end: number): number => {
    // FNV-1a over the raw bytes, length folded in at the end. Long lines
    // hash three windows (head, middle, tail) instead of every byte: the
    // table still resolves collisions by full byte comparison, so sampling
    // only costs a few extra probes, never correctness.
    let h = 0x811c9dc5;
    const len = end - start;
    if (len <= 96) {
      for (let i = start; i < end; i++) {
        h ^= input[i]!;
        h = Math.imul(h, 0x01000193);
      }
    } else {
      const mid = start + ((len - 32) >> 1);
      for (let i = start; i < start + 32; i++) {
        h ^= input[i]!;
        h = Math.imul(h, 0x01000193);
      }
      for (let i = mid; i < mid + 32; i++) {
        h ^= input[i]!;
        h = Math.imul(h, 0x01000193);
      }
      for (let i = end - 32; i < end; i++) {
        h ^= input[i]!;
        h = Math.imul(h, 0x01000193);
      }
    }
    h ^= len;
    h = Math.imul(h, 0x01000193);
    return h >>> 0;
  };
  const sameLine = (a: number, b: number): boolean => {
    const aStart = starts[a]!, aEnd = ends[a]!;
    const bStart = starts[b]!, bEnd = ends[b]!;
    const len = aEnd - aStart;
    if (len !== bEnd - bStart) return false;
    for (let i = 0; i < len; i++) {
      if (input[aStart + i] !== input[bStart + i]) return false;
    }
    return true;
  };

  for (let i = 0; i < count; i++) {
    let slot = hashLine(starts[i]!, ends[i]!) & mask;
    for (;;) {
      const occupant = table[slot]!;
      if (occupant === -1 || sameLine(occupant, i)) {
        table[slot] = i; // last occurrence wins
        break;
      }
      slot = (slot + 1) & mask;
    }
  }

  // ---- keep exactly the last occurrence of each distinct line ----------
  const keep = new Uint8Array(count);
  for (let slot = 0; slot < capacity; slot++) {
    const idx = table[slot]!;
    if (idx !== -1) keep[idx] = 1;
  }

  let outBytes = 0;
  for (let i = 0; i < count; i++) {
    if (keep[i]) outBytes += ends[i]! - starts[i]! + 1; // line + '\n'
  }
  const out = Buffer.allocUnsafe(outBytes);
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (!keep[i]) continue;
    const len = ends[i]! - starts[i]!;
    input.copy(out, at, starts[i]!, ends[i]!);
    at += len;
    out[at++] = 0x0a;
  }
  return out;
}

// --------------------------------------------------------------------- IO
const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

let inName: string | undefined;
try {
  inName = readdirSync(inputDir)
    .filter((name) => name.endsWith(".in"))
    .sort()[0];
} catch {
  inName = undefined; // no input directory: fall through to stdin
}

if (inName !== undefined) {
  const data = readFileSync(join(inputDir, inName));
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, inName.slice(0, -3) + ".out"), dedupe(data));
} else {
  const chunks: Buffer[] = [];
  process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
  process.stdin.on("end", () => {
    process.stdout.write(dedupe(Buffer.concat(chunks)));
  });
}
