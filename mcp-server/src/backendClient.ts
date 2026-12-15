export interface BackendRequestOptions {
  method?: 'GET' | 'POST';
  path: string;
  query?: Record<string, string | number | undefined>;
  body?: Record<string, unknown>;
  apiKey?: string;
}

export async function callBackendApi<T = unknown>(
  baseUrl: string,
  defaultApiKey: string,
  options: BackendRequestOptions
): Promise<T> {
  const apiKey = options.apiKey || defaultApiKey;
  if (!apiKey) {
    throw new Error(
      'Missing AGENT_API_KEY. Provide AGENT_API_KEY in mcp-server/.env or pass X-API-Key header.'
    );
  }

  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const url = new URL(`${normalizedBase}${options.path}`);

  if (options.query) {
    for (const [key, val] of Object.entries(options.query)) {
      if (val !== undefined && val !== '') {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const response = await fetch(url.toString(), {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    error?: { message?: string };
    data?: T;
  };

  if (!response.ok) {
    const errMsg =
      payload?.error?.message || `Backend responded with HTTP ${response.status}`;
    throw new Error(`HTTP ${response.status}: ${errMsg}`);
  }

  return payload as T;
}
