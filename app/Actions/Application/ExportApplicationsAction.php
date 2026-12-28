<?php

namespace App\Actions\Application;

use App\Models\Application;
use App\Models\User;
use App\Services\Application\ApplicationService;
use App\Support\ApplicationIndexFilters;
use Illuminate\Support\LazyCollection;

class ExportApplicationsAction
{
    public function __construct(private ApplicationService $service) {}

    /** @return LazyCollection<int, Application> */
    public function execute(User $user, ApplicationIndexFilters $filters, string $ipAddress): LazyCollection
    {
        return $this->service->export($user, $filters, $ipAddress);
    }
}
