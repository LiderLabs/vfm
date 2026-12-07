import { Eye } from "lucide-react";
import { useCmsAuth } from "../auth/CmsAuth";

// Wrap a CMS screen that edits content. Users without the permission still see the screen,
// but every input and button inside it is switched off (a disabled <fieldset> does that),
// with a note saying why. The API refuses their writes as well: this is the matching UI.
export default function WriteGate({ permission = "content:write", children }) {
  const { hasPermission } = useCmsAuth();
  if (hasPermission(permission)) return children;

  return (
    <>
      <div role="status" style={{ display: "flex", alignItems: "center", gap: "10px", backgroundColor: "#EFF6FF", border: "1px solid #BFDBFE", color: "#1E3A8A", padding: "12px 16px", borderRadius: "8px", fontSize: "14px", fontWeight: "600", marginBottom: "24px" }}>
        <Eye size={18} aria-hidden="true" />
        You have read-only access. Ask an admin if you need to make changes here.
      </div>
      <fieldset disabled style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {children}
      </fieldset>
    </>
  );
}
