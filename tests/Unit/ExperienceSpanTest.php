<?php

use App\Support\ExperienceSpan;
use Carbon\CarbonImmutable;

function month(string $value): CarbonImmutable
{
    return CarbonImmutable::parse($value);
}

test('overlapping roles are counted once', function () {
    $span = ExperienceSpan::measure([
        [month('2020-01-01'), month('2022-01-01')],
        [month('2021-01-01'), month('2023-01-01')],
    ]);

    expect($span)->toBe(['months' => 36, 'open_from' => null]);
});

test('gaps between roles are not counted', function () {
    $span = ExperienceSpan::measure([
        [month('2020-01-01'), month('2021-01-01')],
        [month('2018-01-01'), month('2019-01-01')],
    ]);

    expect($span['months'])->toBe(24);
});

test('a current role runs to today and absorbs roles it overlaps', function () {
    $span = ExperienceSpan::measure([
        [month('2015-01-01'), month('2017-01-01')],
        [month('2019-01-01'), month('2020-06-01')],
        [month('2020-01-01'), null],
    ]);

    expect($span)->toBe(['months' => 24, 'open_from' => ExperienceSpan::monthIndex(month('2019-01-01'))])
        ->and(ExperienceSpan::total($span['months'], $span['open_from'], month('2021-01-15')))->toBe(48);
});

test('no roles means no experience', function () {
    expect(ExperienceSpan::measure([]))->toBe(['months' => 0, 'open_from' => null])
        ->and(ExperienceSpan::total(0, null, month('2026-12-12')))->toBe(0);
});
