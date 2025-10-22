// API utility functions
// If VITE_API_URL is provided, use it; otherwise prefer relative URLs so the Vite dev proxy handles CORS
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

// Helper function to build API URLs
export const getApiUrl = (endpoint = '') => {
  const ep = typeof endpoint === 'string' ? endpoint : ''
  const cleanEndpoint = ep.startsWith('/') ? ep : `/${ep}`

  // In dev without explicit VITE_API_URL, return relative path to use Vite proxy (avoids CORS and rate limits on OPTIONS)
  if (!API_BASE_URL) {
    return cleanEndpoint
  }
  // Otherwise, build absolute URL against configured API base
  return `${API_BASE_URL}${cleanEndpoint}`
};

// Helper function for API calls
export const apiCall = async (endpoint, options = {}) => {
  const url = getApiUrl(endpoint);
  return fetch(url, options);
};

// Simple backoff when rate-limited (HTTP 429) or transient 503/504
export const apiCallWithBackoff = async (endpoint, options = {}, {
  retries = 3,
  baseDelayMs = 300,
} = {}) => {
  const url = getApiUrl(endpoint);
  let attempt = 0;
  let lastErr;
  while (attempt <= retries) {
    try {
      const res = await fetch(url, options);
      // Emit rate-limit info for banner if headers are present
      try {
        const limit = Number(res.headers.get('RateLimit-Limit'))
        const remaining = Number(res.headers.get('RateLimit-Remaining'))
        const reset = Number(res.headers.get('RateLimit-Reset'))
        maybeEmitRateLimit({ limit, remaining, reset })
      } catch {}
      if (res.status === 429 || res.status === 503 || res.status === 504) {
        const rlReset = Number(res.headers.get('RateLimit-Reset')) || 0;
        const delay = rlReset > 0 ? rlReset * 1000 : baseDelayMs * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, delay));
        attempt++;
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
      attempt++;
    }
  }
  throw lastErr || new Error('apiCallWithBackoff failed');
};

// Simple global subscribers for rate-limit events
const rlSubscribers = new Set()
export const onRateLimitEvent = (cb) => { rlSubscribers.add(cb); return () => rlSubscribers.delete(cb) }
export const emitRateLimitEvent = (payload) => { rlSubscribers.forEach(cb => { try { cb(payload) } catch {} }) }

// Gate RL notifications to avoid flashing: lower threshold, coalesce for 15s, and per-reset only
let lastRlEmitAt = 0
let lastRlReset = null
export const maybeEmitRateLimit = ({ limit, remaining, reset }) => {
  if (Number.isNaN(remaining)) return
  const safeLimit = Number.isNaN(limit) ? null : limit
  const threshold = safeLimit ? Math.max(5, Math.ceil(safeLimit * 0.1)) : 10 // 10% or at least 5, else 10
  if (remaining > threshold) return
  const now = Date.now()
  const minIntervalMs = 15000
  if (reset !== undefined && reset !== null) {
    if (lastRlReset !== reset) {
      lastRlReset = reset
      lastRlEmitAt = now
      emitRateLimitEvent({ remaining, reset })
      return
    }
  }
  if (now - lastRlEmitAt > minIntervalMs) {
    lastRlEmitAt = now
    emitRateLimitEvent({ remaining, reset })
  }
}

// Export the base URL for direct use if needed
export const API_URL = API_BASE_URL;
