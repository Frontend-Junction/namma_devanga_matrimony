// Browser API client: no tokens in localStorage/sessionStorage, no provider secrets.
const BASE = (
  import.meta.env?.VITE_API_URL ||
  (typeof window !== "undefined" && window.location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:5000/api/v1"
    : "http://localhost:5000/api/v1")
).replace(/\/$/, "");
let accessToken = null,
  currentUser = null,
  refreshJob = null,
  listener = () => {};
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export function onSessionChange(fn) {
  listener = fn;
}
function publish(data) {
  accessToken = data?.accessToken || null;
  currentUser = data?.user || null;
  listener(currentUser);
  return currentUser;
}
export function clearSession() {
  publish(null);
}
function url(path) {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//")
  )
    throw new Error("Invalid API path.");
  return BASE + path.replace(/^\/api\/v1(?=\/)/, "");
}
async function request(
  path,
  { method = "GET", body, token, signal, blob = false, headers: extra } = {},
) {
  const headers = { "X-NDM-Client": "web", ...extra };
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const target = url(path);
  let response;
  try {
    response = await fetch(target, {
      method,
      headers,
      body,
      credentials: "include",
      cache: "no-store",
      signal,
    });
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ApiError(
      "Unable to connect. Please try again.",
      0,
      "NETWORK",
    );
  }
  if (blob && response.ok) return response.blob();
  let json;
  try {
    json = await response.json();
  } catch {
    throw new ApiError("Unable to complete your request. Please try again.", response.status);
  }
  if (!response.ok || json.success === false)
    throw new ApiError(
      response.status >= 500
        ? "Service temporarily unavailable. Please try again later."
        : json.message || json.error?.message || "Request failed.",
      response.status,
      json.code || json.error?.code,
    );
  return json.data;
}
function refreshRequest() {
  const locks = globalThis.navigator?.locks;
  return locks
    ? locks.request("ndm-browser-refresh", () =>
        request("/auth/refresh", { method: "POST" }),
      )
    : request("/auth/refresh", { method: "POST" });
}
export function refreshSession() {
  if (!refreshJob)
    refreshJob = refreshRequest()
      .then(publish)
      .catch((error) => {
        if (error.status === 401 || error.status === 403) {
          publish(null);
          return null;
        }
        throw error;
      })
      .finally(() => {
        refreshJob = null;
      });
  return refreshJob;
}
export const restoreSession = refreshSession;
export async function signIn(email, password, admin = false, totp) {
  if (refreshJob) await refreshJob.catch(() => {});
  const body = { email, password, ...(totp ? { totp } : {}) };
  return publish(
    await request(admin ? "/auth/admin/login" : "/auth/login", {
      method: "POST",
      body,
    }),
  );
}
export async function signOut() {
  if (refreshJob) await refreshJob.catch(() => {});
  await request("/auth/logout", { method: "POST", token: accessToken });
  publish(null);
}
export async function api(path, options = {}) {
  if (options.public || options.token) return request(path, options);
  const prior = accessToken,
    role = currentUser?.role,
    userId = currentUser?.userId;
  try {
    return await request(path, { ...options, token: prior });
  } catch (error) {
    if (error.status !== 401 || !prior || options.signal?.aborted) throw error;
    if (prior === accessToken) await refreshSession();
    if (
      !accessToken ||
      currentUser?.role !== role ||
      currentUser?.userId !== userId
    )
      throw error;
    return request(path, { ...options, token: accessToken });
  }
}
export function query(params) {
  const q = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  return q.size ? "?" + q.toString() : "";
}
