<?php

namespace App\Actions\Health;

use App\Services\Health\FailedJobService;
use App\Services\Health\SystemHealthService;
use Illuminate\Pagination\LengthAwarePaginator;

class ShowSystemHealthAction
{
    public function __construct(private SystemHealthService $health, private FailedJobService $failedJobs) {}

    /**
     * @return array{
     *     checks: list<array{key: string, label: string, status: string, message: string}>,
     *     tasks: list<array{name: string, purpose: string, status: string, message: string, last_ran_at: string|null}>
     * }
     */
    public function report(): array
    {
        return $this->health->report();
    }

    /** @return LengthAwarePaginator<int, array{uuid: string, job: string, error: string, failed_at: string}>|null Null when the list can't be read. */
    public function failedJobs(): ?LengthAwarePaginator
    {
        return rescue(fn (): LengthAwarePaginator => $this->failedJobs->list());
    }
}
