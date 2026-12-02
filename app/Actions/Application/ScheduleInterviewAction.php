<?php

namespace App\Actions\Application;

use App\Models\ApplicationInterview;
use App\Models\User;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\DB;

/**
 * @phpstan-import-type InterviewData from \App\Http\Requests\Dashboard\ScheduleInterviewRequest
 */
class ScheduleInterviewAction
{
    public function __construct(private ApplicationService $service) {}

    /** @param InterviewData $data */
    public function execute(User $user, int $id, array $data, string $ipAddress): ApplicationInterview
    {
        return DB::transaction(fn (): ApplicationInterview => $this->service->scheduleInterview($user, $id, $data, $ipAddress));
    }
}
