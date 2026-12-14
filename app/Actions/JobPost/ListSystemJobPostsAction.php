<?php

namespace App\Actions\JobPost;

use App\Models\JobPost;
use App\Services\JobPost\SystemJobPostService;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListSystemJobPostsAction
{
    public function __construct(private SystemJobPostService $service) {}

    /** @return LengthAwarePaginator<int, JobPost> */
    public function execute(SystemJobPostIndexFilters $filters): LengthAwarePaginator
    {
        return $this->service->list($filters);
    }

    /** @return array{total: int, active: int, expired: int, closed: int, archived: int} */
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
