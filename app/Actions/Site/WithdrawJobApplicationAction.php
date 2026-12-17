<?php

namespace App\Actions\Site;

use App\Models\User;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\DB;

class WithdrawJobApplicationAction
{
    public function __construct(private ApplicationService $service) {}

    public function execute(User $applicant, int $jobId, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->withdraw($applicant, $jobId, $ipAddress));
    }
}
