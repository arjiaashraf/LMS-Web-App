import { useTable } from "../components/useTable";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";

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

const API_BASE = String(import.meta.env.VITE_API_URL || "")
  .trim()
  .replace(/\/+$/, "");

const WEBHOOK_URL = API_BASE
  ? `${API_BASE}/api/whatsapp/webhook`
  : "https://campus95-api.vercel.app/api/whatsapp/webhook";

function getAuthToken(): string {
  try {
    const rawUser = localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { token?: string };
      if (parsed?.token) return parsed.token;
    }
  } catch {
    // Ignore malformed JSON and fall back to standalone token key
  }
  return localStorage.getItem("token") || "";
}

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
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async (status = statusFilter) => {
    setLoading(true);
    setError("");
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      const [statsRes, logsRes] = await Promise.all([
        fetch(`${API_BASE}/api/whatsapp/stats`, { headers }),
        fetch(
          `${API_BASE}/api/whatsapp/logs${
            status ? `?status=${encodeURIComponent(status)}` : ""
          }`,
          { headers }
        ),
      ]);

      if (!statsRes.ok || !logsRes.ok) {
        const errCode = !statsRes.ok ? statsRes.status : logsRes.status;
        throw new Error(`WhatsApp API request failed (${errCode}).`);
      }

      const [statsData, logsData] = await Promise.all([
        statsRes.json() as Promise<Stats>,
        logsRes.json() as Promise<LogRow[]>,
      ]);

      setStats({
        total: Number(statsData.total ?? 0),
        queued: Number(statsData.queued ?? 0),
        sent: Number(statsData.sent ?? 0),
        delivered: Number(statsData.delivered ?? 0),
        read: Number(statsData.read ?? 0),
        failed: Number(statsData.failed ?? 0),
        today: Number(statsData.today ?? 0),
      });
      setLogs(Array.isArray(logsData) ? logsData : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load WhatsApp logs."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadData(statusFilter);
  }, [loadData, statusFilter]);

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(WEBHOOK_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const logTable = useTable(logs, (r) => [Object.values(r)]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#002855]">
          WhatsApp Auto-Message Logs
        </h2>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border bg-white px-3 py-2 text-sm"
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
            onClick={() => void loadData(statusFilter)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#f97316] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Meta WhatsApp Webhook URL
          </div>
          <code className="mt-1 block truncate text-sm text-[#002855]">
            {WEBHOOK_URL}
          </code>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyWebhook()}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy URL"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          ["Total", stats.total],
          ["Today", stats.today],
          ["Queued", stats.queued],
          ["Sent", stats.sent],
          ["Delivered", stats.delivered],
          ["Read", stats.read],
          ["Failed", stats.failed],
        ].map(([label, val]) => (
          <div
            key={label as string}
            className="rounded-xl border bg-white p-4 shadow-sm"
          >
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-extrabold text-[#002855]">
              {val}
            </div>
          </div>
        ))}
      </div>

      {logTable.bar}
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
              logTable.rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-3">{row.student_name || "-"}</td>
                  <td className="p-3">{row.phone}</td>
                  <td className="p-3">{row.event_type}</td>
                  <td
                    className="max-w-xs truncate p-3"
                    title={row.error_message || row.message_preview || ""}
                  >
                    {row.error_message || row.message_preview || "-"}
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