// Website pages: the CMS side (login needed) and the public side (no login).
// VITE_API_URL is the API host only (for example http://localhost:4000), as in CmsAuth.jsx.
import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL;

// Every page of the public website that has its own screen (Home is edited under "Homepage").
// slug = the page's id in the API; path = where it lives on the public site.
// Used for the sidebar dropdown if the API is unreachable and for the "View on site" link.
export const WEBSITE_PAGES = [
    { slug: "about", title: "About Us", path: "/about" },
    { slug: "what-we-do", title: "What We Do", path: "/what-we-do" },
    { slug: "publications", title: "News & Publications", path: "/publications" },
    { slug: "contact", title: "Contact", path: "/contact" },
    { slug: "faq", title: "FAQ", path: "/faq" },
    { slug: "forms", title: "Forms", path: "/forms" },
    { slug: "submit", title: "Report a Concern", path: "/submit" },
    { slug: "track", title: "Track a Complaint", path: "/track" },
    { slug: "clearance", title: "Certificate of Clearance", path: "/clearance" },
    { slug: "sanctions", title: "Sanctions & Debarment", path: "/sanctions" },
    { slug: "open-data", title: "Open Data Portal", path: "/open-data" },
    { slug: "engagement", title: "Public Engagement", path: "/engagement" },
    { slug: "review-panel", title: "Review Panel", path: "/review-panel" },
    { slug: "whistleblower", title: "Whistleblower Policy", path: "/whistleblower" },
];

export const pathForSlug = (slug) => WEBSITE_PAGES.find((p) => p.slug === slug)?.path ?? `/${slug}`;

async function readError(res) {
    try {
        const body = await res.json();
        return body.message || body.error || `Request failed (${res.status})`;
    } catch {
        return `Request failed (${res.status})`;
    }
}

async function call(getToken, path, options = {}) {
    const token = await getToken();
    const res = await fetch(`${API}/api/v1${path}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
    });
    if (!res.ok) throw new Error(await readError(res));
    return res.json();
}

// ---- CMS ----
export const listCmsPages = (getToken) => call(getToken, "/pages");
export const getCmsPage = (getToken, slug) => call(getToken, `/pages/${slug}`);
export const saveCmsPage = (getToken, slug, patch) =>
    call(getToken, `/pages/${slug}`, { method: "PATCH", body: JSON.stringify(patch) });
export const setCmsPagePublished = (getToken, slug, publish) =>
    call(getToken, `/pages/${slug}/${publish ? "publish" : "unpublish"}`, { method: "POST" });

// ---- public website ----
// Returns the published page, or null while loading, when it is a draft, or when the API is down.
// The website keeps working with its built-in content in all of those cases.
export function usePublishedPage(slug) {
    // Keep the slug with the result so a previous page's content is never shown for a new slug.
    const [result, setResult] = useState({ slug: null, page: null });
    useEffect(() => {
        let cancelled = false;
        fetch(`${API}/api/v1/public/pages/${slug}`, { cache: import.meta.env.DEV ? "no-cache" : "default" })
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => !cancelled && setResult({ slug, page: json }))
            .catch(() => { });
        return () => {
            cancelled = true;
        };
    }, [slug]);
    return result.slug === slug ? result.page : null;
}
