const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const TOKEN_STORAGE_KEY = "solargest_token";

export class ApiError extends Error {
  constructor(status, { message, code, erreurs } = {}) {
    super(message || "Erreur API");
    this.name = "ApiError";
    this.status = status;
    this.code = code || null;
    this.erreurs = erreurs || null;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

let onUnauthorizedCallback = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

function buildUrl(path, params) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${BASE_URL}${cleanPath}`, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.pathname + url.search;
}

async function parseErrorResponse(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = { message: response.statusText || "Erreur serveur" };
  }
  return new ApiError(response.status, payload);
}

export async function apiRequest(path, { method = "GET", body, params, skipAuthRedirect = false } = {}) {
  const token = getStoredToken();
  const headers = {
    Accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(buildUrl(path, params), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const err = await parseErrorResponse(response);
    if (response.status === 401 && !skipAuthRedirect && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    throw err;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export async function apiDownloadPdf(path, { params, fallbackFilename = "rapport.pdf" } = {}) {
  const token = getStoredToken();
  const headers = {
    Accept: "application/pdf, application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path, params), {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    const err = await parseErrorResponse(response);
    if (response.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    throw err;
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
  const filename = match ? decodeURIComponent(match[1].replace(/"/g, "").trim()) : fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);

  return filename;
}

export function extractFieldErrors(error) {
  if (error instanceof ApiError && error.erreurs) {
    const mapped = {};
    Object.entries(error.erreurs).forEach(([field, messages]) => {
      if (Array.isArray(messages) && messages.length > 0) {
        mapped[field] = messages[0];
      }
    });
    return mapped;
  }
  return {};
}
