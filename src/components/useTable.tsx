import { useState } from "react";
import { Search } from "lucide-react";

const PAGE_SIZE = 20;

// Table ke liye search, status filter aur pages
export function useTable<T>(
  items: T[],
  text: (item: T) => unknown[],
  status?: (item: T) => string
) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);

  const needle = query.trim().toLowerCase();
  const matched = items.filter(
    (item) =>
      (!needle || text(item).join(" ").toLowerCase().includes(needle)) &&
      (!filter || status?.(item) === filter)
  );
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const statuses = status ? [...new Set(items.map(status).filter(Boolean))] : [];

  const bar = (
    <div className="flex flex-wrap items-center gap-2 p-3 print:hidden">
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          aria-label="Search table"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search..."
          className="c95-input !w-64 !py-1.5 !pl-9 text-sm"
        />
      </div>
      {statuses.length > 1 && (
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border bg-white px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      )}
      <div className="ml-auto flex items-center gap-2 text-sm text-slate-500">
        <span>{matched.length} records</span>
        {pages > 1 && (
          <>
            <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className="rounded border px-2 py-1 disabled:opacity-40">
              Prev
            </button>
            <span>{current}/{pages}</span>
            <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className="rounded border px-2 py-1 disabled:opacity-40">
              Next
            </button>
          </>
        )}
      </div>
    </div>
  );

  return { rows: matched.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), bar };
}
