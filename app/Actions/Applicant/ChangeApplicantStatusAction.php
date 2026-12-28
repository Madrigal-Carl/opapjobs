<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Account\AccountService;
use Illuminate\Support\Facades\DB;

class ChangeApplicantStatusAction
{
    public function __construct(private AccountService $service) {}

    public function execute(User $actor, int $applicantId, string $status, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->changeApplicantStatus($actor, $applicantId, $status, $ipAddress));
    }
}
