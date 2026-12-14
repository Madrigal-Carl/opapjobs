<?php

namespace App\Actions\Review;

use App\Models\AgencyReview;
use App\Models\User;
use App\Services\Review\SystemReviewService;

class UpdateSystemReviewAction
{
    public function __construct(private SystemReviewService $service) {}

    public function execute(User $actor, int $id, int $rating, ?string $text, string $reason, bool $notify, string $ipAddress): AgencyReview
    {
        return $this->service->update($actor, $id, $rating, $text, $reason, $notify, $ipAddress);
    }
}
