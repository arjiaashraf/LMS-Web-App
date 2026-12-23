// Campus 95 ke saare class / test times Pakistan time (PKT) mein save hote hain.
// Ye helpers unhein dekhne wale ke apne timezone mein dikhate hain.

const OFFSETS: Record<string, number> = {
  PKT: 300, "ASIA/KARACHI": 300, PST_PK: 300, "PAKISTAN TIME": 300,
  UTC: 0, GMT: 0, GST: 240, IST: 330, AST: 180,
};

const pad = (n: number) => String(n).padStart(2, "0");

export function viewerZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "local time";
}

// Aaj ki date Pakistan mein (YYYY-MM-DD)
function todayInPakistan(): string {
  return new Date(Date.now() + 300 * 60000).toISOString().slice(0, 10);
}

function parseClock(value: string | null | undefined): [number, number] | null {
  const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (match[3]) hour = (hour % 12) + (match[3].toLowerCase().startsWith("p") ? 12 : 0);
  return hour < 24 && minute < 60 ? [hour, minute] : null;
}

export type LocalSlot = {
  time: string;        // viewer ke time par
  date: string;        // viewer ki date
  dayShift: number;    // -1 pichla din, +1 agla din
  original: string;    // Pakistan time
  converted: boolean;  // false jab viewer ka time PKT jaisa ho
};

export function toLocalSlot(
  date: string | null | undefined,
  start: string | null | undefined,
  end?: string | null,
  zone: string | null = "PKT"
): LocalSlot | null {
  const offset = OFFSETS[String(zone || "PKT").trim().toUpperCase()];
  const day = String(date || "").slice(0, 10) || todayInPakistan();
  const from = parseClock(start);
  if (offset === undefined || !from || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;

  const [y, m, d] = day.split("-").map(Number);
  const at = ([hour, minute]: [number, number]) =>
    new Date(Date.UTC(y, m - 1, d, hour, minute) - offset * 60000);
  const clock = (value: Date) =>
    value.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const plain = ([hour, minute]: [number, number]) =>
    `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? "AM" : "PM"}`;

  const begins = at(from);
  const to = parseClock(end);
  const localDay = Date.UTC(begins.getFullYear(), begins.getMonth(), begins.getDate());

  return {
    time: to ? `${clock(begins)} – ${clock(at(to))}` : clock(begins),
    date: begins.toLocaleDateString("en-GB", {
      weekday: "short", day: "2-digit", month: "short", year: "numeric",
    }),
    dayShift: Math.round((localDay - Date.UTC(y, m - 1, d)) / 86400000),
    original: to ? `${plain(from)} – ${plain(to)}` : plain(from),
    converted: -begins.getTimezoneOffset() !== offset,
  };
}
