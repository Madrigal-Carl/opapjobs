<?php

namespace App\Actions\Employer;

use App\Data\Employer\StoreEmployerData;
use App\Models\Employer;
use App\Models\User;
use App\Services\Employer\EmployerService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/** The Employers page: list, edit and archive the agency's own employers. */
class ManageEmployersAction
{
    public function __construct(private EmployerService $service) {}

    /** @return Collection<int, Employer> */
    public function list(User $user): Collection
    {
        return $this->service->list($user);
    }

    public function update(User $user, int $employerId, StoreEmployerData $data): void
    {
        DB::transaction(fn () => $this->service->update($user, $employerId, $data));
    }

    public function archive(User $user, int $employerId): void
    {
        DB::transaction(fn () => $this->service->archive($user, $employerId));
    }
}
