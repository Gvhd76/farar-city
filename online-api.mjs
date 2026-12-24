const OFFICIAL_WEB_HOST = 'gvhd76.github.io';
const OFFICIAL_API_ORIGIN = 'https://farar-city-rooms.foggybush33.chatgpt.site';
const ROOM_SERVICE_HOST = 'farar-city-rooms.foggybush33.chatgpt.site';
const API_PATHS = new Set(['/v1/room', '/v1/rally']);

const SERVICE_ERROR_TEXT = {
  code: 'کد اتاق یا دعوت معتبر نیست. کد را بررسی و دوباره وارد کن.',
  exists: 'این اتاق از قبل ساخته شده است. با کد دیگری دوباره تلاش کن.',
  full: 'ظرفیت این اتاق تکمیل است. با میزبان هماهنگ کن.',
  gone: 'این اتاق دیگر در دسترس نیست. کد تازه‌ای بگیر.',
  origin: 'این دامنه اجازهٔ اتصال به سرویس آنلاین را ندارد. تنظیم انتشار را بررسی کن.',
  pose: 'ورود به اتاق با اطلاعات فعلی ممکن نشد. صفحه را تازه کن و دوباره تلاش کن.',
};

const ERROR_TEXT = {
  unconfigured:
    'اتصال آنلاین برای این نشانی تنظیم نشده است. برای اتاق و مسابقه از نشانی رسمی بازی استفاده کن یا نشانی API را در تنظیمات انتشار وارد کن.',
  invalidConfig: 'نشانی سرویس آنلاین معتبر نیست. تنظیم API این انتشار را بررسی کن.',
  network: 'ارتباط با سرویس آنلاین برقرار نشد. اینترنت و نشانی سرویس را بررسی و دوباره تلاش کن.',
  timeout: 'پاسخ سرویس آنلاین دیر رسید. اتصال را بررسی و همان کار را دوباره امتحان کن.',
  invalidResponse: 'پاسخ سرویس آنلاین قابل‌خواندن نبود. کمی بعد دوباره امتحان کن.',
  service: 'سرویس آنلاین درخواست را نپذیرفت. کمی بعد دوباره امتحان کن.',
  server: 'سرویس آنلاین موقتاً پاسخ‌گو نیست. کمی بعد دوباره امتحان کن.',
};

function isLocalHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function resolveApiBase(location, configuredUrl = '') {
  if (configuredUrl.trim()) {
    let configured;
    try {
      configured = new URL(configuredUrl.trim());
    } catch {
      throw Object.assign(new Error('invalid-api-config'), { apiError: 'invalidConfig' });
    }
    if (
      !['https:', 'http:'].includes(configured.protocol) ||
      (configured.protocol === 'http:' && !isLocalHost(configured.hostname)) ||
      configured.username ||
      configured.password ||
      configured.search ||
      configured.hash
    ) {
      throw Object.assign(new Error('invalid-api-config'), { apiError: 'invalidConfig' });
    }
    return configured.href.replace(/\/+$/, '');
  }

  if (location.hostname === OFFICIAL_WEB_HOST) return OFFICIAL_API_ORIGIN;
  if (location.hostname === ROOM_SERVICE_HOST) return location.origin;
  throw Object.assign(new Error('api-not-configured'), { apiError: 'unconfigured' });
}

export function resolveApiEndpoint(requestUrl, location, configuredUrl = '') {
  const request = new URL(requestUrl, location.href);
  if (!API_PATHS.has(request.pathname)) return null;
  return `${resolveApiBase(location, configuredUrl)}${request.pathname}${request.search}`;
}

export function classifyApiFailure({ error, response, payload } = {}) {
  if (error) return error.name === 'AbortError' ? 'timeout' : 'network';
  if (response && !response.ok) {
    if (response.status >= 500 || response.status === 408 || response.status === 429) return 'server';
    return 'service';
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'invalidResponse';
  if (typeof payload.error === 'string' && payload.error) return 'service';
  return null;
}

export function createApiFetch({
  fetchImpl,
  location,
  configuredUrl = '',
  onError = () => {},
}) {
  return async (input, init) => {
    const requestUrl = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
    const method = (init?.method || input.method || 'GET').toUpperCase();
    if (method !== 'POST') return fetchImpl(input, init);

    let endpoint;
    try {
      endpoint = resolveApiEndpoint(requestUrl, location, configuredUrl);
    } catch (error) {
      onError({
        kind: error.apiError || 'invalidConfig',
        host: location.hostname,
      });
      throw error;
    }
    if (!endpoint) return fetchImpl(input, init);

    let response;
    try {
      const rewrittenInput =
        typeof input === 'string' || input instanceof URL ? endpoint : new Request(endpoint, input);
      response = await fetchImpl(rewrittenInput, init);
    } catch (error) {
      const kind = classifyApiFailure({ error });
      onError({ kind, host: new URL(endpoint).host });
      throw error;
    }

    let payload;
    try {
      payload = await response.clone().json();
    } catch {
      payload = null;
    }
    const kind = classifyApiFailure({ response, payload });
    if (kind) {
      const code = Object.hasOwn(SERVICE_ERROR_TEXT, payload?.error) ? payload.error : undefined;
      onError({ kind, code, status: response.status, host: new URL(endpoint).host });
    }
    return response;
  };
}

let lastLoggedError = '';
let lastLoggedAt = 0;

function showApiError({ kind, code, status, host }) {
  const message = (kind === 'service' && SERVICE_ERROR_TEXT[code]) || ERROR_TEXT[kind] || ERROR_TEXT.server;
  const statusSuffix = status ? ` (HTTP ${status})` : '';
  const errorKey = `${kind}:${code || ''}:${status || ''}:${host}`;
  const now = Date.now();
  if (errorKey !== lastLoggedError || now - lastLoggedAt > 5000) {
    console.warn('[Farar API]', { kind, code, status: status || undefined, host });
    lastLoggedError = errorKey;
    lastLoggedAt = now;
  }

  const notice = document.getElementById('apiNotice');
  const text = document.getElementById('apiNoticeText');
  if (notice && text) {
    text.textContent = `${message}${statusSuffix} پس از بررسی اتصال، همان کار را دوباره انجام بده.`;
    notice.hidden = false;
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = createApiFetch({
    fetchImpl: nativeFetch,
    location: window.location,
    configuredUrl: globalThis.FARAR_API_BASE_URL || '',
    onError: showApiError,
  });
  document.getElementById('apiNoticeClose')?.addEventListener('click', () => {
    document.getElementById('apiNotice').hidden = true;
  });
  window.addEventListener('online', () => {
    const notice = document.getElementById('apiNotice');
    if (notice) notice.hidden = true;
  });
}
