// HTTP helper: timeout, allow-listed hosts, small localStorage cache with TTL.
// Only hosts in ALLOWED_HOSTS may be contacted (prevents unsafe external URL retrieval / SSRF-like misuse).

export const ALLOWED_HOSTS = new Set([
  'api.open-meteo.com',
  'archive-api.open-meteo.com',
  'air-quality-api.open-meteo.com',
  'overpass-api.de',
  'router.project-osrm.org',
  'nominatim.openstreetmap.org',
]);

const CACHE_PREFIX = 'rsp.cache.v1:';

function storage() {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const k = '__rsp_test__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

export function cacheGet(key) {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (Date.now() > obj.exp) {
      s.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return obj;
  } catch {
    return null;
  }
}

export function cacheSet(key, data, ttlMs) {
  const s = storage();
  if (!s) return;
  const payload = JSON.stringify({ exp: Date.now() + ttlMs, at: new Date().toISOString(), data });
  try {
    s.setItem(CACHE_PREFIX + key, payload);
  } catch {
    // quota exceeded: drop our oldest cache entries and retry once
    try {
      Object.keys(s).filter((k) => k.startsWith(CACHE_PREFIX)).slice(0, 20).forEach((k) => s.removeItem(k));
      s.setItem(CACHE_PREFIX + key, payload);
    } catch { /* give up silently; caching is best-effort */ }
  }
}

export class ProviderError extends Error {
  constructor(provider, message, status) {
    super(`${provider}: ${message}`);
    this.provider = provider;
    this.status = status;
  }
}

/**
 * GET/POST JSON with timeout and cache.
 * Returns {data, retrievedAt, fromCache, url}.
 */
export async function fetchJSON(provider, url, { method = 'GET', body, headers, timeoutMs = 25000, ttlMs = 0, cacheKey, fetchImpl } = {}) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname)) {
    throw new ProviderError(provider, `host not allowed: ${u.hostname}`);
  }
  const key = cacheKey || `${method}:${url}:${body ? hash(body) : ''}`;
  if (ttlMs > 0) {
    const hit = cacheGet(key);
    if (hit) return { data: hit.data, retrievedAt: hit.at, fromCache: true, url };
  }
  const f = fetchImpl || globalThis.fetch;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  let res;
  try {
    res = await f(url, { method, body, headers, signal: ctl.signal });
  } catch (e) {
    throw new ProviderError(provider, e.name === 'AbortError' ? 'timeout' : `network error (${e.message})`);
  } finally {
    clearTimeout(t);
  }
  if (!res.ok) throw new ProviderError(provider, `HTTP ${res.status}`, res.status);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new ProviderError(provider, 'invalid JSON');
  }
  const retrievedAt = new Date().toISOString();
  if (ttlMs > 0) cacheSet(key, data, ttlMs);
  return { data, retrievedAt, fromCache: false, url };
}

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export const DAY = 86400000;
