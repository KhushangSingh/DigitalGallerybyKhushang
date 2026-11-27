import { createHash } from 'node:crypto';
import { Binary } from 'mongodb';
import { z } from 'astro/zod';
import { legacyGallery } from '../data/profileContent.js';
import { TABLETOPS } from '../utils/tabletops.js';
import { HttpError } from './http.js';
import { databaseConfigured, galleryDatabase } from './mongo.js';
import { readWebpSize } from './webp.js';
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
  revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1).max(2147483646),
  publish: z.boolean(),
  content: contentSchema,
});

const galleryId = 'artprofile';

function artworkKeys(content) {
  const keys = new Set();
  for (const book of content.books) {
    for (const path of [book.cover.image, ...book.pages.map((entry) => entry.image)]) {
      if (path?.startsWith('/media/')) keys.add(path.slice('/media/'.length));
    }
  }
  return [...keys];
}

export async function liveGallery() {
  if (!databaseConfigured) return legacyGallery();
  const gallery = await galleryDatabase().collection('galleries').findOne({ _id: galleryId }, { projection: { 'live.content': 1 } });
  return gallery?.live?.content ?? legacyGallery();
}

export async function draftGallery(db) {
  const state = await db.collection('galleries').findOne(
    { _id: galleryId }, { projection: { draft: 1, revision: 1, 'live.revision': 1, 'live.publishedAt': 1 } },
  );
  return {
    content: state?.draft ?? legacyGallery(),
    revision: state?.revision ?? 0,
    liveRevision: state?.live?.revision ?? 0,
    publishedAt: state?.live?.publishedAt ?? null,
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
  const keys = artworkKeys(content);
  if (keys.length) {
    const found = await db.collection('artwork').countDocuments({ _id: { $in: keys } });
    if (found !== keys.length) throw new HttpError(400, 'One or more images are unavailable. Check your pages and covers.');
  }

  const now = new Date();
  const updated = { draft: content, revision: revision + 1, updatedAt: now };
  if (publish) {
    const publicContent = {
      ...content,
      books: content.books.filter((book) => book.visible).map(({ visible, ...book }) => book),
    };
    updated.live = { content: publicContent, revision: updated.revision, media: artworkKeys(publicContent), publishedAt: now };
  }
  const galleries = db.collection('galleries');
  if (revision === 0) {
    try {
      await galleries.insertOne({ _id: galleryId, ...updated });
      return { revision: updated.revision, content };
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  } else {
    const saved = await galleries.updateOne({ _id: galleryId, revision }, { $set: updated });
    if (saved.matchedCount) return { revision: updated.revision, content };
  }
  throw new HttpError(409, 'The gallery changed in another tab. Reopen the studio before saving again.');
}

export async function saveArtwork(db, bytes) {
  const { width, height } = readWebpSize(bytes);
  const key = createHash('sha256').update(bytes).digest('hex') + '.webp';
  try {
    await db.collection('artwork').updateOne(
      { _id: key },
      { $setOnInsert: { bytes: new Binary(bytes), width, height, createdAt: new Date() } },
      { upsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  return { image: '/media/' + key, width, height };
}

export async function artworkResponse(db, key, draft, request) {
  if (!keyPattern.test(key || '')) throw new HttpError(404, 'Image unavailable.');
  const etag = '"' + key + '"';
  const headers = new Headers({
    'Cache-Control': draft ? 'private, no-store' : 'public, max-age=0, must-revalidate',
    'Content-Type': 'image/webp',
    'X-Content-Type-Options': 'nosniff',
  });
  if (!draft) {
    const published = await db.collection('galleries').findOne({ _id: galleryId, 'live.media': key }, { projection: { _id: 1 } });
    if (!published) throw new HttpError(404, 'Image unavailable.');
    headers.set('ETag', etag);
    if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  }

  const artwork = await db.collection('artwork').findOne({ _id: key }, { projection: { bytes: 1 } });
  if (!artwork) throw new HttpError(404, 'Image unavailable.');
  return new Response(artwork.bytes.value(), { headers });
}
