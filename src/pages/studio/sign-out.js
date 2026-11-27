import { endpoint, sameOrigin } from '../../server/http.js';
import { signOutOwner, siteOrigin } from '../../server/studioAuth.js';

export const prerender = false;

export const POST = endpoint(async (context) => {
  sameOrigin(context, siteOrigin(context));
  await signOutOwner(context);
  return context.redirect('/studio/sign-in/', 303);
});
