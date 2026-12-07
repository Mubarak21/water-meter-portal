// An error that carries what the API told us, so screens can show a useful message.
export class ApiError extends Error {
    status: number;
    code: string;
    details?: unknown;
  
    constructor(status: number, code: string, message: string, details?: unknown) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }
  
  const UNREACHABLE = 'Cannot reach the server. Check that the API is running and try again.';
  
  // The only place in the app that calls fetch. Every non-2xx answer becomes an ApiError.
  export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(path, {
        ...init,
        headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', UNREACHABLE);
    }
  
    if (!response.ok) {
      let body: { error?: { code?: string; message?: string; details?: unknown } } = {};
      try {
        body = await response.json();
      } catch {
        // the server did not send JSON; fall back to the generic message below
      }
      // 502, 503 and 504 come from the dev proxy or nginx when the API behind it is down.
      const gatewayDown = [502, 503, 504].includes(response.status);
      throw new ApiError(
        response.status,
        body.error?.code ?? (gatewayDown ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR'),
        body.error?.message ?? (gatewayDown ? UNREACHABLE : `The request failed (${response.status}).`),
        body.error?.details,
      );
    }
    return (await response.json()) as T;
  }