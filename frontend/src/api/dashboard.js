// Live figures for the CMS dashboard. Login needed (content:read).
const API = import.meta.env.VITE_API_URL;

export async function loadDashboardStats(getToken) {
  const token = await getToken();
  const res = await fetch(`${API}/api/v1/dashboard/stats`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}
