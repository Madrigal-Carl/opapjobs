<?php

namespace App\Actions\Agency;

use App\Models\User;
use App\Services\Agency\SystemAgencyService;
use Illuminate\Support\Facades\DB;

class ChangeAgencyStatusAction
{
    public function __construct(private SystemAgencyService $service) {}

    public function execute(User $actor, int $agencyId, string $verb, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->changeStatus($actor, $agencyId, $verb, $ipAddress));
    }

    /** @param list<int> $agencyIds */
    public function archiveMany(User $actor, array $agencyIds, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->bulkArchive($actor, $agencyIds, $ipAddress));
    }
}
