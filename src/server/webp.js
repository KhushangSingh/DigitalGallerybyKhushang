import { imageSize } from 'image-size';
import { HttpError } from './http.js';

export const artworkBodyLimit = 4 * 1024 * 1024;
const maxPixels = 40_000_000;

export function readWebpSize(bytes) {
  if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) !== bytes.length - 8) {
    throw new HttpError(415, 'Choose a WebP image.');
  }

  let imageChunks = 0;
  for (let start = 12; start < bytes.length;) {
    if (start + 8 > bytes.length) throw new HttpError(422, 'This WebP file is incomplete.');
    const name = bytes.toString('ascii', start, start + 4);
    const size = bytes.readUInt32LE(start + 4);
    start += 8 + size + (size % 2);
    if (start > bytes.length) throw new HttpError(422, 'This WebP file is incomplete.');
    if (name === 'VP8 ' || name === 'VP8L') imageChunks++;
    if (name === 'ANIM' || name === 'ANMF') throw new HttpError(415, 'Choose a still WebP image.');
  }
  if (imageChunks !== 1) throw new HttpError(422, 'This WebP file has no readable image.');

  let dimensions;
  try { dimensions = imageSize(bytes); } catch {
    throw new HttpError(422, 'This WebP image has invalid dimensions.');
  }
  const { width, height, type } = dimensions;
  if (type !== 'webp' || !width || !height || width * height > maxPixels) {
    throw new HttpError(422, 'Choose a WebP image with no more than 40 megapixels.');
  }
  return { width, height };
}
