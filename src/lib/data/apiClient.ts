import { DATA_ERRORS, KEEPALIVE_MAX_BYTES } from '@config/data_config';

/** An error from the app's API. `message` is safe to show; `status` is the HTTP status (0 = offline). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Calls one of the app's JSON routes. Resolves to the parsed body (undefined for 204), or throws
 * an ApiError with the server's message.
 */
export async function apiJson<T>(url: string, init: RequestInit & { json?: unknown } = {}) {
  const { json, headers, ...rest } = init;
  const body = json === undefined ? rest.body : JSON.stringify(json);
  // Small saves outlive the page, so leaving right after a change doesn't cancel it.
  const saving = !!rest.method && rest.method !== 'GET';
  const small =
    body === undefined ||
    body === null ||
    (typeof body === 'string' && body.length <= KEEPALIVE_MAX_BYTES);
  const request = (keepalive: boolean) =>
    fetch(url, {
      ...rest,
      headers: json === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body,
      keepalive,
    });
  const keepalive = rest.keepalive ?? (saving && small);
  let res: Response;
  try {
    res = await request(keepalive).catch((error: unknown) => {
      // Browsers refuse keepalive requests past 64 KB in flight (e.g. many saves at once):
      // send those as normal requests.
      if (keepalive) return request(false);
      throw error;
    });
  } catch {
    throw new ApiError(DATA_ERRORS.network, 0);
  }
  if (res.status === 204) return undefined as T;
  const answer = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new ApiError(answer?.error ?? DATA_ERRORS.unavailable, res.status);
  return answer as T;
}
