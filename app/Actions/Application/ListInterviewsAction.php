<?php

namespace App\Actions\Application;

use App\Models\ApplicationInterview;
use App\Models\User;
use App\Services\Application\ApplicationService;
use App\Support\InterviewIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class ListInterviewsAction
{
    public function __construct(private ApplicationService $service) {}

    /** @return array{interviews: ?LengthAwarePaginator<int, ApplicationInterview>, kpis: ?array{today: int, upcoming: int, attended: int, not_attended: int}} */
    public function execute(User $user, InterviewIndexFilters $filters, bool $includeInterviews = true, bool $includeKpis = false): array
    {
        return DB::transaction(fn (): array => $this->service->listInterviews($user, $filters, $includeInterviews, $includeKpis));
    }
}
