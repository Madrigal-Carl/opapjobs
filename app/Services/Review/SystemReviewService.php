<?php

namespace App\Services\Review;

use App\Models\AgencyReview;
use App\Repositories\Review\SystemReviewRepository;
use App\Support\ReviewIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class SystemReviewService
{
    public function __construct(private SystemReviewRepository $reviews) {}

    /** @return LengthAwarePaginator<int, AgencyReview> */
    public function list(ReviewIndexFilters $filters): LengthAwarePaginator
    {
        return $this->reviews->paginate($filters);
    }

    /** @return array{average: ?float, live: int, five_star_share: int, hidden: int} */
    public function kpis(): array
    {
        return $this->reviews->kpis();
    }

    /** @return list<array{id: int, name: string}> */
    public function agencyOptions(): array
    {
        return $this->reviews->agencyOptions();
    }
}
