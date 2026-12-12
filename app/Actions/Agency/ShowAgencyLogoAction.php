<?php

namespace App\Actions\Agency;

use App\Services\Agency\SystemAgencyService;

class ShowAgencyLogoAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** The logo's path on the local disk, or null when the agency has none. */
    public function execute(int $agencyId): ?string
    {
        return $this->service->logoPath($agencyId);
    }
}
