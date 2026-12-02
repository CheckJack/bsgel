export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfWeek(d: Date) {
  const x = startOfDay(d);
  const day = x.getDay(); // 0 Sun
  const diff = day === 0 ? -6 : 1 - day; // Monday-start
  return addDays(x, diff);
}

export function endOfWeek(d: Date) {
  return endOfDay(addDays(startOfWeek(d), 6));
}

export function startOfMonth(d: Date) {
  return startOfDay(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function endOfMonth(d: Date) {
  return endOfDay(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function monthGridRange(d: Date) {
  const first = startOfMonth(d);
  const last = endOfMonth(d);
  return {
    from: startOfWeek(first),
    to: endOfWeek(last),
  };
}

export function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function overlapsDay(startsAt: Date, endsAt: Date, day: Date) {
  const s = startOfDay(day).getTime();
  const e = endOfDay(day).getTime();
  return startsAt.getTime() <= e && endsAt.getTime() >= s;
}

export function toLocalInputValue(iso: string | Date, allDay?: boolean) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  if (allDay) return `${y}-${m}-${day}`;
  return `${y}-${m}-${day}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(value: string, allDay?: boolean) {
  if (!value) return null;
  if (allDay) {
    const d = new Date(`${value}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
