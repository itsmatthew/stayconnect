// A small zip writer for tests: stored or deflated files, optionally with zip64 records.
import { crc32, deflateRawSync } from "node:zlib";

export type ZipItem = { path: string; data: string; deflate?: boolean };

export function makeZip(items: readonly ZipItem[], name = "export.zip", { zip64 = false } = {}): File {
  const out: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  const push = (b: Buffer) => {
    out.push(b);
    at += b.length;
  };
  for (const i of items) {
    const raw = Buffer.from(i.data);
    const data = i.deflate ? deflateRawSync(raw) : raw;
    const path = Buffer.from(i.path);
    const start = at;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(i.deflate ? 8 : 0, 8);
    local.writeUInt16LE(path.length, 26);
    push(local);
    push(path);
    push(data);
    const extra = Buffer.alloc(zip64 ? 28 : 0);
    if (zip64) {
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(24, 2);
      [raw.length, data.length, start].forEach((n, k) => extra.writeBigUInt64LE(BigInt(n), 4 + k * 8));
    }
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(i.deflate ? 8 : 0, 10);
    c.writeUInt32LE(crc32(raw), 16);
    c.writeUInt32LE(zip64 ? 0xffffffff : data.length, 20);
    c.writeUInt32LE(zip64 ? 0xffffffff : raw.length, 24);
    c.writeUInt16LE(path.length, 28);
    c.writeUInt16LE(extra.length, 30);
    c.writeUInt32LE(zip64 ? 0xffffffff : start, 42);
    central.push(c, path, extra);
  }
  const start = at;
  central.forEach(push);
  const size = at - start;
  if (zip64) {
    const end64 = Buffer.alloc(56);
    end64.writeUInt32LE(0x06064b50, 0);
    end64.writeBigUInt64LE(BigInt(size), 40);
    end64.writeBigUInt64LE(BigInt(start), 48);
    const locator = Buffer.alloc(20);
    locator.writeUInt32LE(0x07064b50, 0);
    locator.writeBigUInt64LE(BigInt(at), 8);
    push(end64);
    push(locator);
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(zip64 ? 0xffffffff : size, 12);
  end.writeUInt32LE(zip64 ? 0xffffffff : start, 16);
  push(end);
  return new File([new Uint8Array(Buffer.concat(out))], name, { type: "application/zip" });
}
