import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { apiFetch } from "../services/api";

export async function api<T = { message?: string }>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await apiFetch(path, { method, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Server error.");
  return data as T;
}

export function useData<T>(path: string, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    if (!path) return; // is role ke liye yeh data nahi chahiye
    api<T>(path)
      .then((next) => { setData(next); setError(""); })
      .catch((e: Error) => setError(e.message));
  }, [path]);
  useEffect(reload, [reload]);
  return { data, error, reload };
}

export async function download(path: string, name: string) {
  try {
    const response = await apiFetch(path);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || "Download failed.");
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await response.blob());
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  } catch (error) {
    alert(error instanceof Error ? error.message : "Server error.");
  }
}

export const run = async (work: () => Promise<{ message?: string }>, after?: () => void) => {
  try {
    const result = await work();
    if (result.message) alert(result.message);
    after?.();
  } catch (error) {
    alert(error instanceof Error ? error.message : "Server error.");
  }
};

export const btn = "c95-btn-primary rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50";
export const btnLight = "rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold text-[#002855] hover:bg-slate-50";
export const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#002855]";

export function Page({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#002855]">{title}</h1>
          {note && <p className="text-sm text-slate-500">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      {title && <h2 className="mb-3 font-bold text-[#002855]">{title}</h2>}
      {children}
    </section>
  );
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-semibold text-[#002855]">
      {text}
      <div className="mt-1 font-normal text-slate-900">{children}</div>
    </label>
  );
}

export const Problem = ({ text }: { text: string }) =>
  text ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{text}</p> : null;

export const Empty = ({ text }: { text: string }) => <p className="py-6 text-center text-sm text-slate-500">{text}</p>;

// Pakistan date/time <-> dekhne wale ka apna time
export const pkToDate = (date: string, time: string) => new Date(`${date}T${time.slice(0, 5)}:00+05:00`);

export const localToPk = (date: string, time: string) => {
  const shifted = new Date(new Date(`${date}T${time}`).getTime() + 5 * 3600000).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
};
