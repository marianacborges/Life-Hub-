export function todayISO(): string {
  return toISODate(new Date());
}

function dateDay(iso: string): number {
  const [year = 0, month = 0, day = 0] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
}

export function validatePeriod(start: string, end: string): void {
  const valid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(dateDay(value) * 86400000).toISOString().slice(0, 10) === value;
  if (!valid(start) || !valid(end)) throw new Error("Escolha datas válidas de início e fim.");
  if (end < start) throw new Error("O fim não pode ser anterior ao início.");
}

export function periodStats(start: string, end: string, now = new Date()) {
  const today = dateDay(toISODate(now));
  const first = dateDay(start);
  const last = dateDay(end);
  return {
    beforeStart: today < first,
    daysLeft: Math.max(0, (today < first ? first : last) - today),
    percent: today < first ? 0 : last === first ? 100 : Math.max(0, Math.min(100, ((today - first) / (last - first)) * 100)),
  };
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Days left until 31 December of the current year (0 on the day itself). */
export function daysUntilEndOfYear(now = new Date()): number {
  const target = new Date(now.getFullYear(), 11, 31);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((target.getTime() - start.getTime()) / 86400000));
}

/** Percentage of the current year already lived, 0..100. */
export function yearProgressPercent(now = new Date()): number {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59).getTime();
  return Math.min(100, Math.max(0, ((now.getTime() - start) / (end - start)) * 100));
}

/**
 * Consecutive days ending today (or yesterday, so a streak survives until the
 * user checks in again today). `days` is a list of ISO dates, any order.
 */
export function currentStreak(days: string[], now = new Date()): number {
  const set = new Set(days);
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (!set.has(toISODate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(toISODate(cursor))) return 0;
  }

  let streak = 0;
  while (set.has(toISODate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function formatDateBR(iso: string | null | undefined): string {
  if (!iso) return "sem prazo";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "sem prazo";
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Whole days from today until `iso`; negative means overdue. */
export function daysUntil(iso: string | null | undefined, now = new Date()): number | null {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - start.getTime()) / 86400000);
}

export function isOverdue(iso: string | null | undefined, now = new Date()): boolean {
  const left = daysUntil(iso, now);
  return left !== null && left < 0;
}
