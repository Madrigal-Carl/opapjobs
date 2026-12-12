<?php

namespace App\Support;

use Carbon\CarbonInterface;

/**
 * Time an applicant has worked, in calendar months (profile dates are
 * month-precise). Overlapping roles count once; a role with no end date runs
 * to today, so it is stored as the month it started and added up on read.
 */
final class ExperienceSpan
{
    /**
     * @param  iterable<array{0: ?CarbonInterface, 1: ?CarbonInterface}>  $periods  [started_on, ended_on] pairs
     * @return array{months: int, open_from: ?int} Months in finished stretches, and the start of the stretch still running
     */
    public static function measure(iterable $periods): array
    {
        $stretches = [];

        foreach ($periods as [$start, $end]) {
            if ($start !== null) {
                $stretches[] = [self::monthIndex($start), $end === null ? null : max(self::monthIndex($start), self::monthIndex($end))];
            }
        }

        usort($stretches, fn (array $a, array $b): int => $a[0] <=> $b[0]);

        $months = 0;
        $current = null;

        foreach ($stretches as [$start, $end]) {
            if ($current !== null && ($current[1] === null || $start <= $current[1])) {
                $current[1] = $current[1] === null || $end === null ? null : max($current[1], $end);

                continue;
            }

            $months += $current === null ? 0 : $current[1] - $current[0];
            $current = [$start, $end];
        }

        if ($current !== null && $current[1] !== null) {
            $months += $current[1] - $current[0];
        }

        return ['months' => $months, 'open_from' => $current !== null && $current[1] === null ? $current[0] : null];
    }

    public static function total(int $months, ?int $openFrom, CarbonInterface $today): int
    {
        return $months + ($openFrom === null ? 0 : max(0, self::monthIndex($today) - $openFrom));
    }

    /** Months since year 0, so two dates subtract to whole calendar months. */
    public static function monthIndex(CarbonInterface $date): int
    {
        return $date->year * 12 + $date->month - 1;
    }
}
