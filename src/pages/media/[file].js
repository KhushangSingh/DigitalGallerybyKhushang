import { endpoint, HttpError } from '../../server/http.js';
import { databaseConfigured, galleryDatabase } from '../../server/mongo.js';
import { artworkResponse } from '../../server/studioStore.js';

export const prerender = false;

export const GET = endpoint(async ({ params, request }) => {
  if (!databaseConfigured) throw new HttpError(404, 'Image unavailable.');
  return artworkResponse(galleryDatabase(), params.file, false, request);
});
