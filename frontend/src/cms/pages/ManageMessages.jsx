import { useEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { useCmsAuth } from "../auth/CmsAuth";
import { CONTACT_STATUS_LABELS, getContactMessage, listContactMessages, setContactMessageStatus } from "../../api/contact";

const PAGE_SIZE = 25;
const STATUS_COLORS = {
  new: { bg: "#DBEAFE", fg: "#1E40AF" },
  in_progress: { bg: "#FEF3C7", fg: "#92400E" },
  resolved: { bg: "#D1FAE5", fg: "#065F46" },
  spam: { bg: "#E2E8F0", fg: "#475569" },
};
const smallBtn = { backgroundColor: "#FFFFFF", color: "#001F3F", border: "1px solid #CBD5E1", padding: "6px 12px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer" };
const when = (iso) => (iso ? new Date(iso).toLocaleString() : "—");

function StatusPill({ status }) {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.spam;
  return (
    <span style={{ backgroundColor: c.bg, color: c.fg, padding: "3px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "700", whiteSpace: "nowrap" }}>
      {CONTACT_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export default function ManageMessages() {
  const { getToken } = useAuth();
  const { hasPermission } = useCmsAuth();
  const canRead = hasPermission("submissions:read");
  const canManage = hasPermission("submissions:manage");

  const [filter, setFilter] = useState(""); // "" = all
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(null); // { items, total, counts }
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null); // full message being viewed
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);

  const [reloadKey, setReloadKey] = useState(0); // bump to re-fetch after a change

  useEffect(() => {
    if (!canRead) return;
    let cancelled = false;
    listContactMessages(getToken, { status: filter || undefined, limit: PAGE_SIZE, offset })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError("");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(`Could not load messages: ${e.message}`);
        setData((prev) => prev ?? { items: [], total: 0, counts: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [canRead, getToken, filter, offset, reloadKey]);

  if (!canRead) return <p style={{ color: "#64748B" }}>You do not have permission to view messages.</p>;

  const openMessage = async (id) => {
    setOpening(true);
    setError("");
    try {
      setOpen(await getContactMessage(getToken, id)); // opening a message is recorded in the audit log
    } catch (e) {
      setError(`Could not open the message: ${e.message}`);
    } finally {
      setOpening(false);
    }
  };

  const changeStatus = async (status) => {
    if (!open || status === open.status) return;
    setSaving(true);
    setError("");
    try {
      setOpen(await setContactMessageStatus(getToken, open.id, status));
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(`Could not update the status: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const counts = data?.counts ?? {};
  const allCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = [{ key: "", label: "All", n: allCount }, ...Object.entries(CONTACT_STATUS_LABELS).map(([key, label]) => ({ key, label, n: counts[key] ?? 0 }))];
  const total = data?.total ?? 0;

  return (
    <div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
        {tabs.map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key || "all"}
              type="button"
              onClick={() => { setFilter(t.key); setOffset(0); }}
              style={{ ...smallBtn, backgroundColor: active ? "#001F3F" : "#FFFFFF", color: active ? "#FFFFFF" : "#001F3F" }}
            >
              {t.label} ({t.n})
            </button>
          );
        })}
      </div>

      {error && <div role="alert" style={{ backgroundColor: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B", padding: "12px 16px", borderRadius: "8px", marginBottom: "16px", fontSize: "14px", fontWeight: "600" }}>{error}</div>}

      <div style={{ backgroundColor: "#FFFFFF", borderRadius: "12px", border: "1px solid #E2E8F0", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
          <thead>
            <tr style={{ textAlign: "left", color: "#64748B", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              {["Received", "From", "Department", "Message", "Status"].map((h) => (
                <th key={h} style={{ padding: "14px 16px", borderBottom: "1px solid #E2E8F0" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data === null && <tr><td colSpan={5} style={{ padding: "24px 16px", color: "#64748B" }}>Loading…</td></tr>}
            {data && data.items.length === 0 && <tr><td colSpan={5} style={{ padding: "24px 16px", color: "#64748B" }}>No messages {filter ? "with this status" : "yet"}.</td></tr>}
            {data?.items.map((m) => (
              <tr
                key={m.id}
                onClick={() => openMessage(m.id)}
                style={{ cursor: "pointer", borderBottom: "1px solid #F1F5F9", fontWeight: m.status === "new" ? 700 : 400 }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#F8FAFC")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
              >
                <td style={{ padding: "14px 16px", whiteSpace: "nowrap", color: "#475569" }}>{when(m.createdAt)}</td>
                <td style={{ padding: "14px 16px" }}>
                  <div style={{ color: "#0F172A" }}>{m.name}</div>
                  <div style={{ color: "#64748B", fontSize: "13px", fontWeight: 400 }}>{m.email}</div>
                </td>
                <td style={{ padding: "14px 16px", color: "#475569" }}>{m.department}</td>
                <td style={{ padding: "14px 16px", color: "#475569", maxWidth: "360px", fontWeight: 400 }}>{m.preview}</td>
                <td style={{ padding: "14px 16px" }}><StatusPill status={m.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > PAGE_SIZE && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", fontSize: "14px", color: "#475569" }}>
          <span>{offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}</span>
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" style={smallBtn} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</button>
            <button type="button" style={smallBtn} disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</button>
          </div>
        </div>
      )}

      {(open || opening) && (
        <div onClick={() => !saving && setOpen(null)} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: "16px" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "#FFFFFF", borderRadius: "12px", padding: "28px", width: "100%", maxWidth: "640px", maxHeight: "90vh", overflowY: "auto" }}>
            {!open ? (
              <p style={{ margin: 0, color: "#64748B" }}>Opening…</p>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "800", color: "#0F172A" }}>{open.name}</h3>
                    <a href={`mailto:${open.email}`} style={{ color: "#1D4ED8", fontSize: "14px" }}>{open.email}</a>
                  </div>
                  <StatusPill status={open.status} />
                </div>
                <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "16px" }}>
                  {open.department} · Received {when(open.createdAt)}
                </div>
                <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", backgroundColor: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "8px", padding: "16px", fontSize: "15px", lineHeight: 1.6, color: "#0F172A", marginBottom: "20px" }}>
                  {open.message}
                </div>
                {open.handledAt && (
                  <div style={{ fontSize: "13px", color: "#64748B", marginBottom: "16px" }}>
                    Status last changed by {open.handledByName ?? "a former staff member"} on {when(open.handledAt)}.
                  </div>
                )}
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  {canManage ? (
                    Object.entries(CONTACT_STATUS_LABELS).map(([key, label]) => (
                      <button key={key} type="button" disabled={saving || key === open.status} onClick={() => changeStatus(key)} style={{ ...smallBtn, opacity: key === open.status ? 0.5 : 1 }}>
                        Mark {label.toLowerCase()}
                      </button>
                    ))
                  ) : (
                    <span style={{ fontSize: "13px", color: "#64748B" }}>You have read-only access to messages.</span>
                  )}
                  <button type="button" onClick={() => setOpen(null)} disabled={saving} style={{ ...smallBtn, marginLeft: "auto" }}>Close</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
