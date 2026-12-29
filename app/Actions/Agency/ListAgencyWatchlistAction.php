<?php

namespace App\Actions\Agency;

use App\Services\Agency\SystemAgencyService;

class ListAgencyWatchlistAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @return list<array{id: int, name: string, reasons: list<array{kind: 'licence'|'reports'|'rating', text: string}>}> */
    public function execute(): array
    {
        return $this->service->watchlist();
    }
}
