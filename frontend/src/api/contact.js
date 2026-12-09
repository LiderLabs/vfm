// Contact form messages: the public submit call (no login) and the CMS inbox calls (login needed).
// VITE_API_URL is the API host only (for example http://localhost:4000), as in pages.js.
const API = import.meta.env.VITE_API_URL;

async function readError(res) {
    try {
        const body = await res.json();
        return body.message || body.error || `Request failed (${res.status})`;
    } catch {
        return `Request failed (${res.status})`;
    }
}

// ---- public website ----
// Throws an Error whose message is safe to show to the visitor.
export async function sendContactMessage(fields) {
    let res;
    try {
        res = await fetch(`${API}/api/v1/public/contact`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(fields),
        });
    } catch {
        throw new Error("We could not reach the server. Please check your connection and try again.");
    }
    if (!res.ok) throw new Error(await readError(res));
}

// ---- CMS ----
async function call(getToken, path, options = {}) {
    const token = await getToken();
    const res = await fetch(`${API}/api/v1/contact-messages${path}`, {
        ...options,
        cache: "no-store",
        headers: {
            Authorization: `Bearer ${token}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
    });
    if (!res.ok) throw new Error(await readError(res));
    return res.json();
}

export const CONTACT_STATUS_LABELS = {
    new: "New",
    in_progress: "In progress",
    resolved: "Resolved",
    spam: "Spam",
};

export const listContactMessages = (getToken, { status, limit = 25, offset = 0 } = {}) => {
    const q = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) q.set("status", status);
    return call(getToken, `?${q}`);
};
export const getContactMessage = (getToken, id) => call(getToken, `/${id}`);
export const setContactMessageStatus = (getToken, id, status) =>
    call(getToken, `/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
