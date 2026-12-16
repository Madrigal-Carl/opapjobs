<?php

namespace App\Actions\Account;

use App\Models\Agency;
use App\Services\Account\AccountService;

class ListAccountAgenciesAction
{
    public function __construct(private AccountService $service) {}

    /** @return list<array{id: int, name: string, admin: ?string, seats: array{used: int, limit: int}}> */
    public function execute(): array
    {
        return array_values($this->service->agencyOptions()->map(fn (Agency $agency): array => [
            'id' => $agency->id,
            'name' => $agency->agency_name,
            'admin' => $agency->adminUser?->name,
            'seats' => ['used' => (int) $agency->getAttribute('seats_used'), 'limit' => $agency->agency_user_limit],
        ])->all());
    }
}
