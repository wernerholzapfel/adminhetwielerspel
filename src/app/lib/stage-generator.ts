export interface GeneratedStage {
  etappeNumber: number;
  /** `YYYY-MM-DD` */
  date: string;
}

/** Telt dagen op bij een `YYYY-MM-DD`-datum, in UTC zodat zomertijd niets verschuift. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** "9, 15" of "9 15" → [9, 15]. Ongeldige waarden worden overgeslagen. */
export function parseRestDays(text: string): number[] {
  return [...new Set(text.split(/[^0-9]+/).filter(Boolean).map(Number))]
    .filter(n => n > 0)
    .sort((a, b) => a - b);
}

/** Een etappe per dag vanaf `startDate`, met een extra dag na elke etappe uit `restAfter`. */
export function generateStages(startDate: string, count: number, restAfter: readonly number[]): GeneratedStage[] {
  const stages: GeneratedStage[] = [];
  let date = startDate;
  for (let n = 1; n <= count; n++) {
    stages.push({ etappeNumber: n, date });
    date = addDays(date, restAfter.includes(n) ? 2 : 1);
  }
  return stages;
}

/** De rustdagen tussen de etappes, afgeleid uit gaten van meer dan één dag. */
export function restDaysBetween(dates: readonly string[]): Set<string> {
  const rest = new Set<string>();
  for (let i = 1; i < dates.length; i++) {
    let day = addDays(dates[i - 1], 1);
    while (day < dates[i]) {
      rest.add(day);
      day = addDays(day, 1);
    }
  }
  return rest;
}
