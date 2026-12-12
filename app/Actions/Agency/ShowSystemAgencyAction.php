<?php

namespace App\Actions\Agency;

use App\Services\Agency\SystemAgencyService;

class ShowSystemAgencyAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @return array<string, mixed> */
    public function execute(int $agencyId): array
    {
        return $this->service->show($agencyId);
    }
}
