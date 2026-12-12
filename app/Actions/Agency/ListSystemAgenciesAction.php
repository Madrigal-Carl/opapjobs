<?php

namespace App\Actions\Agency;

use App\Models\Agency;
use App\Services\Agency\SystemAgencyService;
use App\Support\AgencyIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListSystemAgenciesAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @return LengthAwarePaginator<int, Agency> */
    public function execute(AgencyIndexFilters $filters): LengthAwarePaginator
    {
        return $this->service->list($filters);
    }

    /** @return array{total: int, verified: int, suspended: int, seatsUsed: int, seatsLimit: int} */
    public function kpis(): array
    {
        return $this->service->kpis();
    }
}
