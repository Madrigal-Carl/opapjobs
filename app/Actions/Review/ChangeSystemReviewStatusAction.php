<?php

namespace App\Actions\Review;

use App\Models\AgencyReview;
use App\Models\User;
use App\Services\Review\SystemReviewService;

class ChangeSystemReviewStatusAction
{
    public function __construct(private SystemReviewService $service) {}

    public function execute(User $actor, int $id, string $action, ?string $reason, string $ipAddress): AgencyReview
    {
        return $this->service->changeStatus($actor, $id, $action, $reason, $ipAddress);
    }
}
