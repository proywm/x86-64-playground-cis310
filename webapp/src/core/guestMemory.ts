/** First writable load segment in an x86-64 ELF executable. */
export function writableSegmentAddress(bytes: Uint8Array, runtimeEntry: bigint): bigint | null {
  if (bytes.length < 64 || bytes[0] !== 0x7f || bytes[1] !== 0x45 ||
      bytes[2] !== 0x4c || bytes[3] !== 0x46 || bytes[4] !== 2 || bytes[5] !== 1) return null;

  const elf = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = elf.getUint16(16, true);
  if ((type !== 2 && type !== 3) || elf.getUint16(18, true) !== 62) return null;

  const table = Number(elf.getBigUint64(32, true));
  const entrySize = elf.getUint16(54, true);
  const count = elf.getUint16(56, true);
  if (entrySize < 56 || table + entrySize * count > bytes.length) return null;

  let writable: bigint | null = null;
  for (let i = 0; i < count; i++) {
    const header = table + i * entrySize;
    const kind = elf.getUint32(header, true);
    // A dynamically loaded PIE starts at the interpreter's entry point.
    if (type === 3 && kind === 3) return null;
    if (kind === 1 && (elf.getUint32(header + 4, true) & 2) &&
        elf.getBigUint64(header + 40, true) > 0n) {
      const address = elf.getBigUint64(header + 16, true);
      if (writable === null || address < writable) writable = address;
    }
  }
  if (writable === null || type === 2) return writable;
  const relocated = writable + runtimeEntry - elf.getBigUint64(24, true);
  return relocated >= 0n && relocated <= 0xffffffffffffffffn ? relocated : null;
}

export function parseGuestAddress(text: string): bigint | null {
  const hex = text.trim().replace(/^0x/i, "");
  return /^[0-9a-f]{1,16}$/i.test(hex) ? BigInt("0x" + hex) : null;
}
