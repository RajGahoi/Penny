// Fuzz runs are deterministic: a fixed seed makes a failure reproducible, and the PR run count is
// small while nightly raises it with PENNY_FUZZ_RUNS. No Math.random anywhere in the suite.
export const FUZZ_RUNS = Number(process.env.PENNY_FUZZ_RUNS ?? 50);
export const FUZZ_SEED = Number(process.env.PENNY_FUZZ_SEED ?? 20260101);

export const fuzzOptions = { seed: FUZZ_SEED, numRuns: FUZZ_RUNS } as const;

/** A fast two-entry zip builder for malformed-workbook cases, with optional lying size fields. */
export function buildZip(
  entries: {
    name: string;
    data: Uint8Array;
    method?: 0 | 8;
    compressedSize?: number;
    uncompressedSize?: number;
  }[],
): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const n = enc.encode(entry.name);
    const method = entry.method ?? 0;
    const compressed = entry.compressedSize ?? entry.data.length;
    const uncompressed = entry.uncompressedSize ?? entry.data.length;

    const local = new Uint8Array(30 + n.length + entry.data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, compressed, true);
    lv.setUint32(22, uncompressed, true);
    lv.setUint16(26, n.length, true);
    local.set(n, 30);
    local.set(entry.data, 30 + n.length);

    const cd = new Uint8Array(46 + n.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, compressed, true);
    cv.setUint32(24, uncompressed, true);
    cv.setUint16(28, n.length, true);
    cv.setUint32(42, offset, true);
    cd.set(n, 46);

    locals.push(local);
    central.push(cd);
    offset += local.length;
  }

  const cdSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const part of [...locals, ...central, end]) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}
