import { toLocalSlot, viewerZone } from "../utils/localTime";

type Props = {
  date?: string | null;
  start: string | null | undefined;
  end?: string | null;
  zone?: string | null;
  showDate?: boolean;
};

// "7:00 AM – 8:00 AM (your time) · Pakistan: 12:00 PM – 1:00 PM"
export default function LocalTime({ date, start, end, zone = "PKT", showDate }: Props) {
  const slot = toLocalSlot(date, start, end, zone);

  if (!slot) {
    const raw = [start, end].filter(Boolean).join(" - ");
    return <span>{raw ? `${raw} (${zone || "PKT"})` : "—"}</span>;
  }

  const shift =
    slot.dayShift < 0 ? " (previous day)" : slot.dayShift > 0 ? " (next day)" : "";

  return (
    <span>
      {showDate && `${slot.date} · `}
      <strong>{slot.time}</strong>
      {slot.converted ? (
        <>
          {!showDate && shift}
          <span className="block text-xs text-slate-500">
            Your time ({viewerZone()}) · Pakistan: {slot.original}
          </span>
        </>
      ) : (
        " PKT"
      )}
    </span>
  );
}
