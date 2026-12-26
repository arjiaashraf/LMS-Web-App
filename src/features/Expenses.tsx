import { useState } from "react";
import * as XLSX from "xlsx";
import { api, btn, btnLight, Card, Empty, field, Label, Page, Problem, run, useData } from "./shared";

type Expense = { id: number; category: string; description: string; amount: string; currency: string; payment_date: string; payment_method: string };

const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const blank = () => ({ category: "Office", description: "", amount: "", currency: "PKR", payment_date: today(), payment_method: "Cash" });

export default function Expenses() {
  const { data, error, reload } = useData<Expense[]>("/api/admin/expenses", []);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [month, setMonth] = useState(today().slice(0, 7));
  const set = (key: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: e.target.value }));
  const rows = data.filter((e) => String(e.payment_date).startsWith(month));
  const totals = (list: Expense[]) =>
    Object.entries(list.reduce<Record<string, number>>((sum, e) => ({ ...sum, [e.currency]: (sum[e.currency] || 0) + Number(e.amount) }), {}))
      .map(([currency, total]) => `${currency} ${total.toLocaleString()}`).join("  |  ") || "0";
  const reset = () => { setForm(blank()); setEditing(null); reload(); };

  return (
    <Page title="Expenses" note="Add every expense by hand: bills, internet, extra charges and anything besides salaries.">
      <Card title={editing ? "Edit expense" : "Add expense"}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Label text="Category">
            <select className={field} value={form.category} onChange={set("category")}>
              {["Office", "Internet", "Electricity", "Rent", "Marketing", "Software", "Extra charges", "Other"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Label>
          <Label text="Amount"><input type="number" min="1" step="any" className={field} value={form.amount} onChange={set("amount")} /></Label>
          <Label text="Currency">
            <select className={field} value={form.currency} onChange={set("currency")}>
              {["PKR", "USD", "GBP", "EUR", "AED", "SAR", "CAD", "AUD"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Label>
          <Label text="Date"><input type="date" className={field} value={form.payment_date} onChange={set("payment_date")} /></Label>
          <Label text="Paid by">
            <select className={field} value={form.payment_method} onChange={set("payment_method")}>
              {["Cash", "Bank", "JazzCash", "Easypaisa", "Card", "Other"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Label>
          <Label text="Details"><input className={field} value={form.description} onChange={set("description")} /></Label>
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" className={btn} disabled={!(Number(form.amount) > 0) || !form.payment_date}
            onClick={() => void run(() => api(editing ? `/api/x/expenses/${editing}` : "/api/admin/expenses", editing ? "PUT" : "POST", form), reset)}>
            {editing ? "Save changes" : "Add expense"}
          </button>
          {editing && <button type="button" className={btnLight} onClick={reset}>Cancel</button>}
        </div>
      </Card>
      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <Label text="Month"><input type="month" className={field} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Label>
          <div className="text-right text-sm">
            <p>Today: <b>{totals(data.filter((e) => String(e.payment_date).startsWith(today())))}</b></p>
            <p>This month: <b>{totals(rows)}</b></p>
          </div>
          <button type="button" className={btnLight} disabled={!rows.length}
            onClick={() => { const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Expenses"); XLSX.writeFile(book, `expenses-${month}.xlsx`); }}>
            Download Excel
          </button>
        </div>
        <Problem text={error} />
        <ul className="divide-y">
          {rows.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <span className="w-24">{String(e.payment_date).slice(0, 10)}</span>
              <span className="flex-1"><b>{e.category}</b> {e.description} <span className="text-slate-400">· {e.payment_method}</span></span>
              <span className="font-semibold tabular-nums">{e.currency} {Number(e.amount).toLocaleString()}</span>
              <button type="button" className={btnLight} onClick={() => {
                setEditing(e.id);
                setForm({ category: e.category, description: e.description, amount: String(e.amount), currency: e.currency, payment_date: String(e.payment_date).slice(0, 10), payment_method: e.payment_method });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}>Edit</button>
              <button type="button" className={btnLight}
                onClick={() => { if (window.confirm("Delete this expense?")) void run(() => api(`/api/x/expenses/${e.id}`, "DELETE"), reset); }}>Delete</button>
            </li>
          ))}
        </ul>
        {!error && rows.length === 0 && <Empty text="No expenses in this month." />}
      </Card>
    </Page>
  );
}
