import { btnLight, Card, Empty, Page, Problem, useData } from "./shared";

type Row = { date: string; time: string; link: string | null; title: string; teacher: string; trial: boolean; clash: boolean };

export default function Timetable() {
  const isTeacher = JSON.parse(localStorage.getItem("user") || "{}").role === "instructor";
  const { data, error } = useData<Row[]>("/api/x/timetable", []);
  const dates = [...new Set(data.map((r) => r.date))];
  const clashes = data.filter((r) => r.clash).length;

  return (
    <Page title="Weekly Timetable" note="Next 7 days. Times are in Pakistan time.">
      <Problem text={error} />
      {clashes > 0 && <Problem text={`${clashes} classes overlap (shown in red).`} />}
      <Card>
        {!error && data.length === 0 && <Empty text="No classes in the next 7 days." />}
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
                    {r.clash && <span className="text-xs font-bold">Clash</span>}
                    {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className={btnLight}>Join</a>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    </Page>
  );
}
