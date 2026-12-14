<?php

namespace App\Actions\Review;

use App\Models\AgencyReview;
use App\Models\User;
use App\Services\Review\SystemReviewService;
use Illuminate\Support\Facades\DB;

class ChangeSystemReviewStatusAction
{
    public function __construct(private SystemReviewService $service) {}

    public function execute(User $actor, int $id, string $action, ?string $reason, string $ipAddress): AgencyReview
    {
        return DB::transaction(fn () => $this->service->changeStatus($actor, $id, $action, $reason, $ipAddress));
    }
}
