import { endpoint, sameOrigin } from '../../server/http.js';
import { siteOrigin, studioConfigured, studioDatabase } from '../../server/studioAuth.js';

export const prerender = false;

export const POST = endpoint(async (context) => {
  sameOrigin(context, siteOrigin(context));
  if (studioConfigured) await studioDatabase(context).auth.signOut({ scope: 'local' });
  return context.redirect('/studio/sign-in/', 303);
});
