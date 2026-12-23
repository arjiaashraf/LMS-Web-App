import { useState } from "react";
import { useTable } from "../components/useTable";
import { api, btn, btnLight, Card, field, Label, Page, Problem, run, useData } from "./shared";

type Staff = { id: number; name: string; email: string; staff_role: string | null };
type Entry = { id: number; user_name: string; action: string; detail: string; created_at: string };

export default function StaffActivity() {
  const staff = useData<Staff[]>("/api/x/staff", []);
  const log = useData<Entry[]>("/api/x/activity", []);
  const table = useTable(log.data, (e) => [e.user_name, e.action, e.detail]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  return (
    <Page title="Staff & Activity Log" note="Kaun kya kar sakta hai, aur kis ne kya kiya.">
      <Card title="Accountant add karein">
        <p className="mb-3 text-sm text-slate-500">Accountant ko sirf Payments ka page aur payments ka data milta hai.</p>
        <div className="flex flex-wrap items-end gap-3">
          <Label text="Naam"><input className={field} value={name} onChange={(e) => setName(e.target.value)} /></Label>
          <Label text="Email"><input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></Label>
          <button type="button" className={btn} disabled={!name || !email}
            onClick={() => void run(() => api("/api/x/staff", "POST", { name, email }), () => { setName(""); setEmail(""); staff.reload(); })}>
            Add karein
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
                  onClick={() => { if (window.confirm(`${s.name} ka access band karein?`)) void run(() => api(`/api/x/staff/${s.id}`, "DELETE"), staff.reload); }}>
                  Access band
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Activity log (aakhri 500)">
        <Problem text={log.error} />
        {table.bar}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{["Kab", "Kaun", "Kya", "Detail"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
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
