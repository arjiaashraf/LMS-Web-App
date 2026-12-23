import { Card, Empty, Page, Problem, useData } from "./shared";

type Score = { title: string; marks: string; total: number };
type Data = { attendance: { total: number; present: number }; assignments: Score[]; exams: Score[] };

const percent = (part: number, whole: number) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0);

function Bar({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="py-2">
      <div className="flex justify-between gap-3 text-sm"><span className="font-semibold">{label}</span><span className="tabular-nums text-slate-500">{detail} · {value}%</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#002855]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export default function Progress() {
  const { data, error } = useData<Data>("/api/x/progress", { attendance: { total: 0, present: 0 }, assignments: [], exams: [] });
  const { total, present } = data.attendance;
  const list = (title: string, rows: Score[], empty: string) => (
    <Card title={title}>
      {rows.length === 0 && <Empty text={empty} />}
      {rows.map((r, i) => (
        <Bar key={i} label={r.title} value={percent(Number(r.marks), r.total)} detail={`${Number(r.marks)}/${r.total}`} />
      ))}
    </Card>
  );

  return (
    <Page title="My Progress" note="Attendance, assignments aur test marks.">
      <Problem text={error} />
      <Card title="Attendance">
        {total ? <Bar label="Present" value={percent(present, total)} detail={`${present}/${total} classes`} /> : <Empty text="Abhi attendance nahi lagi." />}
      </Card>
      {list("Assignments", data.assignments, "Abhi koi assignment check nahi hua.")}
      {list("Tests", data.exams, "Abhi koi result publish nahi hua.")}
    </Page>
  );
}
