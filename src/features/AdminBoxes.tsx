import { Link } from "react-router-dom";
import WhatsAppButton from "../components/WhatsAppButton";
import { Card, Empty, Problem, useData } from "./shared";

type Overdue = { id: number; invoice_number: string; student_name: string; total_due: string; currency: string; due_date: string; days_late: number };
type Month = { month: string; currency: string; income: number; expense: number };

export function OverdueBox() {
  const { data, error } = useData<Overdue[]>("/api/x/overdue", []);
  return (
    <Card title={`Overdue fees (${data.length})`}>
      <Problem text={error} />
      {!error && data.length === 0 && <Empty text="Koi overdue fee nahi." />}
      <ul className="max-h-72 divide-y overflow-y-auto">
        {data.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
            <div className="flex-1">
              <p className="font-semibold">{i.student_name}</p>
              <p className="text-xs text-slate-500">{i.invoice_number} · due {i.due_date} · {i.days_late} din late</p>
            </div>
            <span className="font-bold">{i.currency} {Number(i.total_due)}</span>
            <WhatsAppButton kind="reminder" id={i.id} label="Reminder" />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function FinanceGraph() {
  const { data, error } = useData<Month[]>("/api/x/finance-graph", []);
  const currencies = [...new Set(data.map((d) => d.currency))];
  const amount = (n: number) => Math.round(n).toLocaleString("en-US");
  return (
    <Card title="Income aur kharcha (6 mahine)">
      <Problem text={error} />
      {!error && data.length === 0 && <Empty text="Abhi paid invoice ya kharcha record nahi." />}
      {currencies.map((currency) => {
        const rows = data.filter((d) => d.currency === currency);
        const top = Math.max(1, ...rows.flatMap((r) => [r.income, r.expense]));
        return (
          <div key={currency} className="mb-4">
            <p className="mb-2 text-xs font-bold text-slate-500">{currency} · <span className="text-[#002855]">■ Income</span> <span className="text-orange-500">■ Kharcha</span></p>
            {rows.map((r) => (
              <div key={r.month} className="mb-2 text-xs">
                <div className="flex justify-between"><span className="font-semibold">{r.month}</span><span className="tabular-nums">Bachat {amount(r.income - r.expense)}</span></div>
                {([["income", "bg-[#002855]"], ["expense", "bg-orange-500"]] as const).map(([key, color]) => (
                  <div key={key} className="mt-1 flex items-center gap-2">
                    <div className="h-2.5 flex-1 rounded bg-slate-100"><div className={`h-full rounded ${color}`} style={{ width: `${(r[key] / top) * 100}%` }} /></div>
                    <span className="w-20 text-right tabular-nums">{amount(r[key])}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        );
      })}
    </Card>
  );
}

export default function AdminBoxes() {
  return (
    <div className="mb-6 grid gap-5 lg:grid-cols-2">
      <OverdueBox />
      <FinanceGraph />
      <Link to="/trial-students" className="text-sm font-semibold text-[#002855] underline lg:col-span-2">
        Trial requests aur follow-ups dekhein
      </Link>
    </div>
  );
}
