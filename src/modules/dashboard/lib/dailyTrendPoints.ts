export type TrendPoint = { period: string; count: number };

export function dailyTrendPoints(points: TrendPoint[], from: string, to: string): TrendPoint[] {
  if (!points.length) return [];
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const counts = new Map<string, number>();
  for (const point of points) {
    const date = point.period.slice(0, 10);
    counts.set(date, (counts.get(date) ?? 0) + point.count);
  }
  const result: TrendPoint[] = [];
  for (let date = start; date <= end; date += 86_400_000) {
    const period = new Date(date).toISOString().slice(0, 10);
    result.push({ period, count: counts.get(period) ?? 0 });
  }
  return result;
}
