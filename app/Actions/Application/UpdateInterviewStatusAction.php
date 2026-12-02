<?php

namespace App\Actions\Application;

use App\Enums\InterviewStatus;
use App\Models\ApplicationInterview;
use App\Models\User;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\DB;

class UpdateInterviewStatusAction
{
    public function __construct(private ApplicationService $service) {}

    public function execute(User $user, int $interviewId, InterviewStatus $status, ?string $reason, string $ipAddress): ApplicationInterview
    {
        return DB::transaction(fn (): ApplicationInterview => $this->service->updateInterviewStatus($user, $interviewId, $status, $reason, $ipAddress));
    }
}
