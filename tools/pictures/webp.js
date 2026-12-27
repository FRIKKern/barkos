/**
 * Puts pictures one after the other in a WebP that moves. Each is a whole WebP of its own, or only what has changed, with the
 * rest see-through. The file is boxes in boxes: a name of four letters, a length, and what is in it.
 * See https://developers.google.com/speed/webp/docs/riff_container
 *
 * @typedef {{ bytes: Buffer, x: number, y: number, w: number, h: number, ms: number }} Picture x and y are even
 */

const MOVES = 0x02;
const SEE_THROUGH = 0x10;
const INSTEAD = 0x02; // it takes the place of what stood there, and isn't laid over it

/** @param {number} value @param {number} length in bytes */
function number(value, length) {
  if (!Number.isInteger(value) || value < 0 || value >= 256 ** length) throw new Error(`${value} is no number for ${length} bytes`);
  const bytes = Buffer.alloc(length);
  bytes.writeUIntLE(value, 0, length);
  return bytes;
}

/** @param {string} name @param {Buffer[]} inside */
function box(name, ...inside) {
  const all = Buffer.concat(inside);
  return Buffer.concat([Buffer.from(name, 'latin1'), number(all.length, 4), all, Buffer.alloc(all.length % 2)]);
}

/** What is in a WebP, box by box. @param {Buffer} file @returns {{ name: string, inside: Buffer }[]} */
export function boxesOf(file) {
  if (file.toString('latin1', 0, 4) !== 'RIFF' || file.toString('latin1', 8, 12) !== 'WEBP') throw new Error('this is no WebP');
  const boxes = [];
  for (let at = 12; at + 8 <= file.length; ) {
    const length = file.readUInt32LE(at + 4);
    if (at + 8 + length > file.length) throw new Error('this WebP is cut short');
    boxes.push({ name: file.toString('latin1', at, at + 4), inside: file.subarray(at + 8, at + 8 + length) });
    at += 8 + length + (length % 2);
  }
  return boxes;
}

/** Only what draws it, without what it says about itself. @param {Buffer} file */
function drawing(file) {
  const parts = boxesOf(file).filter(({ name }) => ['ALPH', 'VP8 ', 'VP8L'].includes(name));
  if (!parts.some(({ name }) => name !== 'ALPH')) throw new Error('there is no picture in this WebP');
  return parts.map(({ name, inside }) => box(name, inside));
}

/** @param {{ w: number, h: number }} size @param {Picture[]} pictures the first is whole, and each of the others is laid over the one before. It goes round for ever @returns {Buffer} */
export function film({ w, h }, pictures) {
  const [first] = pictures;
  if (!first || first.x || first.y || first.w !== w || first.h !== h) throw new Error('the first picture must be whole');
  const frames = pictures.map(({ bytes, x, y, w: wide, h: high, ms }, i) => {
    if (x % 2 || y % 2) throw new Error('a picture must begin on an even place');
    if (x + wide > w || y + high > h) throw new Error('a picture reaches outside');
    return box('ANMF', number(x / 2, 3), number(y / 2, 3), number(wide - 1, 3), number(high - 1, 3), number(ms, 3), number(i ? 0 : INSTEAD, 1), ...drawing(bytes));
  });
  const head = box('VP8X', number(MOVES | SEE_THROUGH, 1), Buffer.alloc(3), number(w - 1, 3), number(h - 1, 3));
  const all = Buffer.concat([Buffer.from('WEBP', 'latin1'), head, box('ANIM', Buffer.alloc(4), number(0, 2)), ...frames]);
  return Buffer.concat([Buffer.from('RIFF', 'latin1'), number(all.length, 4), all]);
}
