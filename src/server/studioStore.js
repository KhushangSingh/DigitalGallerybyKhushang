import { createHash } from 'node:crypto';
import { z } from 'astro/zod';
import { legacyGallery } from '../data/profileContent.js';
import { TABLETOPS } from '../utils/tabletops.js';
import { HttpError } from './http.js';
import { publicDatabase, studioConfigured } from './studioAuth.js';
import { artworkBodyLimit, normalizeWebp } from './webp.js';

const bucket = 'artprofile-artwork';
const keyPattern = /^[a-f0-9]{64}\.webp$/;
const localImage = /^\/(?:book-covers|artworks|artwork-webp\/(?:book-covers|artworks))\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.webp$/i;
const mediaImage = /^\/media\/[a-f0-9]{64}\.webp$/;
const image = z.string().max(250).refine((value) => localImage.test(value) || mediaImage.test(value), 'Choose an image from the gallery.');
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/);
const text = (max = 150) => z.string().trim().max(max).default('');
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
const frame = z.object({
  x: z.number().min(-50000).max(50000), y: z.number().min(-50000).max(50000),
  zoom: z.number().min(1).max(4), rotation: z.number().min(-180).max(180),
});

const page = z.object({
  id,
  title: z.string().trim().min(1).max(256),
  artist: text().optional(), year: text(20).optional(), medium: text().optional(), dimensions: text(80).optional(),
  notes: text(1200).optional(), description: text(500).optional(),
  image, frame: frame.optional(),
});
const book = z.object({
  id,
  title: z.string().trim().min(1).max(120),
  visible: z.boolean().default(true),
  artist: text().optional(), year: text(20).optional(), category: text().optional(), medium: text().optional(),
  dimensions: text(80).optional(), description: text(1200), startDate: text(40).optional(), endDate: text(40).optional(),
  quotation: text(500).optional(), quoteAuthor: text().optional(),
  cover: z.object({
    image: image.nullable(), spineColor: color, spineTextColor: color.optional(),
    coverBorderColor: color.optional(), accentColor: color.optional(), paperTint: color.optional(), label: text(60).optional(),
  }),
  colophon: z.object({ edition: text(), paperType: text() }).optional(),
  pages: z.array(page).max(150).refine((pages) => new Set(pages.map(({ id }) => id)).size === pages.length),
});
const contentSchema = z.object({
  profile: z.object({
    name: z.string().trim().min(1).max(75),
    description: text(300),
    theme: z.enum(['light', 'dark']),
    tabletop: z.string().refine((choice) => TABLETOPS.some(({ id }) => choice === id)),
  }),
  books: z.array(book).max(60).refine((books) => new Set(books.map(({ id }) => id)).size === books.length),
});
const saveSchema = z.object({
  revision: z.number().int().min(0).max(2147483646),
  publish: z.boolean(),
  content: contentSchema,
});

export async function liveGallery() {
  if (!studioConfigured) return legacyGallery();
  const { data, error } = await publicDatabase().from('art_profile_live').select('content').eq('id', 1).maybeSingle();
  if (error) throw new HttpError(503, 'The gallery is temporarily unavailable.');
  return data?.content ?? legacyGallery();
}

export async function draftGallery(db) {
  const [draft, live] = await Promise.all([
    db.from('art_profile_draft').select('content,revision').eq('id', 1).maybeSingle(),
    db.from('art_profile_live').select('revision,published_at').eq('id', 1).maybeSingle(),
  ]);
  if (draft.error || live.error) throw new HttpError(503, 'The studio could not load the gallery.');
  return {
    content: draft.data?.content ?? legacyGallery(),
    revision: draft.data?.revision ?? 0,
    liveRevision: live.data?.revision ?? 0,
    publishedAt: live.data?.published_at ?? null,
  };
}

export async function saveDraft(db, raw) {
  const result = saveSchema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join(' / ');
    throw new HttpError(400, 'Check ' + (path || 'the gallery fields') + '. ' + issue.message);
  }
  const { content, revision, publish } = result.data;
  const resultSave = await db.rpc('save_art_profile', { p_expected: revision, p_content: content, p_publish: publish });
  if (resultSave.error?.code === '40001') {
    throw new HttpError(409, 'The gallery changed in another tab. Reopen the studio before saving again.');
  }
  if (resultSave.error?.code === '22023') {
    throw new HttpError(400, 'One or more images are unavailable. Check your pages and covers.');
  }
  if (resultSave.error) throw resultSave.error;
  return { revision: resultSave.data, content };
}

export async function saveArtwork(db, upload) {
  const { bytes, width, height } = await normalizeWebp(upload, artworkBodyLimit);
  const key = createHash('sha256').update(bytes).digest('hex') + '.webp';
  const store = db.storage.from(bucket);
  const { error } = await store.upload(key, bytes, { upsert: false, contentType: 'image/webp' });
  if (error) {
    const { data, error: checkError } = await store.exists(key);
    if (checkError || !data) throw error;
  }
  return { image: '/media/' + key, width, height };
}

export async function artworkResponse(db, key, draft, request) {
  if (!keyPattern.test(key || '')) throw new HttpError(404, 'Image unavailable.');
  const store = db.storage.from(bucket);
  const etag = '"' + key + '"';
  const headers = new Headers({
    'Cache-Control': draft ? 'private, no-store' : 'public, max-age=0, must-revalidate',
    'Content-Type': 'image/webp',
    'X-Content-Type-Options': 'nosniff',
  });
  if (!draft) {
    const manifest = await db.from('art_profile_live').select('id').eq('id', 1).contains('media', [key]).maybeSingle();
    if (manifest.error) throw new HttpError(503, 'Artwork is temporarily unavailable.');
    if (!manifest.data) throw new HttpError(404, 'Image unavailable.');
    headers.set('ETag', etag);
    if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  }

  const { data, error } = await store.download(key);
  if (error || !data) throw new HttpError(404, 'Image unavailable.');
  if (data.size > artworkBodyLimit) {
    const artwork = await normalizeWebp(Buffer.from(await data.arrayBuffer()), artworkBodyLimit);
    return new Response(artwork.bytes, { headers });
  }
  return new Response(data, { headers });
}
