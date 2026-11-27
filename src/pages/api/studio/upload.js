import { boundedBody, endpoint, json, sameOrigin } from '../../../server/http.js';
import { requireOwner, siteOrigin } from '../../../server/studioAuth.js';
import { saveArtwork } from '../../../server/studioStore.js';
import { artworkBodyLimit } from '../../../server/webp.js';

export const prerender = false;

export const POST = endpoint(async (context) => {
  sameOrigin(context, siteOrigin(context));
  const { db } = await requireOwner(context);
  return json(await saveArtwork(db, await boundedBody(context.request, artworkBodyLimit)), 201);
});
