<?php

namespace App\Data\Account;

use App\Enums\Role;

/** Role and agency are only set by a superadmin; an admin always adds staff to their own agency. */
readonly class StoreAccountData
{
    public function __construct(
        public string $name,
        public string $email,
        public ?string $phone,
        public ?string $notes,
        public string $ipAddress,
        public ?Role $role = null,
        public ?int $agencyId = null,
    ) {}
}
