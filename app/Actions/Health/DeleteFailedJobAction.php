<?php

namespace App\Actions\Health;

use App\Models\User;
use App\Services\Health\FailedJobService;
use Illuminate\Support\Facades\DB;

class DeleteFailedJobAction
{
    public function __construct(private FailedJobService $failedJobs) {}

    public function execute(User $actor, string $uuid, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->failedJobs->delete($actor, $uuid, $ipAddress));
    }
}
