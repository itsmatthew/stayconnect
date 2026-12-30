// Reading a zip in the browser (docs/specs/photo-sources.md, SRC-4): only the list of files is loaded, then each file as it's
// needed, so a 2 GB export never sits in memory. Handles large (zip64) archives. Nothing is uploaded.

/** One file in an export, still inside its zip or from an unzipped folder. */
export type ExportEntry = { path: string; size: number; read(): Promise<Blob> };

const END = 0x06054b50;
const END64 = 0x06064b50;
const LOCATOR64 = 0x07064b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
const MAX32 = 0xffffffff;

const view = async (b: Blob, from: number, to: number) => new DataView(await b.slice(from, to).arrayBuffer());
const big = (v: DataView, at: number) => Number(v.getBigUint64(at, true));
const bad = () => new Error("not a readable zip");

async function directory(zip: Blob): Promise<{ at: number; size: number }> {
  const tailAt = Math.max(0, zip.size - 65_557);
  const tail = await view(zip, tailAt, zip.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) throw bad();
  const size = tail.getUint32(end + 12, true);
  const at = tail.getUint32(end + 16, true);
  if (size !== MAX32 && at !== MAX32) return { at, size };
  if (end < 20 || tail.getUint32(end - 20, true) !== LOCATOR64) throw bad();
  const end64 = big(tail, end - 20 + 8);
  const v = await view(zip, end64, end64 + 56);
  if (v.byteLength < 56 || v.getUint32(0, true) !== END64) throw bad();
  return { size: big(v, 40), at: big(v, 48) };
}

async function readEntry(zip: Blob, at: number, packed: number, method: number): Promise<Blob> {
  const local = await view(zip, at, at + 30);
  if (local.byteLength < 30 || local.getUint32(0, true) !== LOCAL) throw bad();
  const from = at + 30 + local.getUint16(26, true) + local.getUint16(28, true);
  const data = zip.slice(from, from + packed);
  if (method === 0) return data;
  if (method !== 8) throw bad();
  return new Response(data.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
}

/** The files in a zip. Throws if it isn't one, or didn't finish downloading. */
export async function zipEntries(zip: Blob): Promise<ExportEntry[]> {
  const { at: start, size: length } = await directory(zip);
  const v = await view(zip, start, start + length);
  if (v.byteLength < length) throw bad();
  const text = new TextDecoder();
  const entries: ExportEntry[] = [];
  for (let p = 0; p + 46 <= v.byteLength && v.getUint32(p, true) === ENTRY; ) {
    const method = v.getUint16(p + 10, true);
    let packed = v.getUint32(p + 20, true);
    let size = v.getUint32(p + 24, true);
    const nameLength = v.getUint16(p + 28, true);
    const extraLength = v.getUint16(p + 30, true);
    let at = v.getUint32(p + 42, true);
    const path = text.decode(new Uint8Array(v.buffer, p + 46, nameLength));
    const extraEnd = p + 46 + nameLength + extraLength;
    for (let x = p + 46 + nameLength; x + 4 <= extraEnd; x += 4 + v.getUint16(x + 2, true)) {
      if (v.getUint16(x, true) !== 1) continue;
      // zip64: only the values that didn't fit, in this order.
      let q = x + 4;
      const next = () => big(v, (q += 8) - 8);
      if (size === MAX32) size = next();
      if (packed === MAX32) packed = next();
      if (at === MAX32) at = next();
      break;
    }
    if (!path.endsWith("/")) entries.push({ path, size, read: () => readEntry(zip, at, packed, method) });
    p = extraEnd + v.getUint16(p + 32, true);
  }
  return entries;
}
