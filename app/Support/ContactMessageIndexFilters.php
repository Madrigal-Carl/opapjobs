<?php

namespace App\Support;

use Illuminate\Http\Request;

readonly class ContactMessageIndexFilters
{
    public const STATUSES = ['all', 'new', 'open', 'resolved'];

    public const SORTS = ['newest', 'oldest'];

    public function __construct(
        public ?string $q = null,
        public string $status = 'all',
        public string $sort = 'newest',
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $q = $request->input('q');
        $status = $request->input('status');
        $sort = $request->input('sort');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            status: in_array($status, self::STATUSES, true) ? $status : 'all',
            sort: in_array($sort, self::SORTS, true) ? $sort : 'newest',
            page: max(1, (int) $request->input('page', 1)),
        );
    }

    /** @return array{q: ?string, status: string, sort: string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'status' => $this->status, 'sort' => $this->sort];
    }
}
