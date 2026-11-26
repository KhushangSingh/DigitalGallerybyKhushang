import { endpoint, HttpError } from '../../server/http.js';
import { publicDatabase, studioConfigured } from '../../server/studioAuth.js';
import { artworkResponse } from '../../server/studioStore.js';

export const prerender = false;

export const GET = endpoint(async ({ params, request }) => {
  if (!studioConfigured) throw new HttpError(404, 'Image unavailable.');
  return artworkResponse(publicDatabase(), params.file, false, request);
});
