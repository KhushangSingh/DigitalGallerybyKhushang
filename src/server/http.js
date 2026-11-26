export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function sameOrigin(context, expectedOrigin = new URL(context.request.url).origin) {
  const headers = context.request.headers;
  const origin = headers.get('Origin');
  if ((origin && origin !== expectedOrigin) || headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, 'Submit changes from the gallery.');
  }
}

export async function boundedBody(request, maxBytes) {
  if (Number(request.headers.get('Content-Length')) > maxBytes) throw new HttpError(413, 'The upload is too large.');
  if (!request.body) throw new HttpError(400, 'A request body is required.');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new HttpError(413, 'The upload is too large.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

export async function bodyJson(request, maxBytes = 1024 * 1024) {
  const bytes = await boundedBody(request, maxBytes);
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request is not valid JSON.');
  }
}

export function endpoint(handler) {
  return async (context) => {
    try {
      return await handler(context);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      console.error('Gallery request failed:', error?.code || error?.message || 'Unknown error');
      return json({ error: 'The gallery could not complete this request. Please try again.' }, 500);
    }
  };
}
