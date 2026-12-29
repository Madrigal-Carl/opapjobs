<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Services\Account\SuperadminService;
use Illuminate\Database\Eloquent\Collection;

class ListSuperadminsAction
{
    public function __construct(private SuperadminService $service) {}

    /** @return Collection<int, User> */
    public function execute(): Collection
    {
        return $this->service->list();
    }
}
