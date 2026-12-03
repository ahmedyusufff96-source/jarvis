// Calendar-date helpers. Dates are local 'YYYY-MM-DD' strings so a "day" is
// the user's day, not a UTC one.

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Whole days from a to b (b - a). DST-safe because it rounds. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

export function weekday(s: string): number {
  return parseISODate(s).getDay();
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

/** Age in whole years on `on`. */
export function ageOn(dob: string, on: string): number {
  const b = parseISODate(dob);
  const t = parseISODate(on);
  let age = t.getFullYear() - b.getFullYear();
  const beforeBirthday =
    t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function formatLong(s: string): string {
  return parseISODate(s).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatShort(s: string): string {
  return parseISODate(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
