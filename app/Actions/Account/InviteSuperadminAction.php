<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Services\Account\SuperadminService;
use Illuminate\Support\Facades\DB;

class InviteSuperadminAction
{
    public function __construct(private SuperadminService $service) {}

    public function execute(User $actor, string $name, string $email, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->invite($actor, $name, $email, $ipAddress));
    }
}
