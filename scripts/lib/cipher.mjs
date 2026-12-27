// The bytes at the bottom of the profile. The first byte is the key; each
// later byte is xored with the key, which grows by STEP every time.
// The routine in the README is the same thing in x86-64.
export const KEY = 0x5a;
export const STEP = 0x0d;
export const LENGTH = 64;

export function encode(message) {
  const plain = [...Buffer.from(message, 'ascii')];
  if (plain.length !== LENGTH - 1) throw new Error(`The message must be ${LENGTH - 1} characters, not ${plain.length}`);
  return [KEY, ...plain.map((byte, i) => byte ^ ((KEY + STEP * i) & 0xff))];
}

export function decode([key, ...bytes]) {
  return Buffer.from(bytes.map((byte, i) => byte ^ ((key + STEP * i) & 0xff))).toString('ascii');
}

export const hex = byte => byte.toString(16).padStart(2, '0');

/** The listing under the panel: the bytes as text, then the routine. */
export function listing(bytes) {
  const PER_ROW = 16;
  const rows = [];
  for (let i = 0; i < bytes.length; i += PER_ROW) {
    rows.push(`    db ${bytes.slice(i, i + PER_ROW).map(byte => `0x${hex(byte)}`).join(', ')}`);
  }
  return [
    'panel:',
    ...rows,
    '',
    'decode:                         ; rsi = panel, rdi = 63 bytes of room',
    '    lodsb                       ; the lit byte',
    '    mov     bl, al',
    `    mov     ecx, ${LENGTH - 1}`,
    '.next:',
    '    lodsb',
    '    xor     al, bl',
    '    stosb',
    `    add     bl, 0x${hex(STEP)}            ; so guessing one key won't do`,
    '    loop    .next',
    '    ret',
  ].join('\n');
}
