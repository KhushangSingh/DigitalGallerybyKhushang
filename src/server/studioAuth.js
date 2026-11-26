import { createServerClient, parseCookieHeader } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { HttpError } from './http.js';

const url = process.env.ARTPROFILE_SUPABASE_URL;
const key = process.env.ARTPROFILE_SUPABASE_PUBLISHABLE_KEY;
export const studioConfigured = Boolean(url && key);

if (Boolean(url) !== Boolean(key) || (!studioConfigured && process.env.ARTPROFILE_REQUIRE_STUDIO === 'true')) {
  throw new Error('Set the ArtProfile Supabase URL and publishable key together.');
}

export function siteOrigin(context) {
  return new URL(process.env.ARTPROFILE_SITE_URL || context.request.url).origin;
}

export function studioDatabase(context) {
  return createServerClient(url, key, {
    cookies: {
      getAll: () => parseCookieHeader(context.request.headers.get('Cookie') || ''),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          context.cookies.set(name, value, { ...options, path: '/', httpOnly: true, secure: siteOrigin(context).startsWith('https:') });
        }
        context.response?.headers.set('Cache-Control', 'private, no-store');
      },
    },
  });
}

export function publicDatabase() {
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
}

export async function isOwner(db, user) {
  if (!user) return false;
  const { data, error } = await db.from('art_profile_owner').select('user_id')
    .eq('id', 1).eq('user_id', user.id).maybeSingle();
  if (error) throw new HttpError(503, 'Studio access could not be checked. Try again.');
  return Boolean(data);
}

export async function currentOwner(context) {
  context.response?.headers.set('Cache-Control', 'private, no-store');
  context.response?.headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (!studioConfigured) return null;
  const db = studioDatabase(context);
  const { data, error } = await db.auth.getUser();
  if (error || !(await isOwner(db, data.user))) return null;
  return { db, user: data.user };
}

export async function requireOwner(context) {
  const account = await currentOwner(context);
  if (!account) throw new HttpError(401, 'Sign in with the studio owner account.');
  return account;
}
