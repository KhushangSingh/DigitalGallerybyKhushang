import sharp from 'sharp';
import { HttpError } from './http.js';

export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
const LIMIT = 3000;
const formats = new Set(['jpeg', 'png', 'webp', 'gif', 'tiff', 'heif', 'avif']);
const sharpOptions = { limitInputPixels: 40_000_000, failOn: 'error' };

export async function normalizeWebp(bytes) {
  if (!bytes.length) throw new HttpError(400, 'Choose a readable image file.');
  try {
    const image = sharp(bytes, sharpOptions);
    const input = await image.metadata();
    if (!formats.has(input.format) || !input.width || !input.height) {
      throw new HttpError(415, 'Choose a JPEG, PNG, WebP, GIF, TIFF, or AVIF image.');
    }
    if (input.format === 'webp' && (input.pages ?? 1) === 1 && !input.orientation &&
        !input.exif && !input.iptc && !input.xmp && !input.icc && input.width <= LIMIT && input.height <= LIMIT) {
      await image.stats();
      return { bytes, width: input.width, height: input.height };
    }
    const { data, info } = await image.autoOrient()
      .resize(LIMIT, LIMIT, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (data.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'The converted image is too large.');
    return { bytes: data, width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(422, 'This image could not be decoded or exceeds the pixel limit.');
  }
}
