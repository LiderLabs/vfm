import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { Eye, ExternalLink, FileText } from "lucide-react";
import { useCmsAuth } from "../auth/CmsAuth";
import { getCmsPage, listCmsPages, pathForSlug, saveCmsPage, setCmsPagePublished } from "../../api/pages";

const inputStyle = { width: "100%", padding: "12px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "14px", outline: "none", boxSizing: "border-box", marginBottom: "16px", fontFamily: "inherit" };
const labelStyle = { display: "block", fontSize: "13px", fontWeight: "700", color: "#475569", marginBottom: "6px" };
const card = { backgroundColor: "#FFFFFF", padding: "24px", borderRadius: "12px", border: "1px solid #E2E8F0" };

function StatusBadge({ status }) {
  const live = status === "published";
  return (
    <span style={{ padding: "4px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: 700, backgroundColor: live ? "#DCFCE7" : "#E2E8F0", color: live ? "#166534" : "#475569" }}>
      {live ? "Published" : "Draft"}
    </span>
  );
}

// /cms/pages -> pick a page. /cms/pages/:slug -> edit it.
export default function ManagePage() {
  const { slug } = useParams();
  return slug ? <PageEditor key={slug} slug={slug} /> : <PageList />;
}

function PageList() {
  const { getToken } = useAuth();
  const [pages, setPages] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listCmsPages(getToken)
      .then((rows) => !cancelled && setPages(rows))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  if (error) return <p style={{ color: "#B91C1C" }}>Could not load pages: {error}</p>;
  if (!pages) return <p style={{ color: "#64748B" }}>Loading pages…</p>;

  return (
    <div style={{ fontFamily: "'Inter', sans-serif" }}>
      <h2 style={{ margin: "0 0 8px", fontSize: "24px", fontWeight: 800, color: "#0F172A" }}>Website Pages</h2>
      <p style={{ margin: "0 0 24px", color: "#64748B", fontSize: "14px" }}>Choose a page to edit. You can also use the Pages dropdown in the sidebar.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "16px" }}>
        {pages.map((p) => (
          <Link key={p.slug} to={`/cms/pages/${p.slug}`} style={{ ...card, textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <FileText size={20} color="#001F3F" aria-hidden="true" />
              <StatusBadge status={p.status} />
            </div>
            <strong style={{ color: "#0F172A" }}>{p.title}</strong>
            <span style={{ fontSize: "13px", color: "#64748B" }}>{pathForSlug(p.slug)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function PageEditor({ slug }) {
  const { getToken } = useAuth();
  const { hasPermission } = useCmsAuth();
  const canWrite = hasPermission("content:write");
  const canPublish = hasPermission("content:publish");

  const [page, setPage] = useState(null);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const toForm = (p) => ({ title: p.title, summary: p.summary ?? "", heroImage: p.heroImage ?? "", body: p.body ?? "" });

  const load = useCallback(async () => {
    try {
      const p = await getCmsPage(getToken, slug);
      setPage(p);
      setForm(toForm(p));
    } catch (e) {
      setLoadError(e.message);
    }
  }, [getToken, slug]);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const dirty = page && form && JSON.stringify(form) !== JSON.stringify(toForm(page));

  const handleSave = async () => {
    if (!canWrite) return;
    setBusy(true);
    setError("");
    try {
      const saved = await saveCmsPage(getToken, slug, {
        title: form.title,
        summary: form.summary,
        body: form.body,
        heroImage: form.heroImage.trim() === "" ? null : form.heroImage.trim(),
      });
      setPage(saved);
      setForm(toForm(saved));
      flash(saved.status === "published" ? "Saved and live." : "Saved as a draft.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (publish) => {
    if (!canPublish) return;
    if (dirty) {
      setError("Save your changes first, then publish.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await setCmsPagePublished(getToken, slug, publish);
      setPage(updated);
      flash(publish ? "Page published." : "Page unpublished.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) return <p style={{ color: "#B91C1C" }}>Could not load this page: {loadError}</p>;
  if (!form) return <p style={{ color: "#64748B" }}>Loading page…</p>;

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
            <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 800, color: "#0F172A" }}>{page.title}</h2>
            <StatusBadge status={page.status} />
          </div>
          <a href={pathForSlug(slug)} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#475569" }}>
            <ExternalLink size={14} aria-hidden="true" /> View on site ({pathForSlug(slug)})
          </a>
        </div>
        <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
          {notice && <span style={{ color: "#10B981", fontWeight: 700, fontSize: "14px" }}>{notice}</span>}
          {error && <span style={{ color: "#B91C1C", fontWeight: 700, fontSize: "14px", maxWidth: "360px" }}>{error}</span>}
          {canWrite && (
            <button onClick={handleSave} disabled={busy || !dirty} style={{ opacity: busy || !dirty ? 0.5 : 1, backgroundColor: "#001F3F", color: "#FFFFFF", border: "none", padding: "10px 24px", borderRadius: "8px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>
              {busy ? "Working…" : "Save Changes"}
            </button>
          )}
          {canPublish && (page.status === "published" ? (
            <button onClick={() => handlePublish(false)} disabled={busy} style={{ backgroundColor: "#FEF2F2", color: "#B91C1C", border: "1px solid #FECACA", padding: "10px 20px", borderRadius: "8px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>
              Unpublish
            </button>
          ) : (
            <button onClick={() => handlePublish(true)} disabled={busy} style={{ backgroundColor: "#10B981", color: "#FFFFFF", border: "none", padding: "10px 20px", borderRadius: "8px", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>
              Publish
            </button>
          ))}
        </div>
      </div>

      {!canWrite && (
        <div role="status" style={{ display: "flex", alignItems: "center", gap: "10px", backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1E3A8A", padding: "12px 16px", borderRadius: "8px", fontSize: "14px", fontWeight: 600 }}>
          <Eye size={18} aria-hidden="true" /> You have read-only access. Ask an admin if you need to edit this page.
        </div>
      )}

      <fieldset disabled={!canWrite} style={{ ...card, margin: 0, minWidth: 0 }}>
        <label style={labelStyle} htmlFor="pg-title">Title</label>
        <input id="pg-title" type="text" value={form.title} onChange={set("title")} maxLength={150} style={inputStyle} />

        <label style={labelStyle} htmlFor="pg-summary">Short summary</label>
        <input id="pg-summary" type="text" value={form.summary} onChange={set("summary")} maxLength={300} style={inputStyle} />

        <label style={labelStyle} htmlFor="pg-image">Hero image</label>
        <input id="pg-image" type="text" value={form.heroImage} onChange={set("heroImage")} placeholder="https://… or /hero-bg.jpg (optional)" style={{ ...inputStyle, marginBottom: "6px" }} />
        <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#64748B" }}>An https:// link or a site image path. Leave empty for no image.</p>

        <label style={labelStyle} htmlFor="pg-body">Content</label>
        <textarea id="pg-body" value={form.body} onChange={set("body")} rows={16} style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6, marginBottom: "6px" }} />
        <p style={{ margin: 0, fontSize: "12px", color: "#64748B" }}>
          Leave a blank line between paragraphs. Start a line with “## ” for a heading. Once a page is published, saving changes puts them live straight away; the content shows at the top of the page on the public site.
        </p>
      </fieldset>
    </div>
  );
}
