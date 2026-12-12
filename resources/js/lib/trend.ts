export type TrendDay = { date: string; applications: number; endorsed: number };
export type TrendGroup = TrendDay & { endDate: string };

/**
 * Days added up in runs of `size`, counted back from the last day so the
 * newest run is complete; the oldest run may be shorter.
 */
export function groupTrend(days: TrendDay[], size: number): TrendGroup[] {
    const groups: TrendGroup[] = [];

    for (let end = days.length; end > 0; end -= size) {
        const run = days.slice(Math.max(0, end - size), end);
        groups.unshift({
            date: run[0].date,
            endDate: run[run.length - 1].date,
            applications: run.reduce((sum, day) => sum + day.applications, 0),
            endorsed: run.reduce((sum, day) => sum + day.endorsed, 0),
        });
    }

    return groups;
}
