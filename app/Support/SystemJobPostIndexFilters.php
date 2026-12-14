<?php

namespace App\Support;

use App\Enums\Pathway;
use Illuminate\Http\Request;

readonly class SystemJobPostIndexFilters
{
    public const STATUSES = ['all', 'active', 'expired', 'closed', 'archived'];

    public const SORTS = ['newest', 'oldest', 'closing', 'title'];

    public function __construct(
        public ?string $q = null,
        public string $status = 'all',
        public ?int $agency = null,
        public ?string $pathway = null,
        public string $sort = 'newest',
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $q = $request->input('q');
        $status = $request->input('status');
        $sort = $request->input('sort');
        $agency = $request->input('agency');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            status: in_array($status, self::STATUSES, true) ? $status : 'all',
            agency: is_numeric($agency) ? (int) $agency : null,
            pathway: Pathway::tryFrom((string) $request->input('pathway'))?->value,
            sort: in_array($sort, self::SORTS, true) ? $sort : 'newest',
            page: max(1, (int) $request->input('page', 1)),
        );
    }

    /** @return array{q: ?string, status: string, agency: ?int, pathway: ?string, sort: string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'status' => $this->status, 'agency' => $this->agency, 'pathway' => $this->pathway, 'sort' => $this->sort];
    }
}
