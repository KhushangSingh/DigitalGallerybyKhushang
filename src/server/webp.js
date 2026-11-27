import sharp from 'sharp';
import { HttpError } from './http.js';

export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
export const artworkBodyLimit = process.env.VERCEL === '1' ? 4 * 1024 * 1024 : MAX_IMAGE_BYTES;
const LIMIT = 3000;
const formats = new Set(['jpeg', 'png', 'webp', 'gif', 'tiff', 'heif', 'avif']);
const sharpOptions = { limitInputPixels: 40_000_000, failOn: 'error' };

export async function normalizeWebp(bytes, maxBytes = MAX_IMAGE_BYTES) {
  if (!bytes.length) throw new HttpError(400, 'Choose a readable image file.');
  try {
    const image = sharp(bytes, sharpOptions);
    const input = await image.metadata();
    if (!formats.has(input.format) || !input.width || !input.height) {
      throw new HttpError(415, 'Choose a JPEG, PNG, WebP, GIF, TIFF, or AVIF image.');
    }
    if (bytes.length <= maxBytes && input.format === 'webp' && (input.pages ?? 1) === 1 && !input.orientation &&
        !input.exif && !input.iptc && !input.xmp && !input.icc && input.width <= LIMIT && input.height <= LIMIT) {
      await image.stats();
      return { bytes, width: input.width, height: input.height };
    }
    let edge = LIMIT;
    for (;;) {
      const { data, info } = await image.clone().autoOrient()
        .resize(edge, edge, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      if (data.length <= maxBytes) return { bytes: data, width: info.width, height: info.height };
      edge = Math.floor(Math.max(info.width, info.height) * .75);
      if (edge < 320) throw new HttpError(413, 'The converted image is too large.');
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(422, 'This image could not be decoded or exceeds the pixel limit.');
  }
}
