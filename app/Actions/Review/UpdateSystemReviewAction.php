<?php

namespace App\Actions\Review;

use App\Models\AgencyReview;
use App\Models\User;
use App\Services\Review\SystemReviewService;
use Illuminate\Support\Facades\DB;

class UpdateSystemReviewAction
{
    public function __construct(private SystemReviewService $service) {}

    public function execute(User $actor, int $id, int $rating, ?string $text, string $reason, bool $notify, string $ipAddress): AgencyReview
    {
        return DB::transaction(fn () => $this->service->update($actor, $id, $rating, $text, $reason, $notify, $ipAddress));
    }
}
