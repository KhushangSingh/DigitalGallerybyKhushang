export const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
const MAX_EDGE = 3000;
const MAX_PIXELS = 40_000_000;

export async function isWebpBlob(blob) {
  if (!(blob instanceof Blob) || blob.size < 16 || blob.size > MAX_IMAGE_BYTES) return false;
  const bytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const name = String.fromCharCode(...bytes);
  return name.startsWith('RIFF') && name.slice(8, 15) === 'WEBPVP8';
}

export async function encodeBrowserWebp(file, maxBytes = MAX_IMAGE_BYTES) {
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error('Choose an image smaller than 16 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height || width * height > MAX_PIXELS) throw new Error('The image is too large to convert.');
    const scale = Math.min(1, MAX_EDGE / width, MAX_EDGE / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image conversion is unavailable.');
    for (;;) {
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const imageBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .88));
      if (imageBlob?.type !== 'image/webp') throw new Error('Could not create a WebP image.');
      if (imageBlob.size <= maxBytes && await isWebpBlob(imageBlob)) {
        return { image: imageBlob, dimensions: canvas.width + ' × ' + canvas.height };
      }
      if (Math.max(canvas.width, canvas.height) <= 320 || imageBlob.size <= maxBytes) {
        throw new Error('Could not create a WebP image within the upload limit.');
      }
      canvas.width = Math.max(1, Math.floor(canvas.width * .75));
      canvas.height = Math.max(1, Math.floor(canvas.height * .75));
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
