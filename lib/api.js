const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export const USER_TOKEN_KEY = 'round_user_token';
export const ADMIN_TOKEN_KEY = 'round_admin_token';
export const GUEST_CART_KEY = 'round_guest_cart';

export function getUserToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(USER_TOKEN_KEY);
}

export function setUserToken(token) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(USER_TOKEN_KEY, token);
  else localStorage.removeItem(USER_TOKEN_KEY);
}

export function getAdminToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

export async function apiFetch(path, options = {}) {
  const { headers = {}, body, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallbackMsg =
      res.status >= 500 && !data.message
        ? 'Cannot reach backend API server (port 5000). Make sure "cd server && npm run dev" is running.'
        : `Request failed (${res.status})`;
    const err = new Error(data.message || fallbackMsg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function userFetch(path, options = {}) {
  const token = getUserToken();
  return apiFetch(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export function adminFetch(path, options = {}) {
  const token = getAdminToken();
  return apiFetch(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { 'x-admin-token': token } : {}),
    },
  });
}

export function formatRs(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
