<?php

namespace App\Support;

use Illuminate\Http\Request;

readonly class ReviewIndexFilters
{
    public const STATUSES = ['all', 'live', 'hidden', 'edited', 'archived'];

    public const SORTS = ['newest', 'oldest', 'highest', 'lowest'];

    public function __construct(
        public ?string $q = null,
        public ?int $agency = null,
        public ?int $rating = null,
        public string $status = 'all',
        public string $sort = 'newest',
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $q = $request->input('q');
        $agency = $request->input('agency');
        $rating = (int) $request->input('rating');
        $status = $request->input('status');
        $sort = $request->input('sort');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            agency: is_numeric($agency) ? (int) $agency : null,
            rating: $rating >= 1 && $rating <= 5 ? $rating : null,
            status: in_array($status, self::STATUSES, true) ? $status : 'all',
            sort: in_array($sort, self::SORTS, true) ? $sort : 'newest',
            page: max(1, (int) $request->input('page', 1)),
        );
    }

    /** @return array{q: ?string, agency: ?int, rating: ?int, status: string, sort: string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'agency' => $this->agency, 'rating' => $this->rating, 'status' => $this->status, 'sort' => $this->sort];
    }
}
