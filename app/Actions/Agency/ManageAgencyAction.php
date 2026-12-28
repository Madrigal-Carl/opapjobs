<?php

namespace App\Actions\Agency;

use App\Models\User;
use App\Services\Agency\SystemAgencyService;
use Illuminate\Support\Facades\DB;

/** Agency detail's one-click actions: mark verified or not, and change the admin. */
class ManageAgencyAction
{
    public function __construct(private SystemAgencyService $service) {}

    public function verify(User $actor, int $agencyId, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->verify($actor, $agencyId, $ipAddress));
    }

    public function unverify(User $actor, int $agencyId, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->unverify($actor, $agencyId, $ipAddress));
    }

    public function changeAdmin(User $actor, int $agencyId, int $userId, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->changeAdmin($actor, $agencyId, $userId, $ipAddress));
    }
}
