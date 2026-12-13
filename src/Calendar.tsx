import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { day } from "./lib";
import type { Booking } from "./lib";
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function Calendar({
  bookings,
  selected,
  select,
}: {
  bookings: Booking[];
  selected: string;
  select: (day: string) => void;
}) {
  const [mode, setMode] = useState("week"),
    [cursor, setCursor] = useState(selected || day());
  const date = new Date(cursor + "T12:00:00Z"),
    month = mode === "month",
    start = new Date(date);
  if (month) start.setUTCDate(1);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const days = month
    ? Math.ceil(
        (((new Date(
          Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1),
        ).getUTCDay() +
          6) %
          7) +
          new Date(
            Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
          ).getUTCDate()) /
          7,
      ) * 7
    : 7;
  function move(dir: number) {
    const d = new Date(date);
    if (month) {
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + dir);
    } else d.setUTCDate(d.getUTCDate() + 7 * dir);
    setCursor(iso(d));
  }
  return (
    <section className="panel calendar">
      <div className="between">
        <h2>
          Tháng {date.getUTCMonth() + 1} năm {date.getUTCFullYear()}
        </h2>
        <div className="pair">
          <button type="button" aria-label="Kỳ trước" onClick={() => move(-1)}>
            <ChevronLeft size={16} />
          </button>
          <select
            aria-label="Kiểu lịch"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="week">Tuần</option>
            <option value="month">Tháng</option>
          </select>
          <button type="button" aria-label="Kỳ sau" onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((s) => (
          <small key={s}>{s}</small>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = new Date(+start + i * 86400000),
            s = iso(d),
            count = bookings.filter((b) => b.day === s).length;
          return (
            <button
              key={s}
              className={
                (selected === s ? "selected " : "") +
                (count ? "has-booking" : "")
              }
              aria-label={s + " · " + count + " lịch"}
              aria-pressed={selected === s}
              onClick={() => select(selected === s ? "" : s)}
            >
              {d.getUTCDate()}
              {count > 0 && <span>●</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
