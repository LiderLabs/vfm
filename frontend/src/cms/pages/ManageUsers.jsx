import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { useCmsAuth } from "../auth/CmsAuth";
import { createUser, deactivateUser, listAssignableRoles, listUsers, reactivateUser, updateUser } from "../../api/users";

const inputStyle = { width: "100%", padding: "12px", borderRadius: "6px", border: "1px solid #CBD5E1", fontSize: "14px", outline: "none", boxSizing: "border-box", marginBottom: "16px" };
const labelStyle = { display: "block", fontSize: "13px", fontWeight: "700", color: "#475569", marginBottom: "6px" };
const primaryBtn = { backgroundColor: "#001F3F", color: "#FFFFFF", border: "none", padding: "10px 24px", borderRadius: "8px", fontSize: "14px", fontWeight: "700", cursor: "pointer" };
const smallBtn = { backgroundColor: "#FFFFFF", color: "#001F3F", border: "1px solid #CBD5E1", padding: "6px 12px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer" };

const fullName = (u) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
const when = (iso) => (iso ? new Date(iso).toLocaleString() : "Never");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function Modal({ title, onClose, children }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, backgroundColor: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: "16px" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ backgroundColor: "#FFFFFF", borderRadius: "12px", padding: "28px", width: "100%", maxWidth: "460px", maxHeight: "90vh", overflowY: "auto" }}>
        <h3 style={{ margin: "0 0 20px 0", fontSize: "18px", fontWeight: "800", color: "#0F172A" }}>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export default function ManageUsers() {
  const { getToken } = useAuth();
  const { me, hasPermission } = useCmsAuth();
  const [users, setUsers] = useState(null); // null until loaded
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [dialog, setDialog] = useState(null); // { mode: "create" } or { mode: "edit", user }

  const load = useCallback(async () => {
    try {
      const [u, r] = await Promise.all([listUsers(getToken), listAssignableRoles(getToken)]);
      setUsers(u);
      setRoles(r);
    } catch (e) {
      setError(`Could not load users: ${e.message}`);
      setUsers((prev) => prev ?? []);
    }
  }, [getToken]);

  useEffect(() => {
    if (hasPermission("users:manage")) load();
  }, [load, hasPermission]);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 4000);
  };

  if (!hasPermission("users:manage")) {
    return <p style={{ color: "#64748B" }}>You do not have permission to manage users.</p>;
  }

  const roleLabel = (key) => roles.find((r) => r.key === key)?.label ?? cap(key);
  const creatorName = (u) => {
    if (!u.createdBy) return "—";
    if (u.createdBy === me?.id) return "You";
    const c = users?.find((x) => x.id === u.createdBy);
    return c ? fullName(c) : "—";
  };

  const toggleActive = async (u) => {
    const deactivating = u.isActive;
    const msg = deactivating
      ? `Deactivate ${fullName(u)}? They will be locked out on their next request. You can reactivate them later.`
      : `Reactivate ${fullName(u)}?`;
    if (!window.confirm(msg)) return;
    setBusyId(u.id);
    setError("");
    try {
      await (deactivating ? deactivateUser : reactivateUser)(getToken, u.id);
      await load();
      flash(`${fullName(u)} ${deactivating ? "deactivated" : "reactivated"}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h2 style={{ margin: "0 0 8px 0", fontSize: "24px", fontWeight: "800", color: "#0F172A" }}>Manage Users</h2>
          <p style={{ margin: 0, color: "#64748B", fontSize: "14px" }}>People you have created, directly or through admins you created. Accounts are deactivated, never deleted, so the audit trail stays intact.</p>
        </div>
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {notice && <span style={{ color: "#10B981", fontWeight: "700", fontSize: "14px" }}>{notice}</span>}
          <button onClick={() => setDialog({ mode: "create" })} style={primaryBtn}>+ Add User</button>
        </div>
      </div>

      {error && (
        <div style={{ backgroundColor: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", padding: "12px 16px", borderRadius: "8px", fontSize: "14px", fontWeight: "600" }}>
          {error}
        </div>
      )}

      <div style={{ backgroundColor: "#FFFFFF", borderRadius: "12px", border: "1px solid #E2E8F0", overflowX: "auto" }}>
        {users === null ? (
          <p style={{ padding: 24, color: "#64748B", margin: 0 }}>Loading users…</p>
        ) : users.length === 0 ? (
          <p style={{ padding: 24, color: "#64748B", margin: 0 }}>You have not created any users yet. Use “Add User” to invite someone.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
            <thead>
              <tr style={{ textAlign: "left", color: "#475569", backgroundColor: "#F8FAFC" }}>
                {["Name", "Email", "Role", "Status", "Created by", "Last sign-in", ""].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontWeight: "700", fontSize: "13px", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={{ borderTop: "1px solid #E2E8F0", opacity: u.isActive ? 1 : 0.65 }}>
                  <td style={{ padding: "12px 16px", fontWeight: "700", color: "#0F172A" }}>{fullName(u)}</td>
                  <td style={{ padding: "12px 16px", color: "#475569" }}>{u.email}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ backgroundColor: "#E0E7FF", color: "#1E3A8A", padding: "3px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: "700" }}>{roleLabel(u.role)}</span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ color: u.isActive ? "#047857" : "#B91C1C", fontWeight: "700" }}>{u.isActive ? "Active" : "Deactivated"}</span>
                  </td>
                  <td style={{ padding: "12px 16px", color: "#475569" }}>{creatorName(u)}</td>
                  <td style={{ padding: "12px 16px", color: "#475569", whiteSpace: "nowrap" }}>{when(u.lastLoginAt)}</td>
                  <td style={{ padding: "12px 16px", whiteSpace: "nowrap", display: "flex", gap: "8px" }}>
                    <button style={smallBtn} onClick={() => setDialog({ mode: "edit", user: u })} disabled={busyId === u.id}>Edit</button>
                    <button
                      style={{ ...smallBtn, color: u.isActive ? "#B91C1C" : "#047857" }}
                      onClick={() => toggleActive(u)}
                      disabled={busyId === u.id}
                    >
                      {u.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {dialog?.mode === "create" && (
        <UserForm
          title="Add User"
          roles={roles}
          onClose={() => setDialog(null)}
          onSubmit={async (form) => {
            await createUser(getToken, {
              email: form.email.trim(),
              firstName: form.firstName.trim(),
              lastName: form.lastName.trim(),
              role: form.role,
              ...(form.password ? { password: form.password } : {}),
            });
            setDialog(null);
            await load();
            flash(form.password ? "User created." : "User created. They can sign in with an emailed code.");
          }}
        />
      )}
      {dialog?.mode === "edit" && (
        <UserForm
          title={`Edit ${fullName(dialog.user)}`}
          roles={roles}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSubmit={async (form) => {
            const u = dialog.user;
            const patch = {};
            if (form.firstName.trim() !== (u.firstName ?? "")) patch.firstName = form.firstName.trim();
            if (form.lastName.trim() !== (u.lastName ?? "")) patch.lastName = form.lastName.trim();
            if (form.role !== u.role) patch.role = form.role;
            if (Object.keys(patch).length === 0) {
              setDialog(null);
              return;
            }
            await updateUser(getToken, u.id, patch);
            setDialog(null);
            await load();
            flash("User updated.");
          }}
        />
      )}
    </div>
  );
}

// One form for both create (no `user`) and edit. Email and password only exist on create.
function UserForm({ title, roles, user, onClose, onSubmit }) {
  const [form, setForm] = useState({
    email: user?.email ?? "",
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    role: user?.role ?? roles[roles.length - 1]?.key ?? "",
    password: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await onSubmit(form);
    } catch (err) {
      setFormError(err.message);
      setSaving(false);
    }
  };

  // Keep the person's current role in the list even if it is not in the assignable list.
  const roleOptions = user && !roles.some((r) => r.key === user.role) ? [...roles, { key: user.role, label: cap(user.role) }] : roles;

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {!user && (
          <>
            <label style={labelStyle}>Email</label>
            <input type="email" required value={form.email} onChange={set("email")} style={inputStyle} />
          </>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
          <div>
            <label style={labelStyle}>First name</label>
            <input type="text" required maxLength={100} value={form.firstName} onChange={set("firstName")} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Last name</label>
            <input type="text" required maxLength={100} value={form.lastName} onChange={set("lastName")} style={inputStyle} />
          </div>
        </div>
        <label style={labelStyle}>Role</label>
        <select value={form.role} onChange={set("role")} style={inputStyle} required>
          {roleOptions.map((r) => (
            <option key={r.key} value={r.key}>{r.label}</option>
          ))}
        </select>
        {!user && (
          <>
            <label style={labelStyle}>Password (optional)</label>
            <input type="password" minLength={8} maxLength={128} value={form.password} onChange={set("password")} style={{ ...inputStyle, marginBottom: "6px" }} autoComplete="new-password" />
            <p style={{ margin: "0 0 16px 0", fontSize: "12px", color: "#64748B" }}>Leave blank and the person signs in with a code sent to their email, or uses “Forgot password”.</p>
          </>
        )}
        {formError && <p style={{ color: "#B91C1C", fontSize: "14px", fontWeight: "600", margin: "0 0 16px 0" }}>{formError}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
          <button type="button" onClick={onClose} style={smallBtn}>Cancel</button>
          <button type="submit" disabled={saving} style={{ ...primaryBtn, opacity: saving ? 0.6 : 1 }}>{saving ? "Saving…" : user ? "Save" : "Create user"}</button>
        </div>
      </form>
    </Modal>
  );
}
