export interface BillingCycleWindow {
  startDate: string; // YYYY-MM-DD (inclusive)
  endDate: string;   // YYYY-MM-DD (inclusive)
  label: string;     // e.g. "Dec 1 – Dec 31" or "Nov 15 – Dec 14"
  startDay: number;
}

function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShort(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Computes the active budget billing cycle window for a given start day (1–28).
 * Example: if today is Dec 17 and startDay = 1 -> Dec 1 – Dec 31.
 * Example: if today is Dec 17 and startDay = 15 -> Dec 15 – Jan 14.
 * Example: if today is Dec 10 and startDay = 15 -> Nov 15 – Dec 14.
 */
export function getActiveBillingCycle(
  startDayRaw: number = 1,
  referenceDate: Date = new Date()
): BillingCycleWindow {
  const startDay = Math.min(28, Math.max(1, Math.floor(startDayRaw || 1)));
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const todayDay = referenceDate.getDate();

  let start: Date;
  let end: Date;

  if (todayDay >= startDay) {
    start = new Date(year, month, startDay);
    end = new Date(year, month + 1, startDay - 1);
  } else {
    start = new Date(year, month - 1, startDay);
    end = new Date(year, month, startDay - 1);
  }

  return {
    startDate: toISO(start),
    endDate: toISO(end),
    label: `${formatShort(start)} – ${formatShort(end)}`,
    startDay,
  };
}

export function isDateInCycle(
  isoDate: string,
  cycle: BillingCycleWindow
): boolean {
  return isoDate >= cycle.startDate && isoDate <= cycle.endDate;
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}
