import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const sources = ['artworks', 'book-covers'];
const formats = new Set(['.jpg', '.jpeg', '.jpe', '.jfif', '.png', '.apng', '.tif', '.tiff', '.avif', '.heic', '.heif', '.gif', '.svg']);
const output = 'artwork-webp';

function generatedPath(sourcePath) {
  const extension = extname(sourcePath);
  const [name, ...parents] = sourcePath.slice(0, -extension.length).split('/').reverse();
  const safePart = (part) => {
    if (/^[a-z0-9_-]+$/.test(part)) return part;
    const safe = part.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'image';
    return safe + '-' + createHash('sha256').update(part).digest('hex').slice(0, 8);
  };
  const relative = [...parents.reverse(), name].map(safePart).join('/');
  return output + '/' + relative + '-' + extension.slice(1).toLowerCase() + '.webp';
}

export function webpArtworkUrl(url) {
  if (typeof url !== 'string' || !sources.some((dir) => url.startsWith('/' + dir + '/')) ||
      !formats.has(extname(url).toLowerCase())) return url;
  return '/' + generatedPath(url.slice(1));
}

function withinPublic(root, file) {
  const parts = relative(root, file).split(sep);
  return !isAbsolute(parts[0]) && sources.includes(parts[0]) && !parts.includes('..') &&
    formats.has(extname(file).toLowerCase()) ? parts.join('/') : null;
}

async function sourceFiles(root) {
  const results = [];
  for (const dir of sources) {
    const path = resolve(root, dir);
    const entries = await readdir(path, { withFileTypes: true, recursive: true }).catch((error) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const entry of entries) {
      const file = resolve(entry.parentPath, entry.name);
      if (entry.isFile() && withinPublic(root, file)) results.push(file);
    }
  }
  return results;
}

async function convert(root, file) {
  const local = withinPublic(root, file);
  if (!local) return false;
  const target = resolve(root, generatedPath(local));
  const original = await stat(file);
  const cached = await stat(target).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (cached?.mtimeMs >= original.mtimeMs && cached.size > 0) return false;

  await mkdir(dirname(target), { recursive: true });
  const temp = target + '.' + randomUUID() + '.tmp';
  try {
    await sharp(file, { limitInputPixels: 60_000_000, failOn: 'error' }).autoOrient()
      .resize(3200, 3200, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90, effort: 4 }).toFile(temp);
    await rename(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
  return true;
}

async function convertAll(root) {
  const files = await sourceFiles(root);
  for (let index = 0; index < files.length; index += 4) {
    await Promise.all(files.slice(index, index + 4).map((file) => convert(root, file)));
  }
}

export default function artworkWebp() {
  let root;
  return {
    name: 'artprofile-artwork-webp',
    hooks: {
      'astro:config:done': ({ config }) => { root = fileURLToPath(config.publicDir); },
      'astro:build:start': async () => convertAll(root),
      'astro:server:setup': async ({ server, logger }) => {
        await convertAll(root);
        function sync(file) {
          if (!withinPublic(root, file)) return;
          convert(root, file).catch((error) => logger.error('Artwork conversion failed for ' + file + ': ' + error.message));
        }
        server.watcher.on('add', sync);
        server.watcher.on('change', sync);
      },
      'astro:build:done': async ({ dir }) => {
        const built = fileURLToPath(dir);
        const files = await sourceFiles(root);
        if (!files.length) return;
        const sample = generatedPath(withinPublic(root, files[0]));
        const publicOutput = await stat(resolve(built, sample)).then(() => built, () => resolve(built, 'client'));
        for (const file of files) {
          const local = withinPublic(root, file);
          await stat(resolve(publicOutput, generatedPath(local)));
          await rm(resolve(publicOutput, local), { force: true });
        }
      },
    },
  };
}
