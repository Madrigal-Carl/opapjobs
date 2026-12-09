<?php

namespace App\Support;

use App\Enums\InterviewSort;
use App\Enums\InterviewStatus;

readonly class InterviewIndexFilters
{
    public function __construct(
        public ?string $q = null,
        public ?InterviewStatus $status = null,
        public InterviewSort $sort = InterviewSort::Upcoming,
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    /** @return array{q: ?string, status: ?string, sort: string, per_page: int} */
    public function toArray(): array
    {
        return [
            'q' => $this->q,
            'status' => $this->status?->value,
            'sort' => $this->sort->value,
            'per_page' => $this->perPage,
        ];
    }
}
