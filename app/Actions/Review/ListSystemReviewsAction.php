<?php

namespace App\Actions\Review;

use App\Models\AgencyReview;
use App\Services\Review\SystemReviewService;
use App\Support\ReviewIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListSystemReviewsAction
{
    public function __construct(private SystemReviewService $service) {}

    /** @return LengthAwarePaginator<int, AgencyReview> */
    public function execute(ReviewIndexFilters $filters): LengthAwarePaginator
    {
        return $this->service->list($filters);
    }

    /** @return array{average: ?float, live: int, five_star_share: int, hidden: int} */
    public function kpis(): array
    {
        return $this->service->kpis();
    }

    /** @return list<array{id: int, name: string}> */
    public function agencyOptions(): array
    {
        return $this->service->agencyOptions();
    }
}
