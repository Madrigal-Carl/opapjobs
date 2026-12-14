<?php

namespace App\Actions\JobPost;

use App\Models\JobPost;
use App\Repositories\JobPost\SystemJobPostRepository;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListSystemJobPostsAction
{
    public function __construct(private SystemJobPostRepository $posts) {}

    /** @return LengthAwarePaginator<int, JobPost> */
    public function execute(SystemJobPostIndexFilters $filters): LengthAwarePaginator
    {
        return $this->posts->paginate($filters);
    }

    /** @return array{total: int, active: int, expired: int, closed: int, archived: int} */
    public function kpis(): array
    {
        return $this->posts->kpis();
    }

    /** @return list<array{id: int, name: string}> */
    public function agencyOptions(): array
    {
        return $this->posts->agencyOptions();
    }
}
