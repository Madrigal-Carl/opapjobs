<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Account\AccountService;
use Illuminate\Support\Facades\DB;

class ResendVerificationEmailAction
{
    public function __construct(private AccountService $service) {}

    public function execute(User $actor, int $applicantId, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->resendVerificationEmail($actor, $applicantId, $ipAddress));
    }
}
