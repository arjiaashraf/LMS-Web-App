import { useState } from "react";
import { api, btn, btnLight, Card, Empty, field, Label, Page, Problem, run, useData } from "./shared";

type Slot = { id: number; weekday: number; start_time: string; end_time: string };
type Row = { date: string; time: string; link: string | null; title: string; teacher: string; trial: boolean; clash: boolean };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Slots() {
  const { data, error, reload } = useData<Slot[]>("/api/x/slots", []);
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  return (
    <Card title="Mere free slots (Pakistan time)">
      <p className="mb-3 text-sm text-slate-500">Free trial ke liye admin ko sirf inhi waqton mein aap dikhenge.</p>
      <Problem text={error} />
      <div className="mb-3 flex flex-wrap gap-3">
        {DAYS.map((name, day) => (
          <label key={name} className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={days.includes(day)}
              onChange={() => setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])} />
            {name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Label text="Se"><input type="time" className={field} value={start} onChange={(e) => setStart(e.target.value)} /></Label>
        <Label text="Tak"><input type="time" className={field} value={end} onChange={(e) => setEnd(e.target.value)} /></Label>
        <button type="button" className={btn} disabled={!days.length || !start || !end}
          onClick={() => void run(() => api("/api/x/slots", "POST", { days, start_time: start, end_time: end }), () => { setDays([]); reload(); })}>
          Slot add karein
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {data.map((s) => (
          <button key={s.id} type="button" className={btnLight} title="Delete"
            onClick={() => void run(() => api(`/api/x/slots/${s.id}`, "DELETE"), reload)}>
            {DAYS[s.weekday]} {s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)} ✕
          </button>
        ))}
      </div>
    </Card>
  );
}

export default function Timetable() {
  const isTeacher = JSON.parse(localStorage.getItem("user") || "{}").role === "instructor";
  const { data, error } = useData<Row[]>("/api/x/timetable", []);
  const dates = [...new Set(data.map((r) => r.date))];
  const clashes = data.filter((r) => r.clash).length;

  return (
    <Page title="Weekly Timetable" note="Agle 7 din. Time Pakistan ka hai.">
      <Problem text={error} />
      {clashes > 0 && <Problem text={`${clashes} classes ka waqt takra raha hai (laal rang mein).`} />}
      <Card>
        {!error && data.length === 0 && <Empty text="Agle 7 din mein koi class nahi." />}
        <div className="space-y-4">
          {dates.map((date) => (
            <div key={date}>
              <h3 className="mb-1 font-bold text-[#002855]">
                {new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "short" })}
              </h3>
              <ul className="divide-y border-y">
                {data.filter((r) => r.date === date).map((r, i) => (
                  <li key={i} className={`flex flex-wrap items-center gap-3 px-2 py-2 text-sm ${r.clash ? "bg-red-50 text-red-700" : ""}`}>
                    <span className="w-14 font-bold tabular-nums">{String(r.time).slice(0, 5)}</span>
                    <span className="flex-1">{r.title}{!isTeacher && ` · ${r.teacher}`}</span>
                    {r.clash && <span className="text-xs font-bold">Takrao</span>}
                    {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className={btnLight}>Join</a>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
      {isTeacher && <Slots />}
    </Page>
  );
}
