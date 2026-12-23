import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { useData } from "./shared";

export default function Notifications() {
  const { data } = useData<{ text: string; to: string }[]>("/api/x/notifications", []);
  if (!data.length) return null;
  return (
    <section className="mb-5 rounded-2xl border border-orange-200 bg-orange-50 p-4">
      <h2 className="flex items-center gap-2 font-bold text-[#002855]"><Bell size={18} /> Notifications ({data.length})</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {data.map((n, i) => <li key={i}><Link to={n.to} className="hover:underline">{n.text}</Link></li>)}
      </ul>
    </section>
  );
}
