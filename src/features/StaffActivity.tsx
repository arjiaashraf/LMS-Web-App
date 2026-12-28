import { useState } from "react";
import { useTable } from "../components/useTable";
import { api, btn, btnLight, Card, field, Label, Page, Problem, run, useData } from "./shared";

type Staff = { id: number; name: string; email: string; staff_role: string | null };
type Entry = { id: number; user_name: string; action: string; detail: string; created_at: string };

// Website ke purane courses aur contact form ke messages.
function WebsiteBox() {
  const { data, error, reload } = useData<{ id: number; name: string; email: string; message: string }[]>("/api/x/messages", []);
  return (
    <Card title="Website">
      <button type="button" className={btn} onClick={() => void run(() => api("/api/x/import-website-courses", "POST"))}>
        Add / update website courses
      </button>
      <h3 className="mb-1 mt-4 text-sm font-bold text-[#002855]">Contact form messages</h3>
      <Problem text={error} />
      {!error && data.length === 0 && <p className="text-sm text-slate-500">No messages yet.</p>}
      <ul className="divide-y">
        {data.map((m) => (
          <li key={m.id} className="flex flex-wrap items-start gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{m.name} · <a className="text-orange-600" href={`mailto:${m.email}`}>{m.email}</a></p>
              <p className="whitespace-pre-line text-sm text-slate-600">{m.message}</p>
            </div>
            <button type="button" className={btnLight}
              onClick={() => { if (window.confirm("Delete this message?")) void run(() => api(`/api/x/messages/${m.id}`, "DELETE"), reload); }}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function StaffActivity() {
  const staff = useData<Staff[]>("/api/x/staff", []);
  const log = useData<Entry[]>("/api/x/activity", []);
  const table = useTable(log.data, (e) => [e.user_name, e.action, e.detail]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <Page title="Staff & Activity Log" note="Who can do what, and who did what.">
      <WebsiteBox />
      <Card title="Add accountant">
        <p className="mb-3 text-sm text-slate-500">An accountant can only see the Payments page and payment data.</p>
        <div className="flex flex-wrap items-end gap-3">
          <Label text="Name"><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></Label>
          <Label text="Email"><input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></Label>
          <button type="button" className={btn} disabled={!name || !email}
            onClick={() => void run(() => api("/api/x/staff", "POST", { name, email }), () => { setName(""); setEmail(""); staff.reload(); })}>
            Add
          </button>
        </div>
        <Problem text={staff.error} />
        <ul className="mt-4 divide-y">
          {staff.data.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="flex-1">{s.name} · {s.email}</span>
              <span className="text-slate-500">{s.staff_role === "accountant" ? "Accountant" : "Admin"}</span>
              {s.staff_role === "accountant" && (
                <button type="button" className={btnLight}
                  onClick={() => { if (window.confirm(`Remove access for ${s.name}?`)) void run(() => api(`/api/x/staff/${s.id}`, "DELETE"), staff.reload); }}>
                  Remove access
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Activity log (last 500)">
        <Problem text={log.error} />
        {table.bar}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["When", "Who", "Action", "Detail"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y">
              {table.rows.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-3 py-2">{new Date(e.created_at).toLocaleString("en-GB")}</td>
                  <td className="px-3 py-2">{e.user_name}</td>
                  <td className="px-3 py-2">{e.action}</td>
                  <td className="break-all px-3 py-2 text-xs text-slate-500">{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  );
}
