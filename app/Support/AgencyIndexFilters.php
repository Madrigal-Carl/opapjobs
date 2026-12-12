<?php

namespace App\Support;

use App\Enums\Pathway;
use Illuminate\Http\Request;

readonly class AgencyIndexFilters
{
    public const STATUSES = ['current', 'active', 'suspended', 'archived'];

    public const SORTS = ['name', 'newest', 'staff', 'posts'];

    public function __construct(
        public ?string $q = null,
        public ?string $pathway = null,
        public string $status = 'current',
        public string $sort = 'name',
        public int $perPage = 8,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $q = $request->input('q');
        $status = $request->input('status');
        $sort = $request->input('sort');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            pathway: Pathway::tryFrom((string) $request->input('pathway'))?->value,
            status: in_array($status, self::STATUSES, true) ? $status : 'current',
            sort: in_array($sort, self::SORTS, true) ? $sort : 'name',
            page: max(1, (int) $request->input('page', 1)),
        );
    }

    /** @return array{q: ?string, pathway: ?string, status: string, sort: string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'pathway' => $this->pathway, 'status' => $this->status, 'sort' => $this->sort];
    }
}
