import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './http.js';
import { databaseConfigured, galleryDatabase } from './mongo.js';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const derive = promisify(scrypt);
const passwordHash = process.env.ARTPROFILE_OWNER_PASSWORD_HASH || '';
const passwordParts = /^([a-f0-9]{32}):([a-f0-9]{128})$/.exec(passwordHash);
const credential = hash(passwordHash);
const sessionCookie = 'artprofile_studio';
const sessionSeconds = 8 * 60 * 60;
const rateWindow = 15 * 60 * 1000;
const maxAttempts = 8;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

export const studioConfigured = databaseConfigured && Boolean(passwordParts);

export function siteOrigin(context) {
  return new URL(process.env.ARTPROFILE_SITE_URL || context.request.url).origin;
}

let authIndexes;
function ensureAuthIndexes(db) {
  authIndexes ??= Promise.all([
    db.collection('studio_sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('studio_login_attempts').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]).catch((error) => {
    authIndexes = undefined;
    throw error;
  });
  return authIndexes;
}

function clientAddress(context) {
  try { return context.clientAddress || 'unknown'; } catch { return 'unknown'; }
}

export async function signInOwner(context, password) {
  if (!studioConfigured || typeof password !== 'string' || password.length > 256) return false;
  const db = galleryDatabase();
  await ensureAuthIndexes(db);

  const attempts = db.collection('studio_login_attempts');
  const attemptId = hash(passwordHash + '\0' + clientAddress(context));
  const now = new Date();
  const expired = { $lte: [{ $ifNull: ['$expiresAt', new Date(0)] }, now] };
  const countAttempt = [
    { $set: {
      expiresAt: { $cond: [expired, new Date(now.valueOf() + rateWindow), '$expiresAt'] },
      count: { $cond: [expired, 1, { $add: ['$count', 1] }] },
    } },
  ];
  let attempt;
  try {
    attempt = await attempts.findOneAndUpdate({ _id: attemptId }, countAttempt, { upsert: true, returnDocument: 'after' });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    attempt = await attempts.findOneAndUpdate({ _id: attemptId }, countAttempt, { returnDocument: 'after' });
  }
  if (!attempt || attempt.count > maxAttempts) throw new HttpError(429, 'Too many sign-in attempts. Try again in 15 minutes.');

  const [, salt, expected] = passwordParts;
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64);
  if (!timingSafeEqual(actual, Buffer.from(expected, 'hex'))) return false;

  const token = randomBytes(32).toString('base64url');
  await db.collection('studio_sessions').insertOne({
    _id: hash(token),
    credential,
    expiresAt: new Date(Date.now() + sessionSeconds * 1000),
  });
  await attempts.deleteOne({ _id: attemptId });
  context.cookies.set(sessionCookie, token, {
    path: '/', maxAge: sessionSeconds, httpOnly: true,
    secure: siteOrigin(context).startsWith('https:'), sameSite: 'lax',
  });
  return true;
}

export async function currentOwner(context) {
  context.response?.headers.set('Cache-Control', 'private, no-store');
  context.response?.headers.set('X-Robots-Tag', 'noindex, nofollow');
  const token = context.cookies.get(sessionCookie)?.value;
  if (!studioConfigured || !tokenPattern.test(token || '')) return null;
  const db = galleryDatabase();
  const session = await db.collection('studio_sessions').findOne({
    _id: hash(token), credential, expiresAt: { $gt: new Date() },
  }, { projection: { _id: 1 } });
  return session ? { db } : null;
}

export async function signOutOwner(context) {
  const token = context.cookies.get(sessionCookie)?.value;
  try {
    if (databaseConfigured && tokenPattern.test(token || '')) {
      await galleryDatabase().collection('studio_sessions').deleteOne({ _id: hash(token) });
    }
  } finally {
    context.cookies.delete(sessionCookie, {
      path: '/', httpOnly: true, secure: siteOrigin(context).startsWith('https:'), sameSite: 'lax',
    });
  }
}

export async function requireOwner(context) {
  const account = await currentOwner(context);
  if (!account) throw new HttpError(401, 'Sign in with the studio owner account.');
  return account;
}
