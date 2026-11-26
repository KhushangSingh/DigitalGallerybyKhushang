import { endpoint } from '../../../server/http.js';
import { requireOwner } from '../../../server/studioAuth.js';
import { artworkResponse } from '../../../server/studioStore.js';

export const prerender = false;

export const GET = endpoint(async (context) => {
  const { db } = await requireOwner(context);
  return artworkResponse(db, context.params.file, true, context.request);
});
