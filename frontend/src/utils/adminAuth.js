import { API_URL } from "../config/api";

// Admin session lives in an HttpOnly cookie set by the backend; JS never
// sees the token. Mutations send a CSRF token bound to the admin session.
let csrfToken = null;
let csrfPromise = null;

function clearLegacyAdminToken() {
  try {
    sessionStorage.removeItem("adminToken");
  } catch {
    // storage unavailable; nothing to clear
  }
}

export async function fetchAdminCsrfToken() {
  if (csrfPromise) return csrfPromise;
  csrfPromise = (async () => {
    const response = await fetch(`${API_URL}/admin/csrf-token`, {
      method: "GET",
      credentials: "include",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.csrfToken) {
      const error = new Error(data?.message || "Could not obtain CSRF token.");
      error.status = response.status;
      throw error;
    }
    csrfToken = data.csrfToken;
    return csrfToken;
  })().finally(() => {
    csrfPromise = null;
  });
  return csrfPromise;
}

export function clearAdminCsrfToken() {
  csrfToken = null;
}

export async function adminFetch(path, options = {}) {
  clearLegacyAdminToken();
  const method = (options.method || "GET").toUpperCase();
  const needsCsrf = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  const headers = new Headers(options.headers || {});
  const url = `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;

  if (needsCsrf) {
    headers.set("X-CSRF-Token", csrfToken || (await fetchAdminCsrfToken()));
  }

  let response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (needsCsrf && response.status === 403) {
    clearAdminCsrfToken();
    headers.set("X-CSRF-Token", await fetchAdminCsrfToken());
    response = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  }

  if (response.status === 401) {
    clearAdminCsrfToken();
  }

  return response;
}

export async function getAdminProfile() {
  clearLegacyAdminToken();
  const response = await adminFetch("/admin/me", { method: "GET" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.message || "Could not load admin profile.");
    error.status = response.status;
    throw error;
  }
  return data?.admin || null;
}

export async function logoutAdmin() {
  try {
    await adminFetch("/admin/logout", { method: "POST" });
  } finally {
    clearAdminCsrfToken();
    clearLegacyAdminToken();
    try {
      sessionStorage.removeItem("adminInfo");
    } catch {
      // storage unavailable; nothing to clear
    }
  }
}
