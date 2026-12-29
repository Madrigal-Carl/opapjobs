<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Services\Account\SuperadminService;
use Illuminate\Support\Facades\DB;

class ChangeSuperadminStatusAction
{
    public function __construct(private SuperadminService $service) {}

    public function execute(User $actor, int $userId, string $status, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->changeStatus($actor, $userId, $status, $ipAddress));
    }
}
