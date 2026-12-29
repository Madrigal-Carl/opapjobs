<?php

namespace App\Repositories\Notice;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/** The one notice shown on every page. The cache drops it by itself when its time is up. */
class SiteNoticeRepository
{
    private const KEY = 'site.notice';

    /** @return array{message: string, until: string}|null */
    public function current(): ?array
    {
        return Cache::get(self::KEY);
    }

    public function save(string $message, CarbonImmutable $until): void
    {
        Cache::put(self::KEY, ['message' => $message, 'until' => $until->toIso8601String()], $until);
    }

    public function delete(): void
    {
        Cache::forget(self::KEY);
    }
}
