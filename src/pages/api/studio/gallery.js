import { bodyJson, endpoint, json, sameOrigin } from '../../../server/http.js';
import { requireOwner, siteOrigin } from '../../../server/studioAuth.js';
import { saveDraft } from '../../../server/studioStore.js';

export const prerender = false;

export const POST = endpoint(async (context) => {
  sameOrigin(context, siteOrigin(context));
  const { db } = await requireOwner(context);
  return json(await saveDraft(db, await bodyJson(context.request, 8 * 1024 * 1024)));
});
