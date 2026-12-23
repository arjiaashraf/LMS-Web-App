import { pkToDate } from "./shared";

const stamp = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}/g, "");
const clean = (value: string) => value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

// "10:00 AM" ya "22:00:00" dono chalte hain
const clock = (value: string) => {
  const match = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i);
  if (!match) return "00:00";
  let hour = Number(match[1]);
  if (match[3]) hour = (hour % 12) + (match[3].toLowerCase() === "pm" ? 12 : 0);
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
};

export function addToCalendar(title: string, date: string, start: string, end: string | null | undefined, link: string) {
  const from = pkToDate(date.slice(0, 10), clock(start));
  const to = end ? pkToDate(date.slice(0, 10), clock(end)) : new Date(from.getTime() + 3600000);
  if (to <= from) to.setTime(from.getTime() + 3600000);
  const file = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Campus 95//LMS//EN", "BEGIN:VEVENT",
    `UID:${from.getTime()}-${encodeURIComponent(title)}@campus95`,
    `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(from)}`, `DTEND:${stamp(to)}`,
    `SUMMARY:${clean(title)}`, `DESCRIPTION:${clean(link || "")}`,
    "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Class", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  anchor.download = "class.ics";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(anchor.href), 10000);
}
