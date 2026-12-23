/* Smart Expense Tracker — Reusable API Client */
(function (global) {
  'use strict';

  class ApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.data = data || null;
    }
  }

  function buildUrl(endpoint, params) {
    const base = global.AppConfig.API_BASE_URL.replace(/\/+$/, '');
    const path = String(endpoint || '').startsWith('/')
      ? endpoint
      : `/${endpoint}`;
    const url = new URL(`${base}${path}`);

    if (params && typeof params === 'object') {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
          url.searchParams.set(key, String(value));
        }
      });
    }

    return url.toString();
  }

  function readStoredToken() {
    if (global.AppAuth && typeof global.AppAuth.getToken === 'function') {
      return global.AppAuth.getToken();
    }
    try {
      const raw =
        global.localStorage.getItem(global.AppConfig.STORAGE_KEY) ||
        global.sessionStorage.getItem(global.AppConfig.STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.token === 'string' ? parsed.token : null;
    } catch (_) {
      return null;
    }
  }

  function handleUnauthorized() {
    if (global.AppAuth && typeof global.AppAuth.clearSession === 'function') {
      global.AppAuth.clearSession();
    } else {
      global.localStorage.removeItem(global.AppConfig.STORAGE_KEY);
      global.sessionStorage.removeItem(global.AppConfig.STORAGE_KEY);
    }

    if (global.AppAuth && typeof global.AppAuth.redirectToLogin === 'function') {
      global.AppAuth.redirectToLogin('expired');
    }
  }

  async function parseResponseBody(response) {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        return await response.json();
      } catch (_) {
        return null;
      }
    }
    try {
      const text = await response.text();
      return text ? { message: text } : null;
    } catch (_) {
      return null;
    }
  }

  async function request(endpoint, options) {
    const opts = options || {};
    const method = (opts.method || 'GET').toUpperCase();
    const attachAuth = opts.auth !== false;
    const skipAuthRedirect = Boolean(opts.skipAuthRedirect);
    const headers = Object.assign({ Accept: 'application/json' }, opts.headers);

    if (attachAuth) {
      const token = readStoredToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    let body;
    if (opts.body !== undefined && opts.body !== null) {
      if (
        typeof opts.body === 'object' &&
        !(opts.body instanceof FormData)
      ) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(opts.body);
      } else {
        body = opts.body;
      }
    }

    const url = buildUrl(endpoint, opts.params);
    let response;

    try {
      response = await fetch(url, {
        method,
        headers,
        body,
      });
    } catch (_) {
      throw new ApiError(
        'Unable to reach the server. Please verify the backend is running.',
        0,
        null
      );
    }

    const data = await parseResponseBody(response);

    if (!response.ok) {
      const message =
        (data && typeof data.message === 'string' && data.message) ||
        `Request failed with status ${response.status}.`;

      if (response.status === 401 && attachAuth && !skipAuthRedirect) {
        handleUnauthorized();
      }

      throw new ApiError(message, response.status, data);
    }

    return data;
  }

  async function downloadFile(endpoint, params, fallbackFilename) {
    const headers = {};
    const token = readStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const url = buildUrl(endpoint, params);
    let response;

    try {
      response = await fetch(url, { method: 'GET', headers });
    } catch (_) {
      throw new ApiError(
        'Unable to reach the server. Please verify the backend is running.',
        0,
        null
      );
    }

    if (!response.ok) {
      const data = await parseResponseBody(response);
      const message =
        (data && typeof data.message === 'string' && data.message) ||
        `Download failed with status ${response.status}.`;

      if (response.status === 401) {
        handleUnauthorized();
      }

      throw new ApiError(message, response.status, data);
    }

    const disposition = response.headers.get('content-disposition') || '';
    const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
    const filename = filenameMatch ? filenameMatch[1] : fallbackFilename || 'report.csv';

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);

    return filename;
  }

  global.AppApi = Object.freeze({
    ApiError,
    request,
    get: (endpoint, options) =>
      request(endpoint, Object.assign({}, options, { method: 'GET' })),
    post: (endpoint, body, options) =>
      request(endpoint, Object.assign({}, options, { method: 'POST', body })),
    put: (endpoint, body, options) =>
      request(endpoint, Object.assign({}, options, { method: 'PUT', body })),
    patch: (endpoint, body, options) =>
      request(endpoint, Object.assign({}, options, { method: 'PATCH', body })),
    delete: (endpoint, options) =>
      request(endpoint, Object.assign({}, options, { method: 'DELETE' })),
    downloadFile,
  });
})(window);
