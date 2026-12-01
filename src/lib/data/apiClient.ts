import { DATA_ERRORS } from '@config/data_config';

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
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: json === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body: json === undefined ? rest.body : JSON.stringify(json),
    });
  } catch {
    throw new ApiError(DATA_ERRORS.network, 0);
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) throw new ApiError(body?.error ?? DATA_ERRORS.unavailable, res.status);
  return body as T;
}
