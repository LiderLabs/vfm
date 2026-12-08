// Talks to the VFMO API for homepage content.
// VITE_API_URL is the API host only (for example http://localhost:4000), as in CmsAuth.jsx.
import { useEffect, useState } from "react";
import { initialHomepageData } from "../cms/services/mockData";

const API = import.meta.env.VITE_API_URL;

// The API calls the tile text "description"; the existing components use "desc".
// Convert at the edge so Hero.jsx and MandateCards.jsx keep working unchanged.
const fromApi = (data) => ({
  heroSlides: data.heroSlides,
  stats: data.stats,
  publicActions: data.publicActions.map(({ description, ...rest }) => ({ ...rest, desc: description })),
  updatedAt: data.updatedAt ?? null,
});

// The API takes no ids and no updatedAt, and wants "description" instead of "desc".
const toApi = (data) => ({
  heroSlides: data.heroSlides.map(({ headline1, headline2, subheadline, btnText, btnLink, bgImage }) => ({
    headline1, headline2, subheadline, btnText, btnLink, bgImage,
  })),
  stats: data.stats.map(({ label, value }) => ({ label, value })),
  publicActions: data.publicActions.map(({ title, desc, link }) => ({ title, description: desc, link })),
});

async function readError(res) {
  try {
    const body = await res.json();
    return body.message || body.error || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

// ---- public website ----

// Shows the built-in text immediately, then swaps in what the API returns.
// If the API cannot be reached the site keeps showing the built-in text.
export function usePublicHomepage() {
  const [data, setData] = useState(initialHomepageData);
  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/api/v1/public/homepage`, { cache: import.meta.env.DEV ? "no-cache" : "default" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json) => !cancelled && setData(fromApi(json)))
      .catch((err) => console.warn("Homepage API unavailable, using built-in text:", err));
    return () => {
      cancelled = true;
    };
  }, []);
  return data;
}

// ---- CMS (needs the Clerk token: pass getToken from useAuth()) ----

export async function loadCmsHomepage(getToken) {
  const token = await getToken();
  const res = await fetch(`${API}/api/v1/homepage`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(await readError(res));
  return fromApi(await res.json());
}

export async function saveCmsHomepage(getToken, data) {
  const token = await getToken();
  const res = await fetch(`${API}/api/v1/homepage`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(toApi(data)),
  });
  if (!res.ok) throw new Error(await readError(res));
  return fromApi(await res.json());
}
