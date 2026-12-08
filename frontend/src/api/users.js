// User-management calls to the VFMO API. Every call needs the Clerk token: pass getToken from useAuth().
// VITE_API_URL is the API host only (for example http://localhost:4000), as in CmsAuth.jsx.
const API = import.meta.env.VITE_API_URL;

async function call(getToken, method, path, body) {
  const token = await getToken();
  const res = await fetch(`${API}/api/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      message = err.message || err.error || message;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

export const listUsers = (getToken) => call(getToken, "GET", "/users");
export const listAssignableRoles = (getToken) => call(getToken, "GET", "/users/roles");
export const createUser = (getToken, input) => call(getToken, "POST", "/users", input);
export const updateUser = (getToken, id, patch) => call(getToken, "PATCH", `/users/${id}`, patch);
export const deactivateUser = (getToken, id) => call(getToken, "POST", `/users/${id}/deactivate`);
export const reactivateUser = (getToken, id) => call(getToken, "POST", `/users/${id}/reactivate`);
