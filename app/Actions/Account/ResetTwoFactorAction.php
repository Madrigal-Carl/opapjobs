<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Services\Account\AccountService;
use Illuminate\Support\Facades\DB;

class ResetTwoFactorAction
{
    public function __construct(private AccountService $service) {}

    public function execute(User $actor, int $userId, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->resetTwoFactor($actor, $userId, $ipAddress));
    }
}
