import { useEffect, useState } from "react";

type Stats = {
  total: number;
  queued: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  today: number;
};

type LogRow = {
  id: number;
  student_name: string | null;
  phone: string;
  event_type: string;
  message_preview: string | null;
  status: "queued" | "sent" | "delivered" | "read" | "failed";
  error_message: string | null;
  created_at: string;
};

const API_BASE = import.meta.env.VITE_API_URL || "";

export default function AdminWhatsAppLogs() {
  const [stats, setStats] = useState<Stats>({
    total: 0,
    queued: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    today: 0,
  });
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(false);

  const loadData = async (status = statusFilter) => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token") || "";
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      const [statsRes, logsRes] = await Promise.all([
        fetch(`${API_BASE}/api/whatsapp/stats`, { headers }),
        fetch(
          `${API_BASE}/api/whatsapp/logs${status ? `?status=${status}` : ""}`,
          { headers }
        ),
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (logsRes.ok) setLogs(await logsRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(statusFilter);
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#002855]">WhatsApp Auto-Message Logs</h2>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="queued">Queued</option>
            <option value="sent">Sent</option>
            <option value="delivered">Delivered</option>
            <option value="read">Read</option>
            <option value="failed">Failed</option>
          </select>
          <button
            type="button"
            onClick={() => loadData(statusFilter)}
            className="rounded-lg bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          ["Total", stats.total],
          ["Today", stats.today],
          ["Sent", stats.sent],
          ["Delivered", stats.delivered],
          ["Read", stats.read],
          ["Failed", stats.failed],
        ].map(([label, val]) => (
          <div key={label as string} className="rounded-xl border bg-white p-4 shadow-sm">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-extrabold text-[#002855]">{val}</div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Student</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Event</th>
              <th className="p-3">Message</th>
              <th className="p-3">Status</th>
              <th className="p-3">Time</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-5 text-center text-slate-500">
                  Abhi koi WhatsApp log nahi hai.
                </td>
              </tr>
            ) : (
              logs.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-3">{row.student_name || "-"}</td>
                  <td className="p-3">{row.phone}</td>
                  <td className="p-3">{row.event_type}</td>
                  <td className="p-3 max-w-xs truncate" title={row.message_preview || ""}>
                    {row.message_preview || "-"}
                  </td>
                  <td className="p-3 font-semibold uppercase">{row.status}</td>
                  <td className="p-3 text-xs text-slate-500">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}