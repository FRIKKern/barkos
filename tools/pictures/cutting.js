/* The cutting room: it runs in a page of its own in Chrome, and finds what has changed from one picture to the next. */

const QUALITY = 0.92; // the words are as sharp as without loss, side by side at full size

/** @type {ImageData | null} the picture before */
let before = null;

/** @param {string} base64 */
const bytesOf = (base64) => Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));

/** @param {ImageBitmap | VideoFrame} image @param {number} w @param {number} h */
function pixelsOf(image, w, h) {
  const paper = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  paper.drawImage(image, 0, 0);
  return paper.getImageData(0, 0, w, h);
}

/** @param {ImageData} pixels @param {number} quality 0 to 1 */
async function asWebp(pixels, quality) {
  const canvas = new OffscreenCanvas(pixels.width, pixels.height);
  canvas.getContext('2d').putImageData(pixels, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return btoa(text);
}

const BLOCK = 16; // px. The picture is packed in blocks this big, and a colour that was in one leaves a trace in all of it

/**
 * The first picture whole, and of the others only the blocks where something isn't as it was. Null when nothing has changed.
 * They are packed with a little loss: Chrome packs without loss in a hurry, and then a film weighs five times as much. @param {string} png
 */
globalThis.cut = async (png) => {
  const image = await createImageBitmap(new Blob([bytesOf(png)], { type: 'image/png' }));
  const { width: w, height: h } = image;
  const now = pixelsOf(image, w, h);
  const [old, fresh] = [before && new Uint32Array(before.data.buffer), new Uint32Array(now.data.buffer)];
  before = now;
  if (!old) return { x: 0, y: 0, w, h, webp: await asWebp(now, QUALITY) };
  const across = Math.ceil(w / BLOCK);
  const changed = new Set();
  for (let i = 0; i < fresh.length; i++) if (fresh[i] !== old[i]) changed.add(Math.floor(Math.floor(i / w) / BLOCK) * across + Math.floor((i % w) / BLOCK));
  if (!changed.size) return null;
  const blocks = [...changed].map((n) => [(n % across) * BLOCK, Math.floor(n / across) * BLOCK]);
  const [left, top] = [0, 1].map((way) => blocks.reduce((least, at) => Math.min(least, at[way]), Infinity));
  const [right, bottom] = [w, h].map((end, way) => Math.min(end, blocks.reduce((most, at) => Math.max(most, at[way] + BLOCK), 0)));
  const part = new ImageData(right - left, bottom - top);
  const drawn = new Uint32Array(part.data.buffer);
  for (const [x, y] of blocks)
    for (let line = y; line < Math.min(h, y + BLOCK); line++) drawn.set(fresh.subarray(line * w + x, line * w + Math.min(w, x + BLOCK)), (line - top) * part.width + x - left);
  return { x: left, y: top, w: part.width, h: part.height, webp: await asWebp(part, QUALITY) };
};

/**
 * Shows a finished film to Chrome itself. How many pictures and ms it has, and how far what is seen at `ms` is from each photograph:
 * 0 to 255 on average. @param {string} webp @param {number} ms @param {string[]} pngs
 */
globalThis.watch = async (webp, ms, pngs) => {
  const decoder = new ImageDecoder({ data: bytesOf(webp), type: 'image/webp' });
  await decoder.tracks.ready;
  const { frameCount } = decoder.tracks.selectedTrack;
  const photographs = await Promise.all(pngs.map((png) => createImageBitmap(new Blob([bytesOf(png)], { type: 'image/png' }))));
  const [{ width: w, height: h }] = photographs;
  let long = 0;
  let seen = null;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const { image } = await decoder.decode({ frameIndex });
    const from = long;
    long += image.duration / 1000;
    if (from <= ms && ms < long) seen = pixelsOf(image, w, h).data;
    image.close();
  }
  const off = seen && photographs.map((one) => pixelsOf(one, w, h).data.reduce((sum, value, i) => sum + Math.abs(value - seen[i]), 0) / seen.length);
  return { pictures: frameCount, ms: long, off };
};
