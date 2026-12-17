<?php

namespace App\Support;

use App\Enums\Role;
use Illuminate\Http\Request;

readonly class AccountIndexFilters
{
    public function __construct(
        public ?string $q = null,
        public ?string $status = null,
        public ?string $role = null,
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    public static function fromRequest(Request $request): self
    {
        $perPage = (int) $request->input('per_page', 10);
        $page = (int) $request->input('page', 1);
        $q = $request->input('q');
        $status = $request->input('status');
        $role = $request->input('role');

        return new self(
            q: is_string($q) && trim($q) !== '' ? trim($q) : null,
            status: in_array($status, ['active', 'suspended', 'archived'], true) ? $status : null,
            role: in_array($role, Role::seatHolders(), true) ? $role : null,
            perPage: in_array($perPage, [10, 25, 50], true) ? $perPage : 10,
            page: max(1, $page),
        );
    }

    /** @return array{q: ?string, status: ?string, role: ?string, per_page: int} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'status' => $this->status, 'role' => $this->role, 'per_page' => $this->perPage];
    }
}
