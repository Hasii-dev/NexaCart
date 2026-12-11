import { createContext } from "react";
import { API_URL } from "../config/api";

let csrfToken = null;
let csrfPromise = null;

export async function fetchCsrfToken() {
  if (csrfPromise) return csrfPromise;
  csrfPromise = (async () => {
    const response = await fetch(`${API_URL}/customer/csrf-token`, {
      method: "GET",
      credentials: "include",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.csrfToken) {
      throw new Error(data?.message || "Could not obtain CSRF token.");
    }
    csrfToken = data.csrfToken;
    return csrfToken;
  })().finally(() => {
    csrfPromise = null;
  });
  return csrfPromise;
}

export function getCsrfToken() {
  return csrfToken;
}

export function clearCsrfToken() {
  csrfToken = null;
}

export async function customerFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const needsCsrf = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  const headers = new Headers(options.headers || {});

  if (needsCsrf) {
    const token = csrfToken || (await fetchCsrfToken());
    headers.set("X-CSRF-Token", token);
  }

  let response = await fetch(`${API_URL}${path.startsWith("/") ? path : `/${path}`}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (needsCsrf && response.status === 403) {
    clearCsrfToken();
    const refreshedToken = await fetchCsrfToken();
    headers.set("X-CSRF-Token", refreshedToken);
    response = await fetch(`${API_URL}${path.startsWith("/") ? path : `/${path}`}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  }

  if (response.status === 401) {
    clearCsrfToken();
  }

  return response;
}

export async function getCustomerProfile() {
  const response = await customerFetch("/customer/me", { method: "GET" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.message || "Could not load customer profile.");
    error.status = response.status;
    throw error;
  }
  return data?.customer || null;
}

export async function logoutCustomer() {
  const response = await customerFetch("/customer/logout", { method: "POST" });
  clearCsrfToken();
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "Logout failed.");
  }
  return data;
}

const AUTH_ONLY_PATHS = new Set(["/login", "/register", "/verify-otp"]);

export function getSafeReturnPath(target) {
  if (typeof target !== "string") return "/";
  const trimmed = target.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }
  const pathname = trimmed.split(/[?#]/)[0];
  if (AUTH_ONLY_PATHS.has(pathname)) {
    return "/";
  }
  return trimmed;
}

export const CustomerContext = createContext(null);

