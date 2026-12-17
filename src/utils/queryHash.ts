// The edge cache keys GraphQL responses on the sha256 of the POST body, one comma-separated hash per element for a batch
const QUERY_HASH_HEADER = 'x-query-hash';

const installed = Symbol.for('aave-interface.queryHashFetch');

async function sha256Hex(body: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Sliced from the text rather than re-serialised, so the bytes match what the edge hashes
function splitElements(text: string): string[] | null {
  try {
    if (!Array.isArray(JSON.parse(text))) return null;
  } catch {
    return null;
  }

  const elements: string[] = [];
  let start = text.indexOf('[') + 1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const c = text[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
    } else if (c === '{' || c === '[') {
      depth++;
    } else if ((c === '}' || c === ']') && depth > 0) {
      depth--;
    } else if ((c === ',' || c === ']') && depth === 0) {
      const element = text.slice(start, i).trim();
      if (element.length > 0) elements.push(element);
      if (c === ']') break;
      start = i + 1;
    }
  }

  return elements;
}

async function queryHash(body: string): Promise<string> {
  const elements = body.trimStart().startsWith('[') ? splitElements(body) : null;
  if (elements === null || elements.length === 0) return sha256Hex(body);

  return (await Promise.all(elements.map(sha256Hex))).join(',');
}

function requestUrl(input: RequestInfo | URL): string | null {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return null;
}

// The SDK exposes neither a custom fetch nor per-request headers, so the global fetch is wrapped instead
export function installQueryHashFetch(endpoint: string) {
  if (typeof globalThis.fetch !== 'function') return;
  if (typeof crypto === 'undefined' || !crypto.subtle) return;

  const current = globalThis.fetch as typeof fetch & { [installed]?: true };
  if (current[installed]) return;

  const original = current;
  const wrapped: typeof fetch = async (input, init) => {
    const url = requestUrl(input);
    if (
      !url?.startsWith(endpoint) ||
      init?.method?.toUpperCase() !== 'POST' ||
      typeof init.body !== 'string'
    ) {
      return original(input, init);
    }

    const headers = new Headers(init.headers);
    headers.set(QUERY_HASH_HEADER, await queryHash(init.body));
    return original(input, { ...init, headers });
  };

  globalThis.fetch = Object.assign(wrapped, { [installed]: true as const });
}
