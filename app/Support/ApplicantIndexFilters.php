<?php

namespace App\Support;

use App\Enums\Availability;
use App\Enums\Permission;
use Illuminate\Http\Request;

readonly class ApplicantIndexFilters
{
    public function __construct(
        public ?string $q = null,
        public ?string $availability = null,
        public string $sort = 'experience',
        /** Superadmins only: accounts agencies can't see, because the applicant hid them or OPAP suspended them, and ones with an unconfirmed email. */
        public ?string $status = null,
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $q = $request->input('q');
        $availability = $request->input('availability');
        $sort = $request->input('sort');
        $status = $request->input('status');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            availability: Availability::tryFrom((string) $availability)?->value,
            sort: in_array($sort, ['experience', 'name', 'saved'], true) ? $sort : 'experience',
            status: in_array($status, ['hidden', 'suspended', 'unverified'], true) && $request->user()?->can(Permission::ViewSystemOverview->value) ? $status : null,
            page: max(1, (int) $request->input('page', 1)),
        );
    }

    /**
     * Only the values that differ from the defaults, for links back to the same list.
     *
     * @return array{q?: string, availability?: string, sort?: string}
     */
    public function toQuery(): array
    {
        return array_filter([
            'q' => $this->q,
            'availability' => $this->availability,
            'sort' => $this->sort === 'experience' ? null : $this->sort,
        ], fn (?string $value) => $value !== null);
    }

    /** @return array{q: ?string, availability: ?string, sort: string, status: ?string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'availability' => $this->availability, 'sort' => $this->sort, 'status' => $this->status];
    }
}
